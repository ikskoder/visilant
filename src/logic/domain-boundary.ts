import { getDomain, getPublicSuffix, parse } from 'tldts'
import { asciiHost } from './domain-set'

/**
 * Where one owner's site stops and the next one's begins.
 *
 * Everything in this extension that folds hostnames together – the domain
 * family in the popup, the familiar index the lookalike check compares against,
 * the aggregate a verdict is taken from – has to agree on that line, and it has
 * to be the line that matches who actually controls the name.
 *
 * The default public suffix list does not draw it there. It stops at `github.io`,
 * so `alice.github.io` and `evil.github.io` come back as one domain: their visits
 * are added together, and a lookalike check that finds the family already
 * familiar stops before it has compared anything. The same goes for `pages.dev`,
 * `blogspot.com`, `vercel.app`, `netlify.app`, `workers.dev` and every other
 * platform that hands out a subdomain per customer.
 *
 * The private section of the list is exactly the record of which suffixes those
 * are, so every boundary question in the extension goes through here with it
 * switched on. Two tenants of one platform are two sites, which is what they are.
 */
const BOUNDARY = { allowPrivateDomains: true } as const

const RESERVED_SUFFIXES = new Set(['test', 'example', 'invalid', 'localhost'])

/**
 * Whether the name ends in a suffix the public suffix list knows, which is what
 * a name has to do to be somebody's address on the internet at all.
 *
 * `config.yaml` and `index.html` read like domains to a pattern and are
 * file names, and a link whose text is a file name is not naming another site.
 */
export function hasKnownSuffix(hostname: string): boolean {
  // Set aside for testing and examples (RFC 2606, RFC 6761) and so on no list.
  // Nobody can register one, but text reading `bank.test` still names a site
  // to the person reading it, and every test page here is built from them.
  if (RESERVED_SUFFIXES.has(hostname.toLowerCase().replace(/\.$/, '').split('.').pop() ?? ''))
    return true
  const result = parse(hostname, BOUNDARY)
  return result.isIcann === true || result.isPrivate === true
}

/**
 * The site a hostname belongs to, or null when there is no site to speak of.
 *
 * Null covers an IP address, a dotless intranet name, and a platform suffix
 * typed on its own – `github.io` is not a tenant of anything.
 */
export function siteDomain(hostname: string): string | null {
  return getDomain(hostname, BOUNDARY)
}

/**
 * The platform a tenant sits on, when the boundary came from a private suffix.
 *
 * `alice.github.io` gives `github.io`, `example.com` gives null. Null is the
 * ordinary case: most names are registered directly under a public suffix and
 * have no landlord worth naming.
 */
export function hostingPlatform(hostname: string): string | null {
  const withPrivate = getPublicSuffix(hostname, BOUNDARY)
  if (!withPrivate)
    return null

  // A private suffix is one the public list does not know about. Comparing the
  // two answers is what tells them apart, without keeping a second list here.
  const publicOnly = getPublicSuffix(hostname)
  return withPrivate !== publicOnly ? withPrivate : null
}

/** Is this name handed out by a platform that hands out one per customer? */
export function isPlatformTenant(hostname: string): boolean {
  return hostingPlatform(hostname) !== null
}

/**
 * The site a hostname's records are gathered under, and the test for a record
 * that belongs to it.
 *
 * The one place the "or a subdomain of it" test is written, so a scan over
 * stored records cannot quietly use a different rule from the one that decided
 * what the site was. The name comes in the form the records are kept in.
 *
 * A name with no site, `github.io` on its own or an IP address, is a family of
 * one. Everything under a platform's suffix belongs to somebody else, and adding
 * it up showed the visits to every tenant as visits to the platform.
 */
export function siteFamily(hostname: string): { base: string, has: (key: string) => boolean } {
  const name = visitKey(hostname)
  const site = siteDomain(name)
  if (site === null)
    return { base: name, has: key => key === name }
  return { base: site, has: key => key === site || key.endsWith(`.${site}`) }
}

/**
 * The name a visit record is kept under.
 *
 * `www.example.com` and `example.com` are one owner's name for one site, and
 * nearly always the same pages. Kept apart, somebody who reads their bank at
 * `www.` every day got an unfamiliar-site warning the first time a link left the
 * prefix off, and a warning that is wrong that often teaches people to click
 * through it. So both are counted, judged and silenced as the bare name.
 *
 * Only the prefix goes, and only while what is left is still somebody's site:
 * `www.com` is a registered name of its own, and `www.co.uk` or `www.github.io`
 * would leave nothing but a suffix behind.
 *
 * Two more spellings of one name go as well: the dot at the very end, which
 * names the same host in DNS, and letters outside ASCII, which the browser
 * records in their `xn--` form. A loop rather than one cut, so the
 * answer is the same however many times it is asked – a key travels between
 * contexts and gets folded again on the way.
 *
 * Every write and every read of a record goes through this. It pulls in the
 * suffix list, so a content script never calls it and asks the background for
 * the key instead.
 */
export function visitKey(hostname: string): string {
  let key = asciiHost(hostname).replace(/\.+$/, '')
  while (key.startsWith('www.')) {
    const rest = key.slice(4)
    if (siteDomain(rest) === null)
      break
    key = rest
  }
  return key
}

/**
 * How many labels from the right belong to the owner, and how many of those
 * are the public suffix.
 *
 * What the address painter needs to draw the registrable domain's labels in
 * heavier frames. Counts rather than strings, because a count survives the
 * switch between the Unicode and the encoded (`xn--`) spelling of one name and
 * a string does not – and owner frames that silently failed to appear would
 * fail exactly on the international lookalikes they matter most for.
 *
 * Zero owner labels means there is no owner to speak of: an IP address, a
 * dotless intranet name, a suffix on its own.
 */
export interface AddressShape {
  ownerLabels: number
  suffixLabels: number
  /**
   * The platform the owner is a tenant of, `github.io` for `alice.github.io`.
   * Absent for a name registered on its own. Carried with the shape because it
   * is read off the same suffix list, which the content script does not have.
   */
  platform?: string
}

/** The dots the address painter splits on, which IDNA treats as label separators. */
const PAINTED_DOTS = /[.\u3002\uFF0E\uFF61]/

export function addressShape(hostname: string): AddressShape {
  const raw = hostname.trim().toLowerCase().replace(/[.\u3002\uFF0E\uFF61]$/, '')
  let host = raw
  // The suffix list is matched on the ASCII spelling, and the URL parser is
  // also what folds the three other IDNA dots into a plain one, so the counts
  // line up with the labels the painter splits on
  try {
    host = new URL(`http://${host}`).hostname
  }
  catch {
    // Not a name a browser would open, so there is nobody it belongs to
    return { ownerLabels: 0, suffixLabels: 0 }
  }
  host = host.replace(/\.$/, '')

  const site = siteDomain(host)
  if (!site)
    return { ownerLabels: 0, suffixLabels: 0 }
  // The parser also folds look-alike dots (U+2024, U+FE52…) into real ones.
  // The painter does not split on those, so counts taken here would land the
  // owner's frames on the wrong labels. No owner is the honest answer then.
  if (raw.split(PAINTED_DOTS).length !== host.split('.').length)
    return { ownerLabels: 0, suffixLabels: 0 }
  const suffix = getPublicSuffix(host, BOUNDARY)
  const platform = hostingPlatform(host)
  return {
    ownerLabels: site.split('.').length,
    suffixLabels: suffix ? suffix.split('.').length : 0,
    ...(platform ? { platform } : {}),
  }
}
