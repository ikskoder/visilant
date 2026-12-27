import type { SiteVisitData } from './storage'
import type { HistoryVisit } from './visit-stats'
import { visitKey } from './domain-boundary'
import { hasHistoryApi } from './platform'
import { isTrackableHostname, summarizeVisits } from './visit-stats'
import { runVisitStep, updateVisitRecords, visitGeneration } from './visit-store'

export interface ImportedDomainStats {
  count: number
  lastSeen: number
  firstSeen?: number
  activeDays?: number
}

/**
 * Hostname of a browser-history entry, or null if the entry is not a web page we
 * track (non-http schemes, localhost and other dotless names, unparseable URLs).
 *
 * Folded into the record's key here, before anything is grouped by it: `www.X`
 * and `X` then share one count and one set of days, where folding at write time
 * would have made two entries of one batch collide on the same key.
 */
export function hostnameFromHistoryUrl(url: string | undefined): string | null {
  if (!url)
    return null

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
      return null

    const hostname = parsed.hostname.toLowerCase()
    return isTrackableHostname(hostname) ? visitKey(hostname) : null
  }
  catch {
    return null
  }
}

/**
 * Merge imported history stats into an existing record.
 *
 * Deliberately idempotent – every field folds by min/max rather than by addition,
 * so importing twice cannot inflate the counters. The count after a quick pass
 * is the one exception, and still folds by max – see `importedCount`. `ignored` is user intent and is
 * never touched by an import.
 */
export function mergeImportedStats(
  existing: SiteVisitData | undefined,
  imported: ImportedDomainStats,
  quick?: QuickImportEntry,
): SiteVisitData {
  const merged: SiteVisitData = {
    count: importedCount(existing?.count || 0, imported.count, quick),
    lastSeen: Math.max(existing?.lastSeen || 0, imported.lastSeen),
    ignored: existing?.ignored || false,
  }
  // Part of the silence, and user intent like it – see canAutoLift
  if (existing?.ignored && existing.silencedWhileFamiliar)
    merged.silencedWhileFamiliar = true

  const firstSeen = [existing?.firstSeen, imported.firstSeen].filter(
    (value): value is number => typeof value === 'number' && value > 0,
  )
  if (firstSeen.length)
    merged.firstSeen = Math.min(...firstSeen)

  const activeDays = [existing?.activeDays, imported.activeDays].filter(
    (value): value is number => typeof value === 'number',
  )
  if (activeDays.length)
    merged.activeDays = Math.max(...activeDays)

  return merged
}

/**
 * What a quick pass found for one hostname: the count before it, and its own.
 *
 * The quick pass has only the browser's total of loads for each address, which
 * counts every reload, so its figure is too high for a site that reloads itself.
 * The full pass reads the visits one by one and has an honest figure, but a merge
 * by the larger of the two would keep the quick one for ever. So the quick pass
 * leaves this note, and the full pass takes its own figure in place of the quick
 * one while keeping whatever was counted live in between.
 *
 * `quick` is what the record stood at once the pass had written it, so anything
 * above it was counted live.
 */
export type QuickImportEntry = [before: number, quick: number]

/**
 * The note a quick pass leaves, on top of the one an earlier pass left.
 *
 * A full pass can be cancelled or killed, and the next import starts with a
 * quick pass again. The visits counted live between the two belong to the count
 * before the import, and the earlier quick figure does not: left out of the note,
 * the difference between the two quick figures passed for live visits, and a site
 * that reloads itself went from 3 visits to 20.
 */
export function quickImportNote(existing: number, imported: number, earlier?: QuickImportEntry): QuickImportEntry {
  const before = earlier
    ? earlier[0] + Math.max(0, existing - Math.max(...earlier))
    : existing
  return [before, Math.max(existing, imported)]
}

/** Where quick passes leave their notes until a full pass has used them. */
export const QUICK_IMPORT_KEY = '__visilantQuickImport'

/**
 * The count after an import, see `QuickImportEntry`.
 *
 * A visit counted live after the quick pass is in the browser's history as
 * well, so the full pass has already counted it. Hence the larger of the two
 * rather than their sum, which also gives the same answer however often it runs.
 */
export function importedCount(existing: number, imported: number, quick?: QuickImportEntry): number {
  if (!quick)
    return Math.max(existing, imported)
  const [before, quickCount] = quick
  const live = Math.max(0, existing - Math.max(before, quickCount))
  return Math.max(before + live, imported)
}

