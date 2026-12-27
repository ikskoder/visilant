import type { SiteVisitData } from '../storage'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import browser from 'webextension-polyfill'
import { HISTORY_IMPORT_STATE_KEY, importedCount, QUICK_IMPORT_KEY, runHistoryImport } from '../history-import'
import { foldVisitKeys, mergeVisitRecords, planVisitKeyFold, VISIT_KEY_FOLD_KEY, WWW_FOLD_KEY } from '../visit-key-fold'
import { updateVisitRecord } from '../visit-store'

function fakeStorage() {
  const data: Record<string, unknown> = {}
  vi.mocked(browser.storage.local.get).mockImplementation(async (keys: any) => {
    if (keys === null || keys === undefined)
      return { ...data }
    const wanted = typeof keys === 'string' ? [keys] : keys
    return Object.fromEntries(wanted.filter((k: string) => k in data).map((k: string) => [k, data[k]]))
  })
  vi.mocked(browser.storage.local.set).mockImplementation(async (items: any) => {
    Object.assign(data, items)
  })
  vi.mocked(browser.storage.local.remove).mockImplementation(async (keys: any) => {
    for (const key of typeof keys === 'string' ? [keys] : keys)
      delete data[key]
  })
  return data
}

function record(over: Partial<SiteVisitData> = {}): SiteVisitData {
  return { count: 1, lastSeen: 1, ignored: false, ...over }
}

describe('mergeVisitRecords', () => {
  // The same fold a family verdict takes, so no family total moves
  it('adds the visits and keeps the widest span of dates', () => {
    const merged = mergeVisitRecords(
      record({ count: 30, lastSeen: 500, firstSeen: 100, activeDays: 12 }),
      record({ count: 12, lastSeen: 900, firstSeen: 50, activeDays: 20 }),
    )
    expect(merged).toEqual({ count: 42, lastSeen: 900, firstSeen: 50, activeDays: 20, ignored: false })
  })

  it('keeps a date only one side knows', () => {
    const merged = mergeVisitRecords(record({ firstSeen: 70 }), record())
    expect(merged.firstSeen).toBe(70)
    expect(merged.activeDays).toBeUndefined()
  })

  // A false is what lifting a silence writes back, indistinguishable from never
  // having silenced, so the true is the only one known to be somebody's choice
  it('stays silenced if either name was', () => {
    expect(mergeVisitRecords(record({ ignored: true }), record()).ignored).toBe(true)
    expect(mergeVisitRecords(record(), record({ ignored: true })).ignored).toBe(true)
    expect(mergeVisitRecords(record(), record()).ignored).toBe(false)
  })
})

describe('planVisitKeyFold', () => {
  it('moves www.X into X and marks www.X for deletion', () => {
    const plan = planVisitKeyFold({
      'example.com': record({ count: 3 }),
      'www.example.com': record({ count: 4 }),
      'www.other.org': record({ count: 5 }),
    })
    expect(plan.stale.sort()).toEqual(['www.example.com', 'www.other.org'])
    expect(plan.merged['example.com'].count).toBe(7)
    expect(plan.merged['other.org'].count).toBe(5)
  })

  it('leaves a www name alone when it is a name of its own', () => {
    const plan = planVisitKeyFold({
      'www.com': record(),
      'www.co.uk': record(),
      'www.github.io': record(),
    })
    expect(plan.stale).toEqual([])
    expect(plan.merged).toEqual({})
  })

  it('touches nothing that is not a visit record', () => {
    const plan = planVisitKeyFold({ 'www.example.com': ['a list'], '__visilantThing': true })
    expect(plan.stale).toEqual([])
  })
})

describe('foldVisitKeys', () => {
  beforeEach(() => {
    vi.mocked(browser.storage.local.get).mockReset()
    vi.mocked(browser.storage.local.set).mockReset()
    vi.mocked(browser.storage.local.remove).mockReset()
  })

  it('merges, deletes the www records and marks itself done', async () => {
    const data = fakeStorage()
    data['example.com'] = record({ count: 3 })
    data['www.example.com'] = record({ count: 4 })

    expect(await foldVisitKeys()).toBe(true)
    expect(data['example.com']).toMatchObject({ count: 7 })
    expect('www.example.com' in data).toBe(false)
    expect(data[VISIT_KEY_FOLD_KEY]).toBe(true)
  })

  it('runs once', async () => {
    const data = fakeStorage()
    data['www.example.com'] = record({ count: 4 })
    await foldVisitKeys()

    // Something written under www afterwards is not this run's business
    data['www.example.com'] = record({ count: 1 })
    expect(await foldVisitKeys()).toBe(false)
    expect(data['example.com']).toMatchObject({ count: 4 })
  })

  // The worker can be stopped between writing X and deleting www.X. Run again
  // from scratch, the next start would add the same visits to X a second time.
  it('finishes a run that was cut off half-way without counting twice', async () => {
    const data = fakeStorage()
    data['example.com'] = record({ count: 3 })
    data['www.example.com'] = record({ count: 4 })

    vi.mocked(browser.storage.local.remove).mockRejectedValueOnce(new Error('worker stopped'))
    await expect(foldVisitKeys()).rejects.toThrow('worker stopped')
    expect(data[VISIT_KEY_FOLD_KEY]).toEqual({ stale: ['www.example.com'] })
    expect(data['example.com']).toMatchObject({ count: 7 })

    // The next start
    await foldVisitKeys()
    expect(data['example.com']).toMatchObject({ count: 7 })
    expect('www.example.com' in data).toBe(false)
    expect(data[VISIT_KEY_FOLD_KEY]).toBe(true)
  })

  it('sends an unfinished full import back to the start', async () => {
    const data = fakeStorage()
    data['www.example.com'] = record()
    data[HISTORY_IMPORT_STATE_KEY] = { stage: 'full-running', cursor: 'www.foo.com', runId: 'r' }

    await foldVisitKeys()
    expect(data[HISTORY_IMPORT_STATE_KEY]).toEqual({ stage: 'full-running', cursor: '', runId: 'r' })
  })

  it('marks an empty profile done without writing a record', async () => {
    const data = fakeStorage()
    expect(await foldVisitKeys()).toBe(false)
    expect(data).toEqual({ [VISIT_KEY_FOLD_KEY]: true })
  })
})

