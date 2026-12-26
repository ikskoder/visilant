import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import english from '../../../extension/_locales/en/messages.json'
import { languages, matchLanguage, messagesPath } from '../languages'

describe('language selection', () => {
  it('honours preference order and maps regional tags to shipped catalogues', () => {
    expect(matchLanguage(['xx', 'pt-PT', 'en'])).toBe('pt_BR')
    expect(matchLanguage(['zh-Hans-CN'])).toBe('zh_CN')
    expect(matchLanguage(['yue-HK', 'zh'])).toBe('yue')
    expect(matchLanguage(['pa-Arab-PK'])).toBe('pnb')
    expect(matchLanguage(['tl-PH'])).toBe('fil')
    expect(matchLanguage(['es-419'])).toBe('es')
    expect(matchLanguage(['zz'])).toBe('en')
  })

  it('keeps unknown settings out of resource paths', () => {
    expect(messagesPath('../assets')).toBe('/_locales/en/messages.json')
    expect(messagesPath('ur')).toBe('/assets/languages/ur/messages.json')
  })
})

function slots(message: string) {
  return (message.match(/\{[^}]+\}|\$\d+/g) ?? []).sort()
}

describe('shipped translations', () => {
  it('offers each language once', () => {
    expect(new Set(languages.map(lang => lang.code)).size).toBe(languages.length)
  })

  it.each(languages)('loads the complete $code catalogue with the expected substitutions', ({ code }) => {
    const file = resolve(__dirname, '../../../extension', messagesPath(code).slice(1))
    const entries = JSON.parse(readFileSync(file, 'utf8')) as Record<string, { message: string }>
    expect(Object.keys(entries).sort()).toEqual(Object.keys(english).sort())
    const invalid = Object.entries(english).filter(([key, source]) => {
      const text = entries[key].message
      return !text.trim() || slots(text).join() !== slots(source.message).join()
    })
    expect(invalid.map(([key]) => key)).toEqual([])
    expect(entries.extensionDescription.message.length).toBeLessThanOrEqual(132)
    // An extra dot next to a framed name can be read as part of the address.
    const punctuation = Object.entries(entries)
      .filter(([key]) => /^(?:domainMarker|lookalikeReason|emailLocal)/.test(key))
      .filter(([, { message }]) => /\{(?:domain|site|real|platform|ending|name|reads|plain)\}[,.;:!?]/.test(message))
    expect(punctuation.map(([key]) => key)).toEqual([])
    // LookalikeNotice renders the imitated name before the actual destination.
    const sentence = entries.lookalikeReasonSubdomain.message
    expect(sentence.indexOf('{site}')).toBeLessThan(sentence.indexOf('{real}'))
  })
})
