/** Remove only the unwanted attribution pair; preserve other query bytes and hash. */
export function cleanAttributionPath(href: string): string | null {
  const url = new URL(href)
  const pairs = url.search.slice(1).split('&')
  const kept = pairs.filter(pair => {
    const parsed = new URLSearchParams(`&${pair}`)
    return parsed.get('utm_source') !== 'chatgpt.com'
  })
  if (pairs.length === kept.length) return null
  return `${url.pathname}${kept.length && kept.join('&') ? `?${kept.join('&')}` : ''}${url.hash}`
}
