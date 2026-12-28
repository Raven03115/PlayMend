(() => {
  const stats = new WeakMap(), ids = new WeakMap()
  let serial = 0, timer, toast, glFailed = false
  // After an extension update this copy is orphaned and sendMessage throws.
  const send = data => {try {chrome.runtime.sendMessage(data).catch(() => {})} catch {}}
  const msg = key => chrome.i18n.getMessage(key)
  const videos = () => [...document.querySelectorAll('video')]
  function state(v) {
    if (!ids.has(v)) ids.set(v, ++serial)
    if (!stats.has(v)) stats.set(v,{stalls:0,first:0})
    return stats.get(v)
  }
  function cover(v,r) {
    const el = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
    if (!el || el === v || el.contains(v) || v.contains(el) || el.childElementCount ||
        el.textContent.trim() || !el.matches('div,span') ||
        el.closest('dialog,[role],a,button,[tabindex],[contenteditable]')) return
    const s = getComputedStyle(el)
    if (['absolute','fixed'].includes(s.position) &&
        (Number(s.opacity) < .05 || s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.backgroundImage === 'none') &&
        el.offsetWidth >= r.width*.7 && el.offsetHeight >= r.height*.7) return el
  }
  // Only use explicit, compatible quality variants declared by this video.
  function lower(v) {
    if(v.mediaKeys || v.srcObject || v.duration===Infinity || !/^https?:/.test(v.currentSrc)) return
    const sources=[...v.querySelectorAll('source[size],source[data-height]')]
    const height=s=>Number(s.getAttribute('size') || s.dataset.height)
    const current=sources.find(s=>s.src===v.currentSrc)
    if(!current) return
    return sources.filter(s=>height(s)>0 && height(s)<height(current) &&
      s.type===current.type && new URL(s.src).origin===new URL(current.src).origin &&
      (!s.media || matchMedia(s.media).matches)).sort((a,b)=>height(b)-height(a))[0]
  }
  function snapshot(v) {
    const s=state(v), r=v.getBoundingClientRect()
    const width=Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))
    const height=Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))
    let buffer=0
    for(let i=0;i<v.buffered.length;i++)
      if(v.buffered.start(i)<=v.currentTime && v.buffered.end(i)>=v.currentTime)
        buffer=v.buffered.end(i)-v.currentTime
    const src=v.currentSrc || v.src || v.querySelector('source')?.src || ''
    return {...s,id:ids.get(v),width:r.width,height:r.height,
      lower:!!lower(v),offline:!navigator.onLine,visible:v.checkVisibility({opacityProperty:true,visibilityProperty:true}) ? width*height : 0,
      src:src.split(/[?#]/)[0],blob:src.startsWith('blob:'),controls:v.controls,
      ad:/(?:^|[\/_.-])(?:ad[sv]?|preview|thumb)(?:[\/_.-]|$)/i.test(src.split('?')[0]),
      loadedData:v.readyState>=2, paused:v.paused, playing:!v.paused && v.readyState>=2 && v.currentTime>0, time:v.currentTime,
      error:v.error?.code,ready:v.readyState,buffer,glFailed,
      zero:v.readyState>=2 && !v.videoWidth && !v.videoHeight,
      muted:v.muted || !v.volume,autoplay:v.autoplay && v.paused && !s.first && v.readyState>=2,
      overlay:!!cover(v,r)}
  }
  function report() {
    clearTimeout(timer)
    const list=videos().map(snapshot)
    if(list.length || hadVideo) send({op:'report',list})
    hadVideo=!!list.length
    if(list.some(s=>s.wait || s.started && !s.loadedData && !s.first && !s.error && Date.now()-s.started<15000)) timer=setTimeout(report,1100)
  }
  let hadVideo=false,queued=false
  function schedule() {
    if(queued) return
    queued=true
    setTimeout(()=>{queued=false;report()},100)
  }
  for(const type of ['loadstart','playing','waiting','stalled','error','timeupdate','pause','ended',
    'volumechange','loadeddata','emptied','canplay','play']) {
    document.addEventListener(type,e=>{
      const v=e.target
      if(!(v instanceof HTMLVideoElement)) return
      if(type==='loadstart'||type==='emptied') stats.delete(v)
      const s=state(v), now=Date.now()
      if(type==='loadstart'||type==='play') s.started ||= now
      if(type==='play' && s.loaded && !s.first) s.started=now
      if(type==='loadeddata') s.loaded=now
      if(type==='playing') {
        s.first ||= Math.max(1,(s.loaded || now)-(s.started || now))
        s.wait=0
      }
      if((type==='waiting'||type==='stalled') && !v.paused && !v.seeking && v.readyState<3) {
        if(s.first && !s.wait) s.stalls++
        s.wait ||= now
      }
      if(type==='pause'||type==='ended'||type==='error') s.wait=0
      if(type==='timeupdate') {
        if(s.last===v.currentTime || v.paused) return
        s.last=v.currentTime
        s.wait=0
        if(now-s.updated<2000) return
        s.updated=now
      }
      schedule()
    },true)
  }
  document.addEventListener('webglcontextcreationerror',()=>{glFailed=true},true)
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('resize',schedule)
  addEventListener('pageshow',schedule)
  addEventListener('pagehide',()=>send({op:'report',list:[]}))
  function notice(m) {
    toast?.remove()
    const box=toast=document.createElement('div')
    box.style.cssText='all:initial;position:fixed;right:18px;top:18px;z-index:2147483647'
    const root=box.attachShadow({mode:'closed'})
    const panel=document.createElement('div')
    panel.style.cssText='background:#102b37;color:white;padding:18px;border-radius:14px;max-width:310px;font:15px/1.6 system-ui;box-shadow:0 5px 25px #0004'
    panel.dir=m.dir || 'auto'
    panel.textContent=m.text
    if(m.restore) {
      const button=document.createElement('button')
      button.textContent=m.restoreLabel || msg('restore')
      button.style.cssText='display:block;margin-top:12px;padding:8px 16px;background:#99f0cf;border:0;border-radius:8px;cursor:pointer'
      button.onclick=e=>{if(e.isTrusted) send({op:'restore'})}
      panel.append(button)
    }
    root.append(panel)
    document.documentElement.append(box)
    setTimeout(()=>box.remove(),m.restore?20000:6000)
  }
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const working=new WeakSet()
  async function recover(v,code) {
    if(working.has(v) || v.mediaKeys || v.srcObject || v.ended) return false
    const source=v.currentSrc, pos=v.currentTime, muted=v.muted, attr=v.getAttribute('src')
    const variant=code==='quality' && lower(v)
    if(code==='quality' && !variant) return false
    working.add(v)
    let changed=false, success=false
    const attempt=async(ms)=>{
      const start=performance.now()
      let sample
      v.play().catch(()=>{})
      while(performance.now()-start<ms) {
        await delay(200)
        if(!v.isConnected || v.error || v.paused || v.mediaKeys) return false
        if(v.seeking || v.readyState<2 || v.currentTime+.25<pos) continue
        sample ??= v.currentTime
        if(v.currentTime-sample>.35) return true
      }
      return false
    }
    try {
      if(!variant) {
        if(await attempt(1800)) return success=true
        if(!v.isConnected || v.currentSrc!==source || v.mediaKeys || v.ended) return false
        if(v.paused && !v.error && !muted) {
          v.muted=true
          if(await attempt(1800)) return success=true
        }
      }
      if(!/^https?:/.test(source) || v.duration===Infinity || !v.isConnected ||
          v.currentSrc!==source || v.mediaKeys || v.srcObject) return false
      if(variant) {changed=true;v.src=variant.src}
      else v.load()
      if(pos>0) v.currentTime=pos
      success=await attempt(5500)
      return success
    } finally {
      if(!success && v.isConnected) {
        if(changed && v.src===variant.src) {
          if(attr===null) v.removeAttribute('src')
          else v.setAttribute('src',attr)
          v.load()
          if(pos>0) v.currentTime=pos
          v.play().catch(()=>{})
        }
        v.muted=muted
      }
      working.delete(v)
      report()
    }
  }
  chrome.runtime.onMessage.addListener((m,_,reply)=>{
    if(m.op==='scan') report()
    if(m.op==='ping') reply(true)
    if(m.op==='notice') notice(m)
    if(m.op!=='fix') return
    const v=videos().find(v=>ids.get(v)===m.id)
    if(!v) {reply(false);return}
    if(['quality','retry','buffer'].includes(m.code)) {
      recover(v,m.code).then(reply,()=>reply(false))
      return true
    }
    if(m.code==='overlay') {
      const el=cover(v,v.getBoundingClientRect())
      if(!el) {reply(false);return}
      el.style.setProperty('pointer-events','none','important')
      v.controls=true
      reply(!cover(v,v.getBoundingClientRect()))
    } else if(m.code==='muted') {
      const playing=!v.paused && !v.ended
      const before=v.currentTime
      v.muted=false
      if(!v.volume) v.volume=.7
      // Chromium can pause autoplay asynchronously after sound is enabled.
      setTimeout(()=>{
        const audible=!v.muted && v.volume>0
        const advanced=!v.paused && v.currentTime>before
        reply(audible && (!playing || advanced))
        schedule()
      },600)
      return true
    } else {
      if(m.code!=='start') {reply(false);return}
      if(m.position>0 && Number.isFinite(v.duration) && m.position<v.duration) v.currentTime=m.position
      v.muted=true
      v.play().then(()=>reply(true),()=>reply(false))
      return true
    }
    schedule()
  })
})()