// Queued first at worker load. What that protects is the import: it writes
// counts that already include the www visits, folded in with max. Merged after
// it, the fold would add the same visits a second time.
describe('foldVisitKeys and the writes behind it', () => {
  beforeEach(() => {
    vi.mocked(browser.storage.local.get).mockReset()
    vi.mocked(browser.storage.local.set).mockReset()
    vi.mocked(browser.storage.local.remove).mockReset()
  })

  it('finishes before an import write queued after it reads the record', async () => {
    const data = fakeStorage()
    data['example.com'] = record({ count: 3 })
    data['www.example.com'] = record({ count: 4 })

    // History knows seven visits across both names, and an import takes the max
    const fold = foldVisitKeys()
    const imported = updateVisitRecord('example.com', existing => ({ ...existing!, count: Math.max(existing!.count, 7) }))
    await Promise.all([fold, imported])

    expect(data['example.com']).toMatchObject({ count: 7 })
    expect('www.example.com' in data).toBe(false)
  })
})

describe('foldVisitKeys after 4.0.0', () => {
  it('merges the names with a dot at the end on a profile that has folded www', async () => {
    const data = fakeStorage()
    data[WWW_FOLD_KEY] = true
    data['garden.test'] = record({ count: 28 })
    data['garden.test.'] = record({ count: 2, ignored: true })

    expect(await foldVisitKeys()).toBe(true)
    expect(data['garden.test']).toMatchObject({ count: 30, ignored: true })
    expect('garden.test.' in data).toBe(false)
  })

  // Its www records are in the merged ones already, its dotted ones are not
  it('finishes the move 4.0.0 was stopped in, adding nothing twice and losing nothing', async () => {
    const data = fakeStorage()
    data[WWW_FOLD_KEY] = 'merged'
    data['garden.test'] = record({ count: 7 })
    data['www.garden.test'] = record({ count: 3 })
    data['Garden.test'] = record({ count: 1 })
    data['garden.test.'] = record({ count: 2 })

    await foldVisitKeys()
    expect(data['garden.test']).toMatchObject({ count: 9 })
    expect('Garden.test' in data).toBe(false)
    expect('www.garden.test' in data).toBe(false)
    expect('garden.test.' in data).toBe(false)
  })

  it('deletes only what the half-way mark names', async () => {
    const data = fakeStorage()
    data[VISIT_KEY_FOLD_KEY] = { stale: ['www.garden.test'] }
    data['www.garden.test'] = record()
    data['www.other.test'] = record({ count: 5 })

    await foldVisitKeys()
    expect('www.garden.test' in data).toBe(false)
    expect(data['www.other.test']).toMatchObject({ count: 5 })
  })

  // 10 visits found by the quick pass under one name, 2 under the other, and 1
  // made since. The full pass finds 6 honest ones in all.
  it('moves the notes of a quick import with the records', async () => {
    const data = fakeStorage()
    data['garden.test'] = record({ count: 11 })
    data['garden.test.'] = record({ count: 2 })
    data[QUICK_IMPORT_KEY] = { 'garden.test': [0, 10], 'garden.test.': [0, 2] }

    await foldVisitKeys()
    const notes = data[QUICK_IMPORT_KEY] as Record<string, [number, number]>
    expect(Object.keys(notes)).toEqual(['garden.test'])
    expect(importedCount((data['garden.test'] as SiteVisitData).count, 6, notes['garden.test'])).toBe(6)
  })
})

// An import writes the whole history under the new names. Run before the merge,
// it would leave the merge to add the same visits a second time.
describe('an import after a merge that failed', () => {
  const VISITED = Date.UTC(2026, 0, 5, 12)
  const page = { url: 'https://www.shop.test/', lastVisitTime: VISITED, visitCount: 9 }

  function fakeHistory() {
    ;(browser as any).history = {
      search: vi.fn(async () => [page]),
      getVisits: vi.fn(async () => []),
    }
  }

  it('merges first and counts nothing twice', async () => {
    const data = fakeStorage()
    fakeHistory()
    data['www.shop.test'] = record({ count: 9, lastSeen: VISITED })
    vi.mocked(browser.storage.local.set).mockRejectedValueOnce(new Error('disk'))
    await expect(foldVisitKeys()).rejects.toThrow('disk')

    const result = await runHistoryImport({ mode: 'quick', prepare: foldVisitKeys })
    expect(result.status).toBe('done')
    await foldVisitKeys()

    expect(data['www.shop.test']).toBeUndefined()
    expect(data['shop.test']).toMatchObject({ count: 9 })
  })

  it('writes no visits while the merge keeps failing', async () => {
    const data = fakeStorage()
    fakeHistory()
    data['www.shop.test'] = record({ count: 9, lastSeen: VISITED })

    const result = await runHistoryImport({ mode: 'quick', prepare: async () => {
      throw new Error('disk')
    } })
    expect(result.status).toBe('failed')
    expect(data['shop.test']).toBeUndefined()
    expect(browser.history.search).not.toHaveBeenCalled()
  })
})
