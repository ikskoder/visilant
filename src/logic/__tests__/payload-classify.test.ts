import { describe, expect, it } from 'vitest'
import { classifyPayload, classifyQrPayload, extractCheckTarget } from '../payload-classify'

describe('classifyPayload', () => {
  it('classifies http(s) URLs', () => {
    expect(classifyPayload('https://example.com/path')).toEqual({ kind: 'url', value: 'https://example.com/path' })
    expect(classifyPayload('HTTPS://EXAMPLE.COM')).toEqual({ kind: 'url', value: 'HTTPS://EXAMPLE.COM' })
    expect(classifyPayload('http://bit.ly/x')).toEqual({ kind: 'url', value: 'http://bit.ly/x' })
  })

  it('classifies mailto with the first address as value', () => {
    expect(classifyPayload('mailto:a@b.com?cc=c@d.com')).toEqual({ kind: 'email', value: 'a@b.com' })
    expect(classifyPayload('mailto:a@b.com,c@d.com')).toEqual({ kind: 'email', value: 'a@b.com' })
  })

  it('classifies a bare email', () => {
    expect(classifyPayload('user@example.com')).toEqual({ kind: 'email', value: 'user@example.com' })
  })

  it('classifies tel/wifi/sms/geo schemes', () => {
    expect(classifyPayload('tel:+1234567890')).toEqual({ kind: 'tel', value: '+1234567890' })
    expect(classifyPayload('WIFI:S:net;T:WPA;P:pw;;')).toEqual({ kind: 'wifi', value: 'WIFI:S:net;T:WPA;P:pw;;' })
    expect(classifyPayload('SMSTO:+1:hi')).toEqual({ kind: 'sms', value: 'SMSTO:+1:hi' })
    expect(classifyPayload('sms:+1234')).toEqual({ kind: 'sms', value: 'sms:+1234' })
    expect(classifyPayload('geo:55.7,37.6')).toEqual({ kind: 'geo', value: 'geo:55.7,37.6' })
  })

  it('falls back to text for everything else', () => {
    expect(classifyPayload('just a phrase')).toEqual({ kind: 'text', value: 'just a phrase' })
    // email inside prose is not an exact email payload
    expect(classifyPayload('write to a@b.com now').kind).toBe('text')
  })
})

describe('extractCheckTarget', () => {
  it('extracts a URL from surrounding prose', () => {
    expect(extractCheckTarget('check this https://evil.example/login page'))
      .toEqual({ kind: 'url', value: 'https://evil.example/login' })
  })

  it('takes whichever stands first, an email or a link', () => {
    expect(extractCheckTarget('https://c.com or a@b.com'))
      .toEqual({ kind: 'url', value: 'https://c.com' })
    expect(extractCheckTarget('a@b.com and https://c.com'))
      .toEqual({ kind: 'email', value: 'a@b.com' })
  })

  it('extracts a bare domain', () => {
    expect(extractCheckTarget('google.com')).toEqual({ kind: 'domain', value: 'google.com' })
  })

  it('extracts a Cyrillic domain', () => {
    expect(extractCheckTarget('почта.рф')).toEqual({ kind: 'domain', value: 'почта.рф' })
  })

  it('extracts the leading full URL even when the tail is truncated', () => {
    expect(extractCheckTarget('https://example.com/full and then https://trunca'))
      .toEqual({ kind: 'url', value: 'https://example.com/full' })
  })

  it('returns null for garbage and empty input', () => {
    expect(extractCheckTarget('just some words')).toBeNull()
    expect(extractCheckTarget('')).toBeNull()
    expect(extractCheckTarget('   ')).toBeNull()
  })
})

describe('an @ that is not a mailbox', () => {
  it.each([
    'https://evil.test/login?email=anna@known.test',
    'https://evil.test/anna@known.test',
    'https://known.test@evil.test/',
  ])('reads %s as the link it is', (link) => {
    expect(extractCheckTarget(link)).toEqual({ kind: 'url', value: link })
    expect(extractCheckTarget(`Open (${link}), now`)).toEqual({ kind: 'url', value: link })
    expect(classifyQrPayload(link)).toEqual({ kind: 'url', value: link })
  })

  it('reads the same link without its scheme', () => {
    const link = { kind: 'url', value: 'https://evil.test/login?email=anna@known.test' }
    expect(extractCheckTarget('evil.test/login?email=anna@known.test')).toEqual(link)
    expect(classifyQrPayload('evil.test/login?email=anna@known.test')).toEqual(link)
    expect(extractCheckTarget('go to evil.test/login?email=anna@known.test now')).toEqual(link)
  })
})

