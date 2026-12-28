export function primary(videos) {
  let best, score = 0
  for (const v of videos) {
    if (v.width <= 300 && v.height <= 250 || v.visible <= 0 || v.ad) continue
    const weight = v.visible * (1 + Number(!!v.controls) * .4 +
      Number(!!v.playing) * .5 + Number(!!v.started) * .3)
    if (weight > score) { best = v; score = weight }
  }
  return best
}

// A blob URL cannot be joined to a request by URL. For a player with no
// data, use the unique manifest initiated near loadstart, not the last
// segment fetched by another player. Never infer a blocker from timing alone.
function streamEvidence(v, streams) {
  if (!streams.length) return
  if (!v.first && !v.loadedData && v.started && !v.buffer && !v.ready) {
    const manifests = streams.filter(e => /\.(m3u8|mpd)$/i.test(e.url))
    const initial = manifests.filter(e =>
      Math.abs(e.end - (e.duration || 0) - v.started) <= 1500)
    if (new Set(initial.map(e => e.url)).size === 1) {
      const match = manifests.filter(e => e.url === initial[0].url).at(-1)
      if (match.status >= 400) return match
    }
  }
  if (new Set(streams.map(e => e.host)).size === 1) return streams.at(-1)
}

export function diagnose(v, events = [], now = Date.now()) {
  if (!v) return 'absent'
  const lag = v.wait ? now - v.wait : 0
  const loading = !v.first && !v.loadedData && !v.error && v.started && now - v.started > 5000
  const stuck = lag > 5000 || loading
  const recent = events.filter(e => e.frame === v.frame && !e.ad &&
    e.end >= (v.started || now - 30000) - 1500)
  const direct = recent.filter(e => v.src && e.url === v.src)
  // MSE blob URLs don't expose the manifest. Only infer a stream when unambiguous.
  const streams = recent.filter(e => e.stream)
  const infer = (!v.src || v.blob) && (stuck || v.error || !v.src)
  const last = direct.at(-1) ?? (infer ? streamEvidence(v, streams) : undefined)
  if (v.playing && !v.error && !stuck) {
    if (v.zero) return 'decode'
    if (v.overlay) return 'overlay'
    if (v.first > 5000) return 'slow'
    return v.muted ? 'muted' : 'ok'
  }
  if (last?.status === 403) return 'denied'
  if ([404,410].includes(last?.status)) return 'missing'
  if (last?.status >= 500) return 'server'
  if (v.error === 3 || v.zero || v.glFailed && v.error) return 'decode'
  if (/TIMED_OUT|CONNECTION_RESET|DISCONNECTED|NAME_NOT_RESOLVED/.test(last?.error)) return 'network'
  const blocked = e => e?.error === 'net::ERR_BLOCKED_BY_CLIENT'
  if (blocked(last) || ((!v.src || v.error || stuck) &&
      (recent.some(e => e.player && blocked(e)) ||
       (!v.src && !recent.some(e => e.media) && recent.filter(blocked).length >= 2)))) return 'blocked'
  if (v.overlay) return 'overlay'
  if (v.first && lag && v.buffer < .5 && (lag > 5000 || v.stalls >= 2)) return 'buffer'
  if (loading || v.first > 5000 || last?.duration > 5000 && lag) return 'slow'
  if (v.error || stuck || v.autoplay) return 'retry'
  if (v.muted) return 'muted'
  return v.playing || v.first ? 'ok' : 'idle'
}

// Compare only recent observations. One slow transfer cannot locate a bottleneck.
export function evidence(v,events,code,now=Date.now()) {
  if(!v) return ''
  const recent=events.filter(e=>!e.ad && e.frame===v.frame && e.end>=Math.max(now-30000,(v.started||0)-1500))
  const exact=recent.filter(e=>e.url===v.src)
  if(['denied','missing','server'].includes(code)) return exact.length?'direct':'inferred'
  if(!['network','slow','buffer'].includes(code)) return ''
  if(v.offline) return 'offline'
  const media=recent.filter(e=>e.media && (e.url===v.src || v.blob && e.stream))
  const bad=media.filter(e=>e.error || e.duration>2500)
  if(new Set(bad.map(e=>e.host)).size>=2) return 'multiple'
  if(bad.length>=2 && bad.every(e=>e.host===bad[0].host) &&
    recent.some(e=>e.host!==bad[0].host && e.status===200 && e.duration<500)) return 'endpoint'
  if(bad.some(e=>e.ttfb>2500)) return 'response'
  if(bad.length && media.some(e=>e.duration<500 && e.status===200)) return 'variable'
  return 'unknown'
}
