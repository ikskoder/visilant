import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import browser from 'webextension-polyfill'
import { LIST_WRITE_DELAY_MS, mergeLists, shareList } from '../shared-list'

const parse = (raw: string) => raw.split('\n').map(line => line.trim()).filter(Boolean)

describe('mergeLists', () => {
  it('keeps the lines added on both sides', () => {
    expect(mergeLists(['a'], ['a', 'july'], ['a', 'june'])).toEqual(['a', 'june', 'july'])
  })

  it('keeps a line deleted on either side deleted', () => {
    expect(mergeLists(['a', 'b', 'c'], ['b', 'c'], ['a', 'c'])).toEqual(['c'])
  })
})

describe('shareList', () => {
  const set = vi.mocked(browser.storage.local.set)

  beforeEach(() => {
    vi.useFakeTimers()
    set.mockReset()
    set.mockResolvedValue(undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('writes nothing for a field filled from the store', () => {
    const text = ref('')
    shareList(text, 'k', parse).load(['a', 'b'])
    vi.runAllTimers()
    expect(text.value).toBe('a\nb')
    expect(set).not.toHaveBeenCalled()
  })

  it('stores a waiting edit at once when the page is leaving, and only once', () => {
    const text = ref('')
    const list = shareList(text, 'k', parse)
    list.load(['a'])
    text.value = 'a\nnew'
    list.flush()
    vi.runAllTimers()
    expect(set.mock.calls).toEqual([[{ k: ['a', 'new'] }]])
  })

  it('shows what another tab stored, and adds to it instead of replacing it', () => {
    const text = ref('')
    const list = shareList(text, 'k', parse)
    list.load([])
    list.changed(['june'])
    expect(text.value).toBe('june')
    text.value = 'june\njuly'
    vi.advanceTimersByTime(LIST_WRITE_DELAY_MS)
    expect(set.mock.calls).toEqual([[{ k: ['june', 'july'] }]])
  })

  it('merges a change that lands while an edit is waiting', () => {
    const text = ref('')
    const list = shareList(text, 'k', parse)
    list.load(['a'])
    text.value = 'a\nmine'
    list.changed(['a', 'theirs'])
    expect(text.value).toBe('a\nmine')
    vi.advanceTimersByTime(LIST_WRITE_DELAY_MS)
    expect(set.mock.calls).toEqual([[{ k: ['a', 'theirs', 'mine'] }]])
    expect(text.value).toBe('a\ntheirs\nmine')
  })

  it('takes its own write coming back as no news', () => {
    const text = ref('')
    const list = shareList(text, 'k', parse)
    list.load([])
    text.value = 'one'
    vi.advanceTimersByTime(LIST_WRITE_DELAY_MS)
    text.value = 'one\ntwo'
    vi.advanceTimersByTime(LIST_WRITE_DELAY_MS)
    list.changed(['one'])
    expect(text.value).toBe('one\ntwo')
    list.changed(['one', 'two'])
    expect(text.value).toBe('one\ntwo')
  })

  it('keeps a blank line somebody is about to type on', () => {
    const text = ref('')
    const list = shareList(text, 'k', parse)
    list.load(['a'])
    text.value = 'a\n'
    vi.runAllTimers()
    expect(text.value).toBe('a\n')
    expect(set).not.toHaveBeenCalled()
  })

  it('says when a write failed, and stores that edit with the next one', async () => {
    const text = ref('')
    const written = vi.fn()
    const list = shareList(text, 'k', parse, written)
    list.load([])
    set.mockRejectedValueOnce(new Error('full'))
    text.value = 'one'
    await vi.advanceTimersByTimeAsync(LIST_WRITE_DELAY_MS)
    expect(written).toHaveBeenLastCalledWith(expect.any(Error))
    text.value = 'one\n'
    await vi.advanceTimersByTimeAsync(LIST_WRITE_DELAY_MS)
    expect(set).toHaveBeenLastCalledWith({ k: ['one'] })
    expect(written).toHaveBeenLastCalledWith(null)
  })

  it('stores an emptied list as empty', () => {
    const text = ref('')
    const list = shareList(text, 'k', parse)
    list.load(['a'])
    text.value = ''
    vi.runAllTimers()
    expect(set.mock.calls).toEqual([[{ k: [] }]])
  })
})
