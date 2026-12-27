import type { QuickImportEntry } from './history-import'
import type { SiteVisitData } from './storage'
import { siteDomain, visitKey } from './domain-boundary'
import { HISTORY_IMPORT_STATE_KEY, QUICK_IMPORT_KEY } from './history-import'
import { visitRecordEntries } from './visit-reset'
import { runVisitStep } from './visit-store'

/**
 * One-off: the records kept under `www.X` and under `X.` move into `X`.
 *
 * Every write and read now goes through `visitKey`, so a record still sitting
 * under another spelling is one nothing will ever read again – and the site it
 * belongs to would read as a stranger to somebody who has been there every day.
 *
 * `{ stale }` is a half-way mark, written in the same `set` as the merged records.
 * The worker can be stopped at any moment, and stopped between writing `X` and
 * deleting `www.X` it would otherwise add the same visits to `X` a second time
 * on the next start. Found half-way, the next run only finishes the deleting. It
 * names the keys rather than leaving them to be worked out again: the next run
 * may be a newer version, whose `visitKey` folds names this one never merged.
 */
export const VISIT_KEY_FOLD_KEY = '__visilantVisitKeysFolded'

/**
 * The mark of the first such move, in 4.0.0, which knew only `www.`.
 *
 * True where it finished, `'merged'` where it was stopped before the deleting.
 */
export const WWW_FOLD_KEY = '__visilantWwwFolded'

/**
 * Two records of one site, as one.
 *
 * The same fold a family verdict already takes (`aggregateFamiliarityStats`),
 * so no family total and no familiar-index entry moves: visits add up, since a
 * navigation is only ever counted under one name. Active days take the larger,
 * which undercounts days spent on both names exactly as the family fold does,
 * and the first visit takes the earlier.
 *
 * Silenced if either one was. Lifting a silence writes the flag back to false on
 * a record that already exists, which looks exactly like never having silenced
 * it, so a true is the only value here that is known to be somebody's choice.
 */
export function mergeVisitRecords(a: SiteVisitData | undefined, b: SiteVisitData): SiteVisitData {
  if (!a)
    return { ...b, ignored: b.ignored === true }

  const merged: SiteVisitData = {
    count: a.count + b.count,
    lastSeen: Math.max(a.lastSeen, b.lastSeen),
    ignored: a.ignored === true || b.ignored === true,
  }

  const firstSeen = [a.firstSeen, b.firstSeen].filter((value): value is number => typeof value === 'number' && value > 0)
  if (firstSeen.length)
    merged.firstSeen = Math.min(...firstSeen)

  const activeDays = [a.activeDays, b.activeDays].filter((value): value is number => typeof value === 'number')
  if (activeDays.length)
    merged.activeDays = Math.max(...activeDays)

  // Kept if either silence was put on a familiar site: the automatic lift passing
  // over a silence it might have taken is the side to err on
  if ((a.ignored && a.silencedWhileFamiliar) || (b.ignored && b.silencedWhileFamiliar))
    merged.silencedWhileFamiliar = true

  return merged
}

/**
 * What the fold has to write and what it has to delete, from a snapshot.
 *
 * Only keys `visitKey` would change are touched, which is not the same as every
 * key starting with `www.`: `www.co.uk` and `www.github.io` are their own names.
 */
export function planVisitKeyFold(all: Record<string, unknown>): { merged: Record<string, SiteVisitData>, stale: string[] } {
  const merged: Record<string, SiteVisitData> = {}
  const stale: string[] = []
  const records = new Map(visitRecordEntries(all))

  for (const [key, record] of records) {
    const target = visitKey(key)
    if (target === key)
      continue
    stale.push(key)
    merged[target] = mergeVisitRecords(merged[target] ?? records.get(target), record)
  }

  return { merged, stale }
}

/** What 4.0.0 had merged and not yet deleted, when it was stopped half-way. */
function leftByWwwFold(all: Record<string, unknown>): string[] {
  if (all[WWW_FOLD_KEY] !== 'merged')
    return []
  // Its `visitKey` lowered the case and dropped the www, and nothing else
  return visitRecordEntries(all).map(([key]) => key).filter((key) => {
    const lower = key.toLowerCase()
    return key !== lower || (lower.startsWith('www.') && siteDomain(lower.slice('www.'.length)) !== null)
  })
}

/**
 * The notes a quick import left, moved along with the records they are about.
 *
 * The full pass that reads them looks a site up under its new name, and takes
 * whatever the record holds above the note for visits counted since. A record
 * that brought no note of its own brings its count, or its visits would pass for
 * new ones and be counted on top of the same visits in the browser's history.
 */
function foldQuickNotes(all: Record<string, unknown>, stale: string[]): Record<string, QuickImportEntry> | null {
  const notes = all[QUICK_IMPORT_KEY] as Record<string, QuickImportEntry> | undefined
  if (!notes || typeof notes !== 'object')
    return null

  const folded = { ...notes }
  const count = (key: string) => (all[key] as SiteVisitData | undefined)?.count ?? 0
  for (const key of stale) {
    const target = visitKey(key)
    if (!folded[key] && !folded[target])
      continue
    const [before, quick] = folded[target] ?? [count(target), count(target)]
    const [staleBefore, staleQuick] = folded[key] ?? [count(key), count(key)]
    folded[target] = [before + staleBefore, Math.max(before, quick) + Math.max(staleBefore, staleQuick)]
    delete folded[key]
  }
  return folded
}

/**
 * Run the fold, once, in the same line as every visit write.
 *
 * Queued before anything else the worker starts – an import resuming after the
 * update, the first navigation, a silence pressed in the popup – so none of
 * them lands on a record the fold has not reached yet. The import in particular
 * already writes folded counts taken with max, and merged after it the same
 * visits would be added twice.
 *
 * Resolves to whether anything moved, so the caller knows to redraw the tabs.
 */
export function foldVisitKeys(): Promise<boolean> {
  return runVisitStep(async () => {
    const mark = (await browser.storage.local.get(VISIT_KEY_FOLD_KEY))[VISIT_KEY_FOLD_KEY] as true | { stale: string[] } | undefined
    if (mark === true)
      return false

    let stale: string[]
    if (mark) {
      stale = mark.stale
    }
    else {
      const all = await browser.storage.local.get(null)
      // Already counted in the records they were merged into, so they are out of
      // the plan and only deleted
      const merged = leftByWwwFold(all)
      for (const key of merged)
        delete all[key]

      const plan = planVisitKeyFold(all)
      stale = [...merged, ...plan.stale]
      const writes: Record<string, unknown> = { ...plan.merged, [VISIT_KEY_FOLD_KEY]: { stale } }

      const notes = foldQuickNotes(all, plan.stale)
      if (notes)
        writes[QUICK_IMPORT_KEY] = notes

      // A full pass that was cut short walks hostnames in sorted order and
      // resumes after the last one it finished. Folding moves names across that
      // point, so a host it never scanned could be skipped for good. Starting
      // the pass over costs a rescan and changes nothing, it folds by min and max.
      const state = all[HISTORY_IMPORT_STATE_KEY] as { cursor?: string } | undefined
      if (state && typeof state === 'object' && state.cursor)
        writes[HISTORY_IMPORT_STATE_KEY] = { ...state, cursor: '' }

      await browser.storage.local.set(writes)
    }
    if (stale.length)
      await browser.storage.local.remove(stale)
    await browser.storage.local.set({ [VISIT_KEY_FOLD_KEY]: true })
    return stale.length > 0
  })
}
