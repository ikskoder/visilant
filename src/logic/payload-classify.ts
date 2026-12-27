import { bareWord, collectMailtoRecipients, extractEmailFromText, parseMailtoUrl } from './email-safety'
import { withoutIgnorable } from './link-safety'

export type PayloadKind = 'url' | 'email' | 'tel' | 'wifi' | 'sms' | 'geo' | 'text'

const MAX_INPUT_LENGTH = 2000

// Not `URL.canParse`: Chrome has it from 120, and the manifest promises 119
function isUrl(text: string): boolean {
  try {
    return Boolean(new URL(text))
  }
  catch {
    return false
  }
}

/** A name with a dot and an ending in it, a port, then whatever follows the host. */
const BARE_ADDRESS_PATTERN = /^((?:\d{1,3}\.){3}\d{1,3}|[\p{L}\p{M}\p{N}_-]+(?:\.[\p{L}\p{M}\p{N}_-]+)*\.(?:xn--[a-z0-9-]{2,}|[\p{L}\p{M}]{2,}))\.?(:\d{1,5})?([/?#]\S*)?$/iu

interface CheckTarget { kind: 'email' | 'url' | 'domain', value: string }

/**
 * An address typed without its `https://`, whole.
 *
 * The path and the `www.` stay: `go.test/abc` cut down to its domain asked a
 * short-link service where its front page leads, and `www.github.io` is not
 * `github.io`. A name alone is a domain, anything after it makes a link.
 */
function readBareAddress(word: string): CheckTarget | null {
  const match = BARE_ADDRESS_PATTERN.exec(withoutIgnorable(word))
  if (!match)
    return null
  const [address, host, port, rest] = match
  if (!port && !rest)
    return { kind: 'domain', value: host.toLowerCase() }
  const url = `https://${address}`
  return isUrl(url) ? { kind: 'url', value: url } : null
}

/** The word as a link, with its scheme or without. */
function readLink(word: string): CheckTarget | null {
  if (/^https?:\/\//i.test(word))
    return isUrl(word) ? { kind: 'url', value: word } : null
  return readBareAddress(word)
}

/**
 * What one word is: a link, an email address, or nothing to check.
 *
 * The word decides as a browser would. An @ after the first slash, question mark
 * or hash is part of a link, however much it looks like an address: phishing
 * links often carry their victim's own, and `evil.test/login?email=anna@known.test`
 * was answered with the verdict on known.test.
 */
function readWord(word: string): CheckTarget | null {
  const link = readLink(word)
  if (link)
    return link

  if (/^mailto:/i.test(word)) {
    const first = collectMailtoRecipients(parseMailtoUrl(word))[0]
    return first ? { kind: 'email', value: first.address } : null
  }

  // Not a host this can read, `localhost/?email=...` or `ftp://user@host`, and
  // its @ is no more a mailbox for that
  if (/[/?#].*@/.test(word))
    return null
  const email = extractEmailFromText(word)
  if (!email)
    return null
  // The word goes on where the address was cut, `anna@known.test'x`, so it is
  // some other name than the one found. A possessive `'s` is only grammar.
  const at = word.indexOf(email)
  const tail = word.slice(at + email.length)
  return word[at - 1] === '@' || /^(?:@|(?:'(?!s$)|\.)[\p{L}\p{N}])/u.test(tail) ? null : { kind: 'email', value: email }
}

/**
 * Scheme-first classification of an exact payload (QR content, typed input).
 * For `email` the value is the first address (mailto params stay in the raw
 * payload for the caller to parse via parseMailtoUrl).
 */
export function classifyPayload(payload: string): { kind: PayloadKind, value: string } {
  const trimmed = payload.trim()

  // With no space in it: `https://c.com or a@b.com` parses, as a link to b.com
  if (/^https?:\/\/\S*$/i.test(trimmed)) {
    // Validate so garbage like "http://" falls through to text
    return { kind: isUrl(trimmed) ? 'url' : 'text', value: trimmed }
  }

  if (/^mailto:/i.test(trimmed)) {
    // The first one it writes to, which may stand in the query alone
    return { kind: 'email', value: collectMailtoRecipients(parseMailtoUrl(trimmed))[0]?.address ?? '' }
  }

  if (/^tel:/i.test(trimmed))
    return { kind: 'tel', value: trimmed.slice('tel:'.length) }

  if (/^wifi:/i.test(trimmed))
    return { kind: 'wifi', value: trimmed }

  if (/^(?:smsto|sms):/i.test(trimmed))
    return { kind: 'sms', value: trimmed }

  if (/^geo:/i.test(trimmed))
    return { kind: 'geo', value: trimmed }

  if (!/\s/.test(trimmed)) {
    const target = readWord(trimmed)
    if (target?.kind === 'email' && target.value === trimmed)
      return { kind: 'email', value: trimmed }
  }

  return { kind: 'text', value: trimmed }
}

/**
 * What a QR payload turns out to be, wherever it was decoded.
 *
 * One answer for both doors. The long-press menu decoded an image and stopped at
 * `classifyPayload`, while the check page ran the same payload through
 * `extractCheckTarget` as well - so a bare `example.com` in a QR code was raw
 * text through one door and a domain through the other, with two different
 * screens to show for it.
 *
 * A scheme wins where there is one, because that is what the payload says it is.
 * Everything else falls through to the fuzzy reading, which is what turns a bare
 * name into a domain.
 */
export function classifyQrPayload(payload: string): { kind: PayloadKind, value: string } {
  const classified = classifyPayload(payload)
  if (classified.kind !== 'text')
    return classified

  const target = extractCheckTarget(payload)
  if (!target)
    return classified

  return target.kind === 'domain'
    ? { kind: 'url', value: `https://${target.value}` }
    : { kind: target.kind, value: target.value }
}

/**
 * The first thing to check in free-form text (context-menu selection, popup
 * input): a link, an email address, or a name alone.
 *
 * Read word by word, the first one to be either. An address used to be looked
 * for in the whole text before any link, and was found inside the link.
 */
export function extractCheckTarget(text: string): CheckTarget | null {
  const trimmed = text.trim().slice(0, MAX_INPUT_LENGTH)
  if (!trimmed)
    return null

  // `support@known.test <ceo@evil.test>` is a name and the address it stands
  // for, with the space or without
  const bracketed = /^([^<>]*)<([^\s<>][^\s<>@]*@[^\s<>]+)>$/.exec(trimmed)
  if (bracketed && !bracketed[1].split(/\s+/).some(word => readLink(bareWord(word))?.kind === 'url'))
    return readWord(bracketed[2])

  const words = trimmed.split(/\s+/)
  if (words.length === 1)
    return readLink(trimmed) ?? readWord(bareWord(trimmed))

  for (const word of words) {
    const target = readWord(bareWord(word))
    // A name alone in a sentence is as likely a file, or two sentences with no
    // space between them
    if (target && target.kind !== 'domain')
      return target
  }
  return null
}
