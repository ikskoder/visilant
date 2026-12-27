import type { SiteVisitData } from '../storage'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import browser from 'webextension-polyfill'
import { HISTORY_IMPORT_STATE_KEY, QUICK_IMPORT_KEY, runHistoryImport } from '../history-import'
import { removeVisitRecords } from '../visit-store'

const VISITED = Date.UTC(2026, 0, 5, 12)

let data: Record<string, any>
/** What the browser holds: how many loads it totals per host, and the visits it can name. */
let totals: Record<string, number>
let visits: Record<string, number[]>

beforeEach(() => {
  data = {}
  totals = {}
  visits = {}
  vi.mocked(browser.storage.local.get).mockImplementation(async (keys: any) => {
    const wanted: string[] = keys === null || keys === undefined ? Object.keys(data) : typeof keys === 'string' ? [keys] : keys
    // Copies, as the real storage gives
    return structuredClone(Object.fromEntries(wanted.filter(key => key in data).map(key => [key, data[key]])))
  })
  vi.mocked(browser.storage.local.set).mockImplementation(async (items: any) => {
    Object.assign(data, structuredClone(items))
  })
  vi.mocked(browser.storage.local.remove).mockImplementation(async (keys: any) => {
    for (const key of typeof keys === 'string' ? [keys] : keys)
      delete data[key]
  })
  ;(browser as any).history = {
    search: async () => Object.entries(totals).map(([host, visitCount]) => ({ url: `https://${host}/`, lastVisitTime: VISITED, visitCount })),
    getVisits: async ({ url }: { url: string }) => (visits[new URL(url).hostname] ?? []).map(visitTime => ({ visitTime, transition: 'link' })),
  }
})

const count = (host: string) => (data[host] as SiteVisitData | undefined)?.count

describe('the two passes together', () => {
  it('replaces the quick figure of every site, not of the last one alone', async () => {
    totals = { 'a.test': 10, 'b.test': 10, 'c.test': 10 }
    visits = { 'a.test': [VISITED], 'b.test': [VISITED], 'c.test': [VISITED] }

    await runHistoryImport({ mode: 'quick' })
    expect([count('a.test'), count('b.test'), count('c.test')]).toEqual([10, 10, 10])
    await runHistoryImport({ mode: 'full' })
    expect([count('a.test'), count('b.test'), count('c.test')]).toEqual([1, 1, 1])
    expect(QUICK_IMPORT_KEY in data).toBe(false)
  })

  it('does so after a cancelled full pass and a second quick one', async () => {
    totals = { 'a.test': 10, 'b.test': 10 }
    visits = { 'a.test': [VISITED], 'b.test': [VISITED] }

    await runHistoryImport({ mode: 'quick' })
    expect((await runHistoryImport({ mode: 'full', shouldStop: () => true })).status).toBe('cancelled')
    totals = { 'a.test': 30, 'b.test': 30 }
    await runHistoryImport({ mode: 'quick' })
    await runHistoryImport({ mode: 'full' })

    expect([count('a.test'), count('b.test')]).toEqual([1, 1])
  })

  it('keeps the note of a site whose visits could not be read, for the next import', async () => {
    totals = { 'a.test': 30, 'b.test': 5 }
    visits = { 'b.test': [VISITED] }

    await runHistoryImport({ mode: 'quick' })
    await runHistoryImport({ mode: 'full' })
    expect(count('a.test')).toBe(30)
    expect(Object.keys(data[QUICK_IMPORT_KEY])).toEqual(['a.test'])

    visits['a.test'] = [VISITED]
    await runHistoryImport({ mode: 'quick' })
    await runHistoryImport({ mode: 'full' })
    expect(count('a.test')).toBe(1)
  })

  it('leaves nothing behind when the records are reset under it', async () => {
    totals = { 'a.test': 10 }
    let reset = false
    const result = await runHistoryImport({
      mode: 'quick',
      prepare: async () => {
        await removeVisitRecords(records => Object.keys(records))
        reset = true
      },
      shouldStop: () => reset,
    })

    expect(result.status).toBe('cancelled')
    expect(HISTORY_IMPORT_STATE_KEY in data).toBe(false)
    expect(data).toEqual({})
  })
})
