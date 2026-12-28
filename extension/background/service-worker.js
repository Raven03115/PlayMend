import { translation } from '../language.js'
import { primary, diagnose, evidence } from './diagnosis.js'
import { rank } from './suspect-ranker.js'

const pages=new Map(), starts=new Map(), local=chrome.storage.local
local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'}).catch(()=>{})
async function language() {
  try {return await translation((await local.get('language')).language)}
  catch {return {t:(key,name)=>chrome.i18n.getMessage(key,name),dir:chrome.i18n.getMessage('@@bidi_dir')}}
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const pending=async()=> (await local.get('pending')).pending
const message=(tab,m,options)=>chrome.tabs.sendMessage(tab,m,options).catch(()=>false)
const restricted=/^https:\/\/(microsoftedge\.microsoft\.com\/addons|chromewebstore\.google\.com|chrome\.google\.com\/webstore)/
const origin=url=>{try{return new URL(url).origin}catch{return ''}}
// Keep failure evidence in browser memory if the MV3 worker goes idle.
const keyFor=tab=>'events-'+tab
function forget(tab) {
  pages.delete(tab)
  chrome.storage.session.remove(keyFor(tab)).catch(()=>{})
}
async function recoverEvents(tab) {
  const p=page(tab)
  if(p.loaded) return
  const key=keyFor(tab)
  const saved=(await chrome.storage.session.get(key))[key] || []
  if(!p.loaded) {
    p.events=[...saved,...p.events].slice(-120)
    p.loaded=true
  }
}
function page(tab) {
  if(!pages.has(tab)) pages.set(tab,{frames:new Map(),events:[]})
  return pages.get(tab)
}
function inspect(tab) {
  const p=page(tab), v=primary([...p.frames.values()].flat())
  return {v,code:diagnose(v,p.events)}
}
// Tabs opened before installation or an update have no working monitor until
// they are refreshed. Do not report that as a missing video.
async function access(tab) {
  if(await message(tab,{op:'ping'},{frameId:0})===true) return ''
  const info=await chrome.tabs.get(tab).catch(()=>null)
  // Without the tabs permission, url is only exposed for http(s) pages.
  if(!/^https?:/.test(info?.url || '') || restricted.test(info.url)) return 'unavailable'
  return info.status==='complete'?'reload':''
}
function badge(tab) {
  const {v,code}=inspect(tab)
  const alert=v && (v.error || ['blocked','slow','network','buffer','decode','retry','denied','missing','server'].includes(code))
  const p=page(tab)
  if(p.alert===!!alert) return
  p.alert=!!alert
  chrome.action.setBadgeText({tabId:tab,text:alert?'!':''}).catch(()=>{})
}
chrome.action.setBadgeBackgroundColor({color:'#c83147'})
const filter={urls:['http://*/*','https://*/*'],types:['media','xmlhttprequest','script','sub_frame','other']}
chrome.webRequest.onBeforeRequest.addListener(d=>{
  if(d.tabId>=0) starts.set(d.requestId,{start:d.timeStamp})
},filter)
chrome.webRequest.onResponseStarted.addListener(d=>{
  const entry=starts.get(d.requestId)
  if(entry) entry.ttfb=d.timeStamp-entry.start
},filter)
function finish(d) {
  const entry=starts.get(d.requestId)
  const duration=entry?d.timeStamp-entry.start:0
  starts.delete(d.requestId)
  if(d.tabId<0) return
  const u=new URL(d.url), path=u.pathname
  const stream=/\.(m3u8|mpd|ts|m4s)$/i.test(path)
  const media=stream || d.type==='media' || /\.mp4$/i.test(path) ||
    d.responseHeaders?.some(h=>h.name.toLowerCase()==='content-type' && /^video\//i.test(h.value))
  if(!media && !d.error && d.statusCode<400) return
  const list=page(d.tabId).events
  list.push({url:u.origin+path,host:u.host,stream,media,duration,ttfb:entry?.ttfb,end:d.timeStamp,
    frame:d.type==='sub_frame'?d.parentFrameId:d.frameId,status:d.statusCode,error:d.error,
    ad:/[\/_.-](ad[sv]?|preview|thumb|analytics|tracking)[\/_.-]/i.test(u.host+path),
    player:['script','sub_frame'].includes(d.type) && /player|videojs|hls\.|shaka/i.test(path)})
  if(list.length>120) list.shift()
  if(d.error || d.statusCode>=400 || duration>5000) {
    const p=page(d.tabId)
    recoverEvents(d.tabId).then(()=>{
      if(pages.get(d.tabId)!==p) return
      badge(d.tabId)
      return chrome.storage.session.set({[keyFor(d.tabId)]:p.events})
    }).catch(()=>{})
  }
}
chrome.webRequest.onCompleted.addListener(finish,filter,['responseHeaders'])
chrome.webRequest.onErrorOccurred.addListener(finish,filter)

async function notify(tab,key,name,restore=false) {
  const {t,dir}=await language()
  const text=t(key,name)
  await message(tab,{op:'notice',text,restore,dir,restoreLabel:t('restore')},{frameId:0})
  await chrome.notifications.create('doctor',{type:'basic',iconUrl:'icons/icon128.png',
    title:t('title'),message:text,priority:key==='failed'?2:0}).catch(()=>{})
}

// Serialize only state transitions. Waiting for a player must never block restoration.
let queue=Promise.resolve(), job=null
function lock(fn) {
  const result=queue.then(fn)
  queue=result.catch(()=>{})
  return result
}
async function restore(p) {
  if(!p) return true
  try {
    if(!(await chrome.management.get(p.id)).enabled) await chrome.management.setEnabled(p.id,true)
    if(!(await chrome.management.get(p.id)).enabled) throw Error()
    await local.remove('pending')
    await chrome.alarms.clear('recover')
    await notify(p.tab,'restored',p.name)
    return true
  } catch {
    await local.set({pending:{...p,confirmed:false,failed:true}}).catch(()=>{})
    await notify(p.tab,'failed',p.name,true)
    return false
  }
}
function stop(tab,site) {
  if(job && (tab==null || tab===job.tab && job.site!==site)) job.cancel=true
  return lock(async()=>{
    const p=await pending()
    if(p && (tab==null || p.tab===tab && site!==p.site)) return restore(p)
    return true
  })
}
chrome.tabs.onRemoved.addListener(tab=>{forget(tab);stop(tab)})
chrome.tabs.onUpdated.addListener((tab,change,info)=>{
  if(change.status==='loading') {
    forget(tab)
    chrome.action.setBadgeText({tabId:tab,text:''}).catch(()=>{})
  }
  if(change.url || change.status==='loading') stop(tab,origin(change.url || info.url))
})
chrome.permissions.onRemoved.addListener(change=>{
  if(change.permissions?.includes('management')) stop()
})
chrome.runtime.onStartup.addListener(()=>stop())
chrome.runtime.onInstalled.addListener(()=>stop())
chrome.alarms.onAlarm.addListener(async a=>{
  if(a.name!=='recover') return
  const p=await pending()
  if(!p) return
  if(p.failed && !await chrome.permissions.contains({permissions:['management']})) return
  const tab=await chrome.tabs.get(p.tab).catch(()=>null)
  if(!tab || origin(tab.url)!==p.site || !p.confirmed && !job) stop(p.tab)
})

async function retest(run) {
  const tab=run.tab
  pages.delete(tab)
  await chrome.tabs.reload(tab)
  let tried=false, sample
  for(let i=0;i<48 && !run.cancel;i++) {
    await sleep(250)
    const {v,code}=inspect(tab)
    if(!v) continue
    if(['denied','missing','server','network','decode'].includes(code)) return 'other'
    if(code==='blocked' && (v.error || i>8)) return 'blocked'
    if(!tried && run.position>0 && v.ready>=2 && v.src===run.source && !v.blob) {
      tried=true
      await message(tab,{op:'fix',code:'start',position:run.position,id:v.id},{documentId:v.doc})
      continue
    }
    if(v.playing) {
      if(sample && v.time>sample.time && v.frame===sample.frame && v.src===sample.src) return 'playing'
      sample=v
    } else if(!tried && v.ready>=2 && !v.error) {
      tried=true
      void message(tab,{op:'fix',code:'start',id:v.id},{documentId:v.doc})
    }
  }
  return 'timeout'
}
async function testCandidates(run,candidates,cross) {
  const {tab,site}=run
  if(cross) {
    if(!await lock(()=>restore(cross)) || run.cancel) return
    if(await retest(run)!=='blocked') return notify(tab,'uncertain')
  }
  for(const item of candidates) {
    if(run.cancel) return
    const p={id:item.id,name:item.name,tab,site}
    await notify(tab,'testing',p.name)
    await sleep(700)
    if(run.cancel || inspect(tab).code!=='blocked') return
    const disabled=await lock(async()=>{
      const ext=await chrome.management.get(p.id)
      if(run.cancel || await pending() || !ext.enabled || !ext.mayDisable ||
          origin((await chrome.tabs.get(tab)).url)!==site) return false
      await chrome.alarms.create('recover',{periodInMinutes:1})
      await local.set({pending:p})
      await chrome.management.setEnabled(p.id,false)
      return !(await chrome.management.get(p.id)).enabled
    })
    if(!disabled || run.cancel) {await lock(async()=>restore(await pending()));return}
    const result=await retest(run)
    if(run.cancel) return
    if(result==='playing') {
      await lock(async()=>{
        if(run.cancel || (await pending())?.id!==p.id) return
        await local.set({pending:{...p,confirmed:true}})
        await notify(tab,'success',p.name,true)
      })
      return
    }
    if(!await lock(()=>restore(p)) || result==='other') return
    if(result==='timeout' && inspect(tab).code!=='blocked') return notify(tab,'uncertain')
  }
  if(!run.cancel) await notify(tab,'none')
}
async function shortlist(tab,v,site) {
  const entries=rank(await chrome.management.getAll(),chrome.runtime.id,[site,v.site,
    /^https?:/.test(v.src)?origin(v.src):null])
  return {tab,site,doc:v.doc,video:v.id,entries:entries.map(({id,name})=>({id,name}))}
}
async function begin(tab,cross,approved) {
  const {v,code}=inspect(tab)
  const site=origin((await chrome.tabs.get(tab)).url)
  const p=await pending()
  if(job || !site || (cross ? !p?.confirmed || p.tab!==tab || p.site!==site : p || code!=='blocked')) return false
  const run=job={tab,site,position:v?.time,source:v?.src}
  try {
    const current=cross?null:await shortlist(tab,v,site)
    if(!cross && (!current.entries.length || JSON.stringify(current)!==JSON.stringify(approved))) return false
    const candidates=cross?[p]:current.entries
    await testCandidates(run,candidates,cross?p:null)
    return true
  } catch {
    await lock(async()=>restore(await pending()))
    if(!await pending()) await notify(tab,'problem')
    return false
  } finally {job=null}
}
async function handle(m,sender) {
  if(sender.tab && m.op==='report') {
    const tab=sender.tab.id
    page(tab).frames.set(sender.frameId,m.list.map(v=>({...v,frame:sender.frameId,
      doc:sender.documentId,site:sender.origin==='null'?null:sender.origin})))
    badge(tab)
    return
  }
  if(m.op==='restore' && sender.tab && !sender.url.startsWith(chrome.runtime.getURL('popup/')))
    return stop(sender.tab.id)
  if(sender.url!==chrome.runtime.getURL('popup/popup.html')) return false
  const tab=m.tab
  if(m.op==='restore') return stop()
  if(m.op==='candidates') {
    const {v,code}=inspect(tab)
    if(code!=='blocked' || job || await pending()) return false
    return shortlist(tab,v,origin((await chrome.tabs.get(tab)).url))
  }
  if(m.op==='test'||m.op==='cross') return begin(tab,m.op==='cross',m.approved)
  if(m.op==='scan') {
    await recoverEvents(tab)
    const p=page(tab)
    await message(tab,{op:'scan'})
    p.access=await access(tab)
    await sleep(150)
  }
  const {v,code}=inspect(tab)
  if(m.op==='fix') {
    const p=page(tab)
    if(!v || p.fixing || !['overlay','muted','retry','buffer'].includes(code)) return false
    const method=code==='buffer' && v.lower?'quality':code
    p.fixing=true
    const ok=await message(tab,{op:'fix',code:method,id:v.id},{documentId:v.doc})
    p.fixing=false
    if(pages.get(tab)!==p) return false
    await message(tab,{op:'scan'},{documentId:v.doc})
    await sleep(150)
    const after=inspect(tab).v
    if(!after || after.doc!==v.doc || after.id!==v.id) return false
    if(ok) p.result={doc:v.doc,id:v.id,src:after.src,before:v.buffer,after:after.buffer,
      advanced:Math.max(0,after.time-v.time),at:Date.now()}
    else p.result=null
    const success=['buffer','retry'].includes(code)?'resumed':'fixed'
    const failure=code==='muted'?'soundHelp':'problem'
    const {t,dir}=await language()
    await message(tab,{op:'notice',dir,text:t(ok?success:failure)},{frameId:0})
    return ok
  }
  const p=await pending()
  const {events,result,fixing,access:state}=page(tab)
  const comparison=result && result.doc===v?.doc && result.id===v.id && result.src===v.src &&
    Date.now()-result.at<15000 ? result : null
  return {code:v?code:state || code,hint:evidence(v,events,code),fixing,quality:code==='buffer' && v?.lower,
    comparison:comparison && [comparison.before,comparison.after,comparison.advanced].map(n=>n.toFixed(1)),
    stats:v && {first:v.first,stalls:v.stalls,buffer:Math.round(v.buffer*10)/10,ready:v.ready},
    busy:!!job, name:p?.name,failed:p?.failed,canCross:p?.confirmed && p.tab===tab,
    confirmed:p?.confirmed && p.tab===tab && v?.playing && !v.error}
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  handle(m,s).then(reply,()=>reply(false))
  return true
})