describe('a text of several words', () => {
  it('gives the first link through both doors, never one glued from the whole text', () => {
    for (const text of ['https://c.test or a@b.test', 'https://c.test and write to <a@b.test>'])
      expect([extractCheckTarget(text), classifyQrPayload(text)]).toEqual([{ kind: 'url', value: 'https://c.test' }, { kind: 'url', value: 'https://c.test' }])
  })
})

describe('an @ in a link to a host with no ending', () => {
  it('is no mailbox', () => {
    expect(extractCheckTarget('(evil.test/login?email=anna@known.test)')).toEqual({ kind: 'url', value: 'https://evil.test/login?email=anna@known.test' })
    expect(extractCheckTarget('127.0.0.1/login?email=anna@known.test')).toEqual({ kind: 'url', value: 'https://127.0.0.1/login?email=anna@known.test' })
    expect(extractCheckTarget('localhost/login?email=anna@known.test')).toBeNull()
  })
})

describe('an address typed without its scheme', () => {
  it('keeps the path, the query, the port and the www', () => {
    expect(classifyQrPayload('go.test/abc?lang=ru').value).toBe('https://go.test/abc?lang=ru')
    expect(classifyQrPayload('go.test:8443/abc').value).toBe('https://go.test:8443/abc')
    expect(classifyQrPayload('www.github.io').value).toBe('https://www.github.io')
    expect(classifyQrPayload('почта.рф/вход').value).toBe('https://почта.рф/вход')
  })
})

describe('an email address read whole', () => {
  it('keeps an apostrophe in the name and drops quotation marks around it', () => {
    expect(extractCheckTarget('o\'user@shop.test')).toEqual({ kind: 'email', value: 'o\'user@shop.test' })
    expect(extractCheckTarget('\'user@shop.test\'')).toEqual({ kind: 'email', value: 'user@shop.test' })
  })

  it('checks nothing rather than a part of what was typed', () => {
    expect(extractCheckTarget('user@shop.test\'x')).toBeNull()
    expect(extractCheckTarget('user@shop.test@other.test')).toBeNull()
    expect(extractCheckTarget('o\'\'user@shop.test')?.value).toBe('o\'\'user@shop.test')
  })

  it('takes the address in the brackets over the one in the name', () => {
    expect(extractCheckTarget('support@known.test <ceo@evil.test>')).toEqual({ kind: 'email', value: 'ceo@evil.test' })
    expect(extractCheckTarget('support@known.test<ceo@evil.test>')).toEqual({ kind: 'email', value: 'ceo@evil.test' })
    expect(extractCheckTarget('<ceo@evil.test>')).toEqual({ kind: 'email', value: 'ceo@evil.test' })
  })

  it('finds a recipient named in the query alone', () => {
    expect(classifyPayload('mailto:?to=a@b.com')).toEqual({ kind: 'email', value: 'a@b.com' })
  })
})

describe('classifyQrPayload', () => {
  // One reading for both doors. The long-press menu stopped at
  // `classifyPayload`, so a bare name in a QR code was raw text there and a
  // domain on the check page - two different screens for the same code.
  it('reads a bare name as the site it is', () => {
    expect(classifyQrPayload('example.com')).toEqual({ kind: 'url', value: 'https://example.com' })
  })

  it('leaves a payload that names its own scheme alone', () => {
    expect(classifyQrPayload('https://example.com/path')).toEqual({ kind: 'url', value: 'https://example.com/path' })
    expect(classifyQrPayload('WIFI:S:home;T:WPA;P:secret;;').kind).toBe('wifi')
    expect(classifyQrPayload('tel:+123456').kind).toBe('tel')
  })

  it('finds an address written on its own', () => {
    expect(classifyQrPayload('billing@supplier.example')).toEqual({ kind: 'email', value: 'billing@supplier.example' })
  })

  it('leaves something that is not an address as text', () => {
    expect(classifyQrPayload('just some words').kind).toBe('text')
  })
})