// ==========================================
// Deciding whether to import on its own
// ==========================================

/** Where a running or finished import publishes itself for the UI to watch. */
export const HISTORY_IMPORT_STATE_KEY = '__visilantHistoryImport'

/** Marks that the one-off automatic import has already been decided on. */
export const HISTORY_AUTO_IMPORT_KEY = '__visilantHistoryAutoImported'

function isVisitRecord(value: unknown): value is SiteVisitData {
  if (!value || typeof value !== 'object')
    return false
  const record = value as Partial<SiteVisitData>
  return typeof record.count === 'number' && typeof record.lastSeen === 'number'
}

/**
 * Does this profile already hold visit data?
 *
 * Visit records share `storage.local` with a handful of internal keys, so the
 * shape of the value decides this, not the key.
 */
export function hasVisitRecords(records: Record<string, unknown>): boolean {
  return Object.values(records).some(isVisitRecord)
}

/**
 * Decide whether the one-off automatic import should run.
 *
 * A fresh install always imports. Until it has seen the user's own sites the
 * extension knows nothing it can call familiar, so it would warn about the bank,
 * the mailbox and everything else on day one – noise that looks like a broken
 * extension and takes dozens of clicks to teach away.
 *
 * An update only imports into an empty profile. Someone who has been using the
 * extension already has counts that are their own history of it. Rewriting them
 * from the browser behind their back is not ours to do.
 */
export function shouldAutoImport(options: {
  reason: string
  alreadyDecided: boolean
  records: Record<string, unknown>
}): boolean {
  if (options.alreadyDecided)
    return false
  if (options.reason === 'install')
    return true
  if (options.reason === 'update')
    return !hasVisitRecords(options.records)
  return false
}

// ==========================================
// Running an import
// ==========================================

/**
 * `unsupported` is the browser saying there is no history to read: Firefox for
 * Android has no history API at all. It is not a failure and retrying cannot
 * help, so it is worth its own state rather than being folded into `failed`.
 */
export type HistoryImportStatus = 'running' | 'done' | 'cancelled' | 'failed' | 'unsupported'

/**
 * `reading` is the single `history.search()` call and has no progress to report.
 * `scanning` is the per-URL visit lookup of a full import, and `saving` is the
 * write back into storage.
 */
export type HistoryImportPhase = 'reading' | 'scanning' | 'saving'

/**
 * Where a run has got to in the two-pass chain, and what a resume should do.
 *
 * `status` alone could not say this. The quick pass finishes by publishing
 * `done`, the rebuild that follows takes a while, and only then does the full
 * pass publish `running` – so a worker torn down in that gap left a state that
 * said the import was finished, and the full pass, with every first-visit date
 * in it, was lost for good. The stage is written before each step rather than
 * after it, so an interrupted chain always names the step it never finished.
 */
export type HistoryImportStage
  = | 'quick-running'
    | 'full-pending'
    | 'full-running'
    | 'done'

export interface HistoryImportState {
  status: HistoryImportStatus
  mode: 'quick' | 'full'
  phase: HistoryImportPhase
  /** Progress inside the current phase. A `total` of 0 means "no count yet". */
  current: number
  total: number
  /** Hostnames stored and visits behind them – final once status is `done`. */
  domains: number
  visits: number
  /** When the import stopped. 0 while it is still running. */
  finishedAt: number
  /** Part of the automatic chain, so the background is allowed to resume it. */
  auto: boolean
  /** Heartbeat. A `running` state that stopped ticking was killed, not finished. */
  updatedAt: number
  /** Times the automatic import has been picked up again after being killed. */
  attempts: number
  /**
   * When a full pass last completed, carried across runs.
   *
   * Without it a later quick refresh would look like the only import that ever
   * ran, and the settings page would claim the first-visit dates are missing
   * when they are sitting in storage.
   */
  fullDoneAt: number
  /**
   * Who is writing this state.
   *
   * There is one import state key and there used to be nothing stopping two runs
   * from writing it: a background resume and a Re-import pressed on the settings
   * page would each overwrite the other's progress, and Cancel would stop
   * whichever one happened to be reading the flag rather than the one on screen.
   */
  runId: string
  /** See `HistoryImportStage`. */
  stage: HistoryImportStage
  /**
   * The last hostname a full pass finished, in the order it walks them.
   *
   * A resume continues after this rather than guessing from the records. The
   * guess was that a hostname with an `activeDays` had already been scanned –
   * but every record written by an ordinary visit has one, so a host imported
   * once was excluded from every later Re-import as well.
   */
  cursor: string
}

