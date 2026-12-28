function covers(pattern, url) {
  if (pattern === '<all_urls>') return true
  const match = /^(\*|https?):\/\/([^/]+)\//.exec(pattern)
  if (!match || match[1] !== '*' && match[1]+':' !== url.protocol) return false
  const h = match[2]
  return h === '*' || h === url.hostname || h.startsWith('*.') &&
    (url.hostname === h.slice(2) || url.hostname.endsWith(h.slice(1)))
}

export function rank(items, self, sites) {
  const urls = sites.filter(Boolean).map(site => new URL(site))
  const scores = { declarativeNetRequest: 9, declarativeNetRequestWithHostAccess: 9,
    webRequestBlocking: 8, webRequest: 3, proxy: 5, scripting: 1 }
  return items.flatMap(e => {
    if (!e.enabled || !e.mayDisable || e.id === self || e.type !== 'extension' ||
        ['admin','development-policy'].includes(e.installType)) return []
    const rights = e.permissions || []
    const hosts = e.hostPermissions || []
    const access = hosts.some(h => urls.some(u => covers(h,u)))
    const score = Math.max(0, ...rights.map(p => scores[p] || 0))
    if (!score || !access && !rights.includes('proxy') &&
        !(rights.includes('declarativeNetRequest') && !hosts.length)) return []
    return [{id:e.id, name:e.name, score:score + Number(access)}]
  }).sort((a,b) => b.score - a.score).slice(0,4)
}
