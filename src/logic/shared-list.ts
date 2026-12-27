import type { Ref } from 'vue'
import { watch } from 'vue'

/**
 * How long a list waits after the last keystroke before it is stored.
 *
 * Every one of these writes goes out to every context: the service worker and
 * every open tab are watching the same keys, and each of them rebuilds the whole
 * runtime set from the new value. Typing a domain a character at a time made
 * that happen once per character.
 *
 * Short enough that pressing Update straight after typing still finds the list
 * stored, long enough that a word typed at speed is one write.
 */
export const LIST_WRITE_DELAY_MS = 400

/**
 * One list edited in two places, as one: what the other place stored, with the
 * lines added here put after it and the lines deleted here taken out of it.
 *
 * `base` is what both started from, which is what tells a line deleted here
 * from a line added there.
 */
export function mergeLists(base: string[], mine: string[], theirs: string[]): string[] {
  const deleted = new Set(base.filter(line => !mine.includes(line)))
  const kept = theirs.filter(line => !deleted.has(line))
  const added = mine.filter(line => !base.includes(line) && !kept.includes(line))
  return [...kept, ...added]
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((line, index) => line === b[index])

function asLines(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((line): line is string => typeof line === 'string') : []
}

/**
 * A text field holding a list kept in `storage.local`, one line per entry.
 *
 * The settings page can be open twice, and the background adds to one of these
 * lists as well. Each field used to be read once and written whole, so an edit
 * in one tab erased what the other had stored a minute earlier.
 */
export function shareList(
  text: Ref<string>,
  key: string,
  parse: (raw: string) => string[],
  /** Told the error of a write that failed, and null after one that did not */
  onWritten: (error: unknown) => void = () => {},
) {
  /** What the edit in the field started from */
  let base: string[] = []
  /** What another context stored since then, while an edit here was waiting */
  let theirs: string[] | null = null
  /** Writes of this page whose change event has not come back yet */
  const sent: string[] = []
  let timer: ReturnType<typeof setTimeout> | null = null

  function show(lines: string[]) {
    base = lines
    theirs = null
    // The field keeps its own blank lines and spacing where it already says this
    if (!same(parse(text.value), lines))
      text.value = lines.join('\n')
  }

  /** Store a waiting edit now. Nothing is awaited: the page may be on its way out. */
  function flush() {
    if (timer === null)
      return
    clearTimeout(timer)
    timer = null

    const mine = parse(text.value)
    const stored = theirs ?? base
    const next = theirs ? mergeLists(base, mine, theirs) : mine
    show(next)
    if (same(next, stored))
      return
    sent.push(JSON.stringify(next))
    browser.storage.local.set({ [key]: next }).then(() => onWritten(null), (error: unknown) => {
      // Still an edit nobody has stored, so the next keystroke carries it along
      sent.length = 0
      base = stored
      onWritten(error)
    })
  }

  watch(text, (raw) => {
    if (timer !== null)
      clearTimeout(timer)
    timer = null
    // The field was filled from the store, or an edit was taken back
    if (theirs === null && same(parse(raw), base))
      return
    timer = setTimeout(flush, LIST_WRITE_DELAY_MS)
  }, { flush: 'sync' })

  return {
    key,
    load: (value: unknown) => show(asLines(value)),
    flush,
    /** Another context stored the list, or the write made here has come back. */
    changed(value: unknown) {
      const lines = asLines(value)
      const echo = sent.indexOf(JSON.stringify(lines))
      if (echo !== -1) {
        sent.splice(0, echo + 1)
        return
      }
      if (timer === null)
        show(lines)
      else
        theirs = lines
    },
  }
}