/** A running import that stopped publishing for this long was killed. */
export const IMPORT_HEARTBEAT_TIMEOUT_MS = 2 * 60 * 1000

/** Is an import actually in flight, as opposed to a `running` state left behind? */
export function isImportAlive(state: HistoryImportState | null, now: number): boolean {
  return !!state && state.status === 'running' && now - (state.updatedAt || 0) < IMPORT_HEARTBEAT_TIMEOUT_MS
}

/**
 * What to tell the user about the state of their import.
 *
 * `partial` is the case worth spelling out: visit counts are in, so warnings
 * behave correctly, but no full pass ever finished, so the dates are blank and
 * running one by hand is worth it. `interrupted` looks the same as running from
 * the state alone and is told apart by the heartbeat. `unsupported` is read off
 * a published state, so a browser with no history API that has never been asked
 * to import still reads as `never` – the caller knows which one it is.
 */
export type ImportHealth = 'never' | 'running' | 'complete' | 'partial' | 'interrupted' | 'cancelled' | 'failed' | 'unsupported'

/**
 * The automatic import between its two passes: the quick one has finished and
 * the full one has not started yet, while the visit records are folded in. The
 * state says `done` then, and read as finished it offered a button that the
 * import already running would refuse.
 */
function isBetweenPasses(state: HistoryImportState | null, now: number): boolean {
  return !!state && state.auto && state.stage === 'full-pending' && now - (state.updatedAt || 0) < IMPORT_HEARTBEAT_TIMEOUT_MS
}

export function describeImportHealth(
  state: HistoryImportState | null,
  now: number,
  runningHere = false,
): ImportHealth {
  if (runningHere || isImportAlive(state, now) || isBetweenPasses(state, now))
    return 'running'
  if (!state)
    return 'never'
  if (state.status === 'unsupported')
    return 'unsupported'
  if (state.status === 'running')
    return 'interrupted'
  if (state.status === 'failed')
    return 'failed'
  if (state.status === 'cancelled')
    return state.fullDoneAt ? 'complete' : 'cancelled'
  return state.fullDoneAt ? 'complete' : 'partial'
}

/** How many `history.getVisits()` calls a full import keeps in flight at once. */
const IMPORT_CONCURRENCY = 12
/** Hostnames written per `storage.local.set()` call. */
const IMPORT_WRITE_BATCH = 500
/** Scanned URLs between two published progress updates. */
const IMPORT_PUBLISH_EVERY = 200
/**
 * Roughly how many URLs a full import scans between checkpoints.
 *
 * The unit is deliberately URLs and not hostnames: one hostname can hold
 * thousands of pages, so a fixed number of hostnames per checkpoint would make
 * the interval between saves wildly uneven.
 */
const IMPORT_CHECKPOINT_URLS = 2000

/** A name for one run, so two of them cannot be mistaken for each other. */
export function newImportRunId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Is somebody else's run in flight right now?
 *
 * Checked before starting and again on every heartbeat. A run that finds the
 * state has been taken over stops rather than fighting for the key: the other
 * one is the one the user is watching.
 */
export function isHeldByAnother(state: HistoryImportState | null, runId: string, now: number): boolean {
  return Boolean(state) && state!.runId !== runId && isImportAlive(state, now)
}

/**
 * Import visit counts from the browser history into `storage.local`.
 *
 * Quick mode uses the per-URL summary the browser already keeps (visit count and
 * last visit time) – one API call in total, but it cannot say when the user first
 * visited a site. Full mode additionally asks for the individual visits of every
 * URL, which yields a real `firstSeen` and a real active-day count at the cost of
 * one call per URL.
 *
 * A full import saves as it goes, in checkpoints of whole hostnames, so a browser
 * that is closed halfway does not throw the work away – `resume` then picks up at
 * the hostnames that have no `activeDays` yet. Checkpointing by hostname rather
 * than by position matters: active days are counted per hostname, so a hostname
 * split across a checkpoint would have its days counted twice over and merged by
 * max, quietly under-reporting.
 *
 * Progress is both handed to `onProgress` (for whoever started it) and written to
 * `HISTORY_IMPORT_STATE_KEY` (for any other context watching), because the
 * automatic import runs in the background while the welcome page watches from a
 * tab that may be opened, closed or reloaded at any point.
 */
