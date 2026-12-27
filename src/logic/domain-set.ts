/**
 * Is this domain, or any parent of it, in the set?
 *
 * Walked from the domain rather than over the set. The lists these are asked
 * about are large – the built-in shortener list alone is ~2.5 thousand domains,
 * and a remote email list is allowed a hundred thousand – and asking every entry
 * whether the domain ends in it meant that many string comparisons for every
 * link on a page and every address checked. A hostname has a handful of labels,
 * so asking the set about each parent costs a handful of lookups however far the
 * list grows.
 */
export function matchesDomainSet(domain: string, set: Set<string>): boolean {
  // "bit.ly." is "bit.ly", and a link written that way passed for no short link
  let rest = domain.replace(/\.+$/, '')
  if (set.has(rest))
    return true

  let dot = rest.indexOf('.')
  while (dot !== -1) {
    rest = rest.slice(dot + 1)
    if (set.has(rest))
      return true
    dot = rest.indexOf('.')
  }
  return false
}

/**
 * A hostname as the browser spells it, `xn--e1afmkfd.xn--p1ai` for `пример.рф`.
 *
 * A link and the address bar give this form, an email address and a line typed
 * into a list keep the letters they were written in. Compared as they came, one
 * domain was two: visits recorded under the first were never found by the second.
 * The URL parser is what the browser itself converts with. A name it refuses is
 * handed back as it is, in lower case.
 */
export function asciiHost(hostname: string): string {
  const name = hostname.trim().toLowerCase()
  // Not a name alone: the parser would read the host out of `evil.test/пример`
  if (!/[^\0-\x7F]/.test(name) || /[\s/\\?#@:]/.test(name))
    return name
  try {
    return new URL(`http://${name}`).hostname
  }
  catch {
    return name
  }
}