export async function runHistoryImport(options: {
  mode: 'quick' | 'full'
  onProgress?: (state: HistoryImportState) => void
  shouldStop?: () => boolean
  /** Continue a full pass after the hostname it last finished. */
  resume?: boolean
  /** Mark the state as resumable by the background. */
  auto?: boolean
  attempts?: number
  /** The run this pass belongs to. One id for a whole quick-then-full chain. */
  runId?: string
  /** Where this pass sits in that chain – see `HistoryImportStage`. */
  stage?: HistoryImportStage
  /** The stage to leave behind on success. `full-pending` keeps a chain alive. */
  nextStage?: HistoryImportStage
  /** What has to be settled before anything is read. A failure of it fails the pass. */
  prepare?: () => Promise<unknown>
}): Promise<HistoryImportState> {
  const {
    mode,
    onProgress,
    shouldStop,
    resume,
    auto = false,
    attempts = 0,
    runId = newImportRunId(),
    stage = mode === 'quick' ? 'quick-running' : 'full-running',
    nextStage = 'done',
    prepare,
  } = options

  // Everything this run writes belongs to the records as they are now. A reset
  // moves the generation on, and the writes still queued behind it are dropped
  // instead of putting back what the user asked to be gone.
  const startedAtGeneration = visitGeneration()

  const previous = await readHistoryImportState()

  // One state key, one writer. A background resume and a Re-import pressed on
  // the settings page used to overwrite each other's progress, and Cancel then
  // stopped whichever of them read the flag rather than the one on screen.
  if (isHeldByAnother(previous, runId, Date.now()))
    return { ...previous! }

  const state: HistoryImportState = {
    status: 'running',
    mode,
    phase: 'reading',
    current: 0,
    total: 0,
    domains: 0,
    visits: 0,
    finishedAt: 0,
    auto,
    updatedAt: Date.now(),
    attempts,
    // Whatever an earlier run achieved is still in storage, so it survives here too
    fullDoneAt: previous?.fullDoneAt || 0,
    runId,
    stage,
    // Only a resume of the same run continues where it left off. An ordinary
    // Re-import starts at the beginning and rescans every hostname, which is
    // what "re-import" means.
    cursor: resume && previous?.runId === runId ? (previous?.cursor || '') : '',
  }

  /** Set when somebody else takes the state over mid-run. */
  let lost = false

  const publish = async () => {
    state.updatedAt = Date.now()
    onProgress?.({ ...state })

    // The lease, checked as it is renewed. A run that has been taken over stops
    // rather than fighting for the key – the other one is the one on screen.
    const current = await readHistoryImportState()
    if (isHeldByAnother(current, runId, Date.now())) {
      lost = true
      return
    }

    // In line with the reset, which deletes this key along with the records. A run
    // it stopped would otherwise put back a cancelled import nobody asked about.
    await runVisitStep(async () => {
      if (visitGeneration() === startedAtGeneration)
        await browser.storage.local.set({ [HISTORY_IMPORT_STATE_KEY]: { ...state } })
    })
  }

  const finish = async (status: HistoryImportStatus) => {
    state.status = status
    state.finishedAt = Date.now()
    if (status === 'done' && mode === 'full')
      state.fullDoneAt = state.finishedAt
    // The stage is what a resume reads. `done` only when the whole chain is
    // done – a quick pass with a full one still to come leaves `full-pending`.
    if (status === 'done')
      state.stage = nextStage
    await publish()
    return { ...state }
  }

  // Published as a state rather than thrown, so every caller – the welcome page,
  // the options page, the automatic chain – reads it the same way it reads any
  // other outcome
  if (!hasHistoryApi())
    return finish('unsupported')

  /**
   * Fold a batch of finished hostnames into what is already stored.
   *
   * Through the shared writer, so the merge sees the record as it is at the
   * moment of the write. Reading a batch and writing it back separately meant a
   * navigation or an ignore landing in between was undone by this, and a record
   * a reset had just deleted could be written back by a batch still in flight.
   */
  const writeHostnames = async (
    hostnames: string[],
    stats: Map<string, ImportedDomainStats>,
    onBatch?: (written: number) => Promise<void>,
  ) => {
    for (let offset = 0; offset < hostnames.length; offset += IMPORT_WRITE_BATCH) {
      const chunk = hostnames.slice(offset, offset + IMPORT_WRITE_BATCH)
      // Read and written with the records, in the same step – see `alongside`
      let notes: Record<string, QuickImportEntry> = {}

      await updateVisitRecords(
        chunk,
        (hostname, existing, stored) => {
          // One object for the whole batch. A fresh one per hostname, where
          // nothing is stored yet, kept only the last note of the first batch
          notes = (stored[QUICK_IMPORT_KEY] ?? notes) as Record<string, QuickImportEntry>
          const imported = stats.get(hostname)!
          if (mode === 'full') {
            const note = notes[hostname]
            // Used once: the count is honest from here on
            delete notes[hostname]
            return mergeImportedStats(existing, imported, note)
          }
          notes[hostname] = quickImportNote(existing?.count || 0, imported.count, notes[hostname])
          return mergeImportedStats(existing, imported)
        },
        {
          generation: startedAtGeneration,
          alsoRead: [QUICK_IMPORT_KEY],
          alongside: () => ({ [QUICK_IMPORT_KEY]: notes }),
        },
      )

      await onBatch?.(Math.min(offset + chunk.length, hostnames.length))
    }
  }

  try {
    await publish()
    await prepare?.()

    const history = await browser.history.search({
      text: '',
      maxResults: 999999, // can't be 0 bcs of firefox
      startTime: 0, // from the beginning
    })

    // Only http(s) pages on dotted hostnames are tracked, the rest is dropped here
    // so it never reaches the progress total or the per-URL visit lookups.
    const pages: { url: string, hostname: string, lastVisitTime?: number, visitCount?: number }[] = []
    for (const item of history) {
      const hostname = hostnameFromHistoryUrl(item.url)
      if (hostname && item.url) {
        pages.push({
          url: item.url,
          hostname,
          lastVisitTime: item.lastVisitTime,
          visitCount: item.visitCount,
        })
      }
    }

    if (mode === 'full') {
      // Sorted so that a resumed run walks the same order as the run it continues
      const urlsByHostname = new Map<string, string[]>()
      for (const page of pages) {
        const urls = urlsByHostname.get(page.hostname)
        if (urls)
          urls.push(page.url)
        else
          urlsByHostname.set(page.hostname, [page.url])
      }
      let hostnames = [...urlsByHostname.keys()].sort()

      // Hostnames an earlier run already finished, and what they hold, so the
      // totals a resumed run reports still describe the whole history.
      //
      // Read off this run's own checkpoint, not off the records. The records
      // were asked whether they had an `activeDays` – and every record an
      // ordinary visit writes has one, so a host imported once was skipped by
      // every later Re-import too, and its dates never improved again.
      let carriedDomains = 0
      let carriedVisits = 0
      if (state.cursor) {
        // Everything after the checkpoint, plus anything before it that has no
        // active-day count. The cursor alone would skip a host that was not in
        // the history when the first pass walked past its position - the list
        // is rebuilt from the history each time, and the history moves. A host
        // before the cursor that already has active days was either scanned by
        // this run or has nothing left to learn.
        const stored = await browser.storage.local.get(hostnames)
        const pending: string[] = []
        for (const hostname of hostnames) {
          const record = stored[hostname] as SiteVisitData | undefined
          if (hostname > state.cursor || typeof record?.activeDays !== 'number') {
            pending.push(hostname)
            continue
          }
          carriedDomains++
          carriedVisits += record?.count || 0
        }
        hostnames = pending
      }

      state.phase = 'scanning'
      state.current = 0
      state.total = hostnames.reduce((sum, hostname) => sum + (urlsByHostname.get(hostname)?.length || 0), 0)
      await publish()

      let sincePublish = 0
      let cursor = 0
      while (cursor < hostnames.length) {
        if (shouldStop?.() || lost)
          return await finish('cancelled')

        // One checkpoint's worth of whole hostnames
        const checkpoint: string[] = []
        let urlCount = 0
        while (cursor < hostnames.length && (checkpoint.length === 0 || urlCount < IMPORT_CHECKPOINT_URLS)) {
          const hostname = hostnames[cursor++]
          checkpoint.push(hostname)
          urlCount += urlsByHostname.get(hostname)?.length || 0
        }

        const visitsByHostname = new Map<string, HistoryVisit[]>()

        const work = checkpoint.flatMap(hostname =>
          (urlsByHostname.get(hostname) || []).map(url => ({ hostname, url })),
        )

        await mapWithConcurrency(
          work,
          IMPORT_CONCURRENCY,
          async (item) => {
            try {
              const visits = await browser.history.getVisits({ url: item.url })
              let list = visitsByHostname.get(item.hostname)
              if (!list) {
                list = []
                visitsByHostname.set(item.hostname, list)
              }
              for (const visit of visits) {
                if (typeof visit.visitTime === 'number')
                  list.push({ time: visit.visitTime, reload: visit.transition === 'reload' })
              }
            }
            catch {
              // A URL can disappear between search() and getVisits() – skip it
            }
            state.current++
            // Publishing every item would mean a storage write per history entry
            if (++sincePublish >= IMPORT_PUBLISH_EVERY) {
              sincePublish = 0
              await publish()
            }
          },
          shouldStop,
        )

        if (shouldStop?.() || lost)
          return await finish('cancelled')

        // Every URL of these hostnames has been read, so their visits can be
        // counted the way the live counter counts them – see `summarizeVisits`
        const stats = new Map<string, ImportedDomainStats>()
        for (const [hostname, list] of visitsByHostname) {
          const summary = summarizeVisits(list)
          if (summary)
            stats.set(hostname, summary)
        }

        await writeHostnames([...stats.keys()], stats)
        state.domains += stats.size
        state.visits += [...stats.values()].reduce((sum, entry) => sum + entry.count, 0)
        // Recorded only after the write: the checkpoint is the promise that
        // everything up to here is in storage, and a resume starts after it
        state.cursor = checkpoint[checkpoint.length - 1]
        await publish()
      }

      state.domains += carriedDomains
      state.visits += carriedVisits
      // Each note went as its hostname got an honest figure. One still here is
      // about a hostname whose visits could not be read this time, and the next
      // pass needs it to correct the count.
      await runVisitStep(async () => {
        const notes = (await browser.storage.local.get(QUICK_IMPORT_KEY))[QUICK_IMPORT_KEY]
        if (notes && !Object.keys(notes).length)
          await browser.storage.local.remove(QUICK_IMPORT_KEY)
      })
      return await finish('done')
    }

    const stats = new Map<string, ImportedDomainStats>()
    for (const page of pages) {
      const lastVisit = page.lastVisitTime
      if (typeof lastVisit !== 'number' || lastVisit <= 0)
        continue

      const existing = stats.get(page.hostname)
      stats.set(page.hostname, {
        count: (existing?.count || 0) + (page.visitCount || 1),
        lastSeen: Math.max(existing?.lastSeen || 0, lastVisit),
      })
    }

    if (shouldStop?.())
      return await finish('cancelled')

    const hostnames = [...stats.keys()]
    state.phase = 'saving'
    state.current = 0
    state.total = hostnames.length
    await publish()

    await writeHostnames(hostnames, stats, async (written) => {
      state.current = written
      await publish()
    })

    state.domains = hostnames.length
    state.visits = [...stats.values()].reduce((sum, entry) => sum + entry.count, 0)
    return await finish('done')
  }
  catch (error) {
    console.error('History import failed:', error)
    return await finish('failed')
  }
}

/** The last published import state, or null if no import has ever run. */
export async function readHistoryImportState(): Promise<HistoryImportState | null> {
  const stored = await browser.storage.local.get(HISTORY_IMPORT_STATE_KEY)
  return (stored[HISTORY_IMPORT_STATE_KEY] as HistoryImportState | undefined) || null
}

/**
 * Run an async task over items with a bounded number of in-flight calls.
 *
 * The full import makes one `history.getVisits()` call per URL, which on a large
 * history is tens of thousands of calls – they have to be queued rather than fired
 * at once, and the user has to be able to stop them.
 */
export async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  task: (item: T, index: number) => Promise<void>,
  shouldStop?: () => boolean,
): Promise<void> {
  let cursor = 0

  const worker = async () => {
    while (cursor < items.length) {
      if (shouldStop?.())
        return
      const index = cursor++
      await task(items[index], index)
    }
  }

  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker),
  )
}
