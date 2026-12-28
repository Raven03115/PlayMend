import {languages,resolveLanguage} from '../extension/language.js'
import {spawn} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import assert from 'node:assert/strict'
import {sleep,fetchJson,CDPClient} from './cdp.mjs'

const root=path.resolve(import.meta.dirname,'..')
const dir=fs.mkdtempSync(path.join(root,'.edge-test-'))
const innocent=path.join(dir,'innocent')
fs.mkdirSync(innocent)
const target=path.join(dir,'blocker'), ext=path.join(dir,'doctor')
const put=(file,data)=>fs.writeFileSync(file,JSON.stringify(data))
fs.mkdirSync(target)
fs.cpSync(path.join(root,'extension'),ext,{recursive:true})
const file=path.join(ext,'manifest.json')
const manifest=JSON.parse(fs.readFileSync(file))
assert.deepEqual(manifest.optional_permissions,['management'])
const adguard=process.argv.includes('--adguard')
const crash=process.argv.includes('--crash')
const recovery=crash || process.argv.includes('--recovery')
const perf=process.argv.includes('--perf')
const live=process.argv.includes('--live')
const stale=process.argv.includes('--stale')
const optional=live || stale || process.argv.includes('--optional')
if(!optional) {
  manifest.permissions.push('management')
  delete manifest.optional_permissions
  put(file,manifest)
}
put(path.join(innocent,'manifest.json'),{manifest_version:3,name:'Doctor test innocent',version:'1',
  permissions:['declarativeNetRequest'],host_permissions:['http://127.0.0.1/*']})
put(path.join(target,'manifest.json'),{manifest_version:3,name:'Doctor test blocker',version:'1',
  permissions:['declarativeNetRequest'],
  declarative_net_request:{rule_resources:[{id:'local',enabled:true,path:'rules.json'}]}})
put(path.join(target,'rules.json'),[{id:1,priority:1,action:{type:'block'},
  condition:{urlFilter:'/blocked.webm',resourceTypes:['media']}}])
let clip,lowClip
const server=http.createServer((req,res)=>{
  const name=req.url.slice(1)
  res.setHeader('Cache-Control','no-store')
  if(name.endsWith('.webm')) {
    if(/^\d/.test(name)) {res.writeHead(parseInt(name));res.end();return}
    const write=()=>{res.writeHead(200,{'Content-Type':'video/webm'});res.end(name==='low.webm'?lowClip:clip)}
    if(name==='slow.webm') setTimeout(write,5600)
    else write()
    return
  }
  res.setHeader('Content-Type','text/html')
  // Supply one real MSE segment, leaving the next one unavailable.
  if(name==='stall') return res.end(`<video width="640" height="360" muted controls></video>
    <script>
      const v=document.querySelector('video'), ms=new MediaSource()
      v.src=URL.createObjectURL(ms)
      ms.onsourceopen=async()=>{
        const buf=ms.addSourceBuffer('video/webm; codecs="vp8"')
        buf.appendBuffer(await (await fetch('/normal.webm')).arrayBuffer())
        await v.play()
      }
    </script>`)
  if(name==='quality') return res.end('<video width="640" height="360" muted autoplay controls><source size="180" src="/high.webm"><source size="90" src="/low.webm"></video>')
  if(name==='frame') return res.end('<iframe width="720" height="420" src="/403"></iframe>')
  if(name==='seed'||name==='favicon.ico') return res.end('<canvas width=320 height=180></canvas>')
  res.end('<style>body{margin:0}div{position:absolute;top:0;left:0;width:640px;height:360px;opacity:0}</style>'+
    '<video width=640 height=360 autoplay muted loop controls src="/'+name+'.webm"></video>'+
    (name==='overlay'?'<div></div>':'')+
    '<video width=300 height=250 src="/404.webm"></video><video width=0 height=0 src="/403.webm"></video>')
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port+'/'
const profile=path.join(dir,'profile')
const launch=()=>spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',[
  '--user-data-dir='+profile,'--remote-debugging-port=0','--load-extension='+[ext,target,innocent,...(adguard?[path.join(root,'.edge-test-adguard/unpacked')]:[])].join(','),
  '--disable-sync','--mute-audio',
  '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding',
  '--disable-background-timer-throttling','--no-first-run','--no-default-browser-check','--window-size=1100,800',base+'seed'
],{stdio:'ignore'})
let edge=launch()
async function until(fn,label,ms=10000) {
  const start=Date.now()
  while(Date.now()-start<ms) {
    const result=await fn()
    if(result) return result
    await sleep(150)
  }
  throw Error('Timeout: '+label)
}
let browser
const errors=[],thirdParty=[]
let guardOrigin
async function connect(t) {
  const c=new CDPClient(t.webSocketDebuggerUrl)
  const origins=new Map()
  c.ws.addEventListener('message',e=>{
    const m=JSON.parse(e.data)
    if(m.method==='Runtime.executionContextCreated') {
      const ctx=m.params.context
      origins.set(ctx.id,ctx.origin)
    }
    if(m.method==='Runtime.exceptionThrown') {
      const d=m.params.exceptionDetails
      const origin=origins.get(d.executionContextId)
      const list=guardOrigin && origin===guardOrigin?thirdParty:errors
      list.push([t.type,origin,d.exception?.description?.split('\n')[0]])
    }
  })
  await c.send('Runtime.enable')
  return c
}
try {
  const portFile=path.join(profile,'DevToolsActivePort')
  await until(()=>fs.existsSync(portFile),'Edge')
  const api='http://127.0.0.1:'+parseInt(fs.readFileSync(portFile,'utf8'))+'/json/'
  const version=await fetchJson(api+'version')
  console.log(version.Browser,optional?'optional':'pre-granted test copy')
  browser=new CDPClient(version.webSocketDebuggerUrl)
  const find=s=>until(async()=> (await fetchJson(api+'list')).find(x=>x.url.endsWith(s)),s)
  const sw=await connect(await find('/background/service-worker.js'))
  const page=await connect(await find(base+'seed'))
  const id=await sw.evalJS("chrome.tabs.query({}).then(a=>a.find(t=>t.url==='"+base+"seed').id)")
  const url=await sw.evalJS("chrome.runtime.getURL('popup/popup.html')")
  await sw.evalJS("chrome.tabs.create({active:false,url:'"+url+"'}).then(t=>t.id)")
  const ui=await connect(await find(url))
  const call=(op,approved)=>ui.evalJS('chrome.runtime.sendMessage('+JSON.stringify({op,tab:id,approved})+')')
  const enabled=()=>sw.evalJS("chrome.management.getAll().then(a=>a.find(e=>e.name==='Doctor test blocker').enabled)")
  if(process.argv.includes('--lost-permission')) {
    assert.ok(optional)
    await sw.evalJS("chrome.storage.local.set({pending:{tab:999999,id:'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',name:'Recovery fixture'}})")
    assert.equal(await call('restore'),false)
    assert.equal((await call('scan')).failed,true)
    assert.ok(await sw.evalJS("chrome.storage.local.get('pending').then(x=>!!x.pending)"))
    console.log('PASS missing management preserves record and warns')
  } else if(stale) {
    // Reloading the extension leaves this tab without a working monitor, as
    // when PlayMend is installed or updated while a video page is already open.
    await page.send('Page.navigate',{url:'https://www.w3.org/2010/05/video/mediaevents.html'})
    await until(()=>page.evalJS("!!document.querySelector('video')").catch(()=>false),'video page',20000)
    const play="var v=document.querySelector('video');v.scrollIntoView({block:'center'});v.muted=true;v.play().catch(()=>{})"
    await page.evalJS(play)
    await until(()=>page.evalJS('v.currentTime>.5'),'playback',15000)
    assert.equal((await call('scan')).code,'muted')
    const old=(await fetchJson(api+'list')).find(x=>x.url.endsWith('/background/service-worker.js')).id
    await sw.evalJS('setTimeout(()=>chrome.runtime.reload(),50)')
    const fresh=await connect(await until(async()=>(await fetchJson(api+'list'))
      .find(x=>x.url.endsWith('/background/service-worker.js') && x.id!==old),'reloaded worker',15000))
    await sleep(800)
    await until(()=>fresh.evalJS("typeof chrome.tabs?.query==='function'"),'reloaded API')
    await fresh.evalJS("chrome.tabs.create({active:false,url:'"+url+"'}).then(t=>t.id)")
    const popup=await connect(await find(url))
    const ask=(op,tab=id)=>popup.evalJS('chrome.runtime.sendMessage('+JSON.stringify({op,tab})+')')
    assert.ok(await page.evalJS('v.currentTime>.5'),'the page itself was not refreshed')
    assert.equal((await ask('scan')).code,'reload')
    const dict=JSON.parse(fs.readFileSync(path.join(ext,'_locales',resolveLanguage(await popup.evalJS('chrome.i18n.getUILanguage()')),'messages.json'),'utf8'))
    await until(()=>popup.evalJS("document.querySelector('#reason').textContent==="+JSON.stringify(dict.reload.message)+
      " && !document.querySelector('#fix').hidden && document.querySelector('#fix').textContent==="+JSON.stringify(dict.reloadTab.message)),'refresh advice')
    console.log('PASS tab opened earlier asks for a refresh')
    const settings=await fresh.evalJS("chrome.tabs.create({active:false,url:'edge://version/'}).then(t=>t.id)")
    await sleep(1000)
    assert.equal((await ask('scan',settings)).code,'unavailable')
    console.log('PASS browser page is reported as unavailable')
    await page.evalJS('window.beforeRefresh=true')
    await popup.evalJS("document.querySelector('#fix').click()")
    await until(()=>page.evalJS("!window.beforeRefresh && document.readyState==='complete' && !!document.querySelector('video')").catch(()=>false),'refreshed page',20000)
    await page.evalJS(play)
    await until(()=>page.evalJS('v.currentTime>.5'),'playback after refresh',15000)
    assert.equal((await ask('scan')).code,'muted')
    await until(()=>popup.evalJS("document.querySelector('#reason').textContent==="+JSON.stringify(dict.muted.message)),'popup recovery')
    console.log('PASS one click refresh restores detection')
    await page.send('Page.navigate',{url:base+'seed'})
    await sleep(800)
    assert.equal((await ask('scan')).code,'absent')
    console.log('PASS page without video still reports none')
  } else if(adguard) {
    const real=await sw.evalJS("chrome.management.getAll().then(a=>a.find(e=>/adguard/i.test(e.name)))")
    assert.ok(real?.enabled && real.mayDisable)
    guardOrigin='chrome-extension://'+real.id
    console.log('Loaded',real.name,real.version,guardOrigin)
    await sleep(3000)
    console.log('Activating test page')
    await sw.evalJS('chrome.tabs.update('+id+',{active:true})')
    await page.send('Page.navigate',{url:'https://www.w3.org/2010/05/video/mediaevents.html'})
    console.log('Opened media page')
    await until(()=>page.evalJS("!!document.querySelector('video')").catch(()=>false),'real player',18000)
    await page.evalJS("var v=document.querySelector('video');v.scrollIntoView({block:'center'});v.muted=true;v.play().catch(()=>{})")
    await until(()=>page.evalJS('v.currentTime>.5'),'playback',15000)
    assert.equal((await call('scan')).code,'muted')
    assert.equal(await call('test'),false)
    assert.ok(await sw.evalJS("chrome.management.get('"+real.id+"').then(e=>e.enabled)"))
    console.log('PASS real AdGuard coexistence')
    // Leave the third-party document before deliberately toggling the real
    // extension. Its own content scripts lose their runtime on disable.
    await page.send('Page.navigate',{url:'about:blank'})
    await sleep(500)
    await sw.evalJS(`(async()=>{
      const e=await chrome.management.get('${real.id}')
      await chrome.storage.local.set({pending:{id:e.id,name:e.name,tab:${id},site:'null'}})
      await chrome.management.setEnabled(e.id,false)
    })()`)
    assert.equal(await sw.evalJS("chrome.management.get('"+real.id+"').then(e=>e.enabled)"),false)
    assert.equal(await call('restore'),true)
    assert.equal(await sw.evalJS("chrome.management.get('"+real.id+"').then(e=>e.enabled)"),true)
    console.log('PASS real AdGuard restore')
  } else if(live) {
    await until(()=>ui.evalJS("!!document.querySelector('button[data-mode=dark]')?.onclick"),'theme controls')
    await ui.evalJS(`document.querySelector('button[data-mode=dark]').click();document.querySelector('button[data-color=violet]').click()`)
    await until(()=>sw.evalJS("chrome.storage.local.get('theme').then(x=>x.theme?.color==='violet')"),'save theme')
    await ui.send('Page.reload')
    await sleep(500)
    assert.equal(await ui.evalJS("document.documentElement.dataset.mode+document.documentElement.dataset.color"),'darkviolet')
    await ui.evalJS("document.querySelector('button[data-mode=light]').click()")
    assert.equal(await ui.evalJS('document.documentElement.dataset.mode'),'light')
    assert.ok(await ui.evalJS("document.title==='PlayMend' && document.querySelector('header strong').textContent==='PlayMend' && document.querySelector('header img').naturalWidth===48 && !document.querySelector('#scene')"))
    console.log('PASS theme, brand, icon and no demo selector')
    const choose=async value=>ui.evalJS("(()=>{const el=document.getElementById('language');el.value="+JSON.stringify(value)+";el.dispatchEvent(new Event('change'))})()")
    for(const locale of Object.keys(languages)){
      await choose(locale)
      const dict=JSON.parse(fs.readFileSync(path.join(ext,'_locales',locale,'messages.json'),'utf8'))
      await until(()=>ui.evalJS('document.documentElement.lang==='+JSON.stringify(locale.replace('_','-'))),'language '+locale)
      assert.equal(await ui.evalJS("document.getElementById('check').textContent"),dict.check.message)
      assert.equal(await ui.evalJS("document.dir"),locale==='ar'?'rtl':'ltr')
      assert.ok(await ui.evalJS("document.body.scrollWidth<=380"),locale)
    }
    await ui.send('Page.reload')
    await until(()=>ui.evalJS("document.getElementById('language')?.value==='ar' && document.dir==='rtl'"),'remember Arabic')
    await choose('auto')
    await until(()=>sw.evalJS("chrome.storage.local.get('language').then(x=>x.language==='auto')"),'automatic language')
    assert.equal(await ui.evalJS('document.documentElement.lang'),resolveLanguage(await ui.evalJS('chrome.i18n.getUILanguage()')).replace('_','-'))
    console.log('PASS all 14 languages, RTL, width, persistence and browser default')

    for(const site of ['https://www.w3schools.com/html/html5_video.asp','https://www.w3.org/2010/05/video/mediaevents.html','https://www.youtube.com/watch?v=jNQXAC9IVRw']) {
      await page.send('Page.navigate',{url:site})
      if(site.includes('youtube')) await sleep(5500)
      await until(()=>page.evalJS("location.hostname==='"+new URL(site).hostname+"' && [...document.querySelectorAll('video')].some(v=>v.clientWidth>300)").catch(()=>false),site,20000)
      await page.evalJS("window.movie=[...document.querySelectorAll('video')].sort((a,b)=>b.clientWidth-a.clientWidth)[0];movie.scrollIntoView({block:'center'});movie.muted=true;movie.play().catch(()=>{})")
      await until(()=>page.evalJS('movie.currentTime>0'),site+' play',20000)
      const before=await page.evalJS('movie.currentTime')
      await sleep(1300)
      const after=await page.evalJS('movie.currentTime')
      const result=await call('scan')
      console.log(site,before,after,result)
      assert.ok(after>before)
      assert.equal(result.code,'muted')
      assert.equal(await sw.evalJS("chrome.permissions.contains({permissions:['management']})"),false)
    }
  } else if(!recovery) {
    const record=async scale=>Buffer.from(await page.evalJS(`(async()=>{
      const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
      canvas.width=320*${scale}
      canvas.height=180*${scale}
      const rec=new MediaRecorder(canvas.captureStream(24),{mimeType:'video/webm;codecs=vp8'})
      const data=new Promise(r=>rec.ondataavailable=e=>r(e.data))
      rec.start()
      for(let i=0;i<48;i++){
        const pixels=ctx.createImageData(320,180)
        for(let j=0;j<pixels.data.length;j+=4){
          pixels.data[j]=Math.random()*255
          pixels.data[j+3]=255
        }
        ctx.putImageData(pixels,0,0)
        await new Promise(r=>setTimeout(r,42))
      }
      rec.stop()
      return new Promise(r=>{
        const reader=new FileReader()
        reader.onload=()=>r(reader.result.split(',')[1])
        data.then(blob=>reader.readAsDataURL(blob))
      })
    })()`),'base64')
    clip=await record(1)
    lowClip=await record(.5)
    async function scenario(name,expect,delay=850) {
      await page.send('Page.navigate',{url:base+name})
      await sleep(delay)
      if(name==='stall') await until(async()=> (await call('scan')).code==='buffer','buffer depletion',15000)
      const result=await call('scan')
      assert.equal(result.code,expect,name+' '+JSON.stringify(result))
      console.log('PASS',name,result.code)
    }
    if(perf) {
      const tabs=await sw.evalJS(`Promise.all(Array.from({length:7},()=>chrome.tabs.create({active:false,url:'${base}normal'}).then(t=>t.id)))`)
      await page.send('Page.navigate',{url:base+'normal'})
      await sleep(3000)
      const targets=(await fetchJson(api+'list')).filter(x=>x.url===base+'normal')
      assert.equal(targets.length,8)
      const clients=await Promise.all(targets.map(connect))
      console.log('worker heap bytes',(await sw.send('Runtime.getHeapUsage')).usedSize)
      await Promise.all(clients.map(c=>c.send('Performance.enable')))
      const sample=()=>Promise.all(clients.map(async c=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))))
      const cpu=async()=> (await browser.send('SystemInfo.getProcessInfo')).processInfo
      const cpuBefore=await cpu()
      const clock=Date.now()
      const start=await sample()
      await sleep(6000)
      const end=await sample()
      const cpuAfter=await cpu()
      const total=cpuBefore.reduce((sum,p)=>{
        const q=cpuAfter.find(x=>x.id===p.id)
        return sum+(q?Math.max(0,q.cpuTime-p.cpuTime):0)
      },0)
      console.log('Edge process CPU seconds',total.toFixed(3),'wall ms',Date.now()-clock)
      for(const [name,from,to] of [['8 pages',0,8]]) {
        const delta=end.slice(from,to).reduce((sum,m,i)=>sum+m.TaskDuration-start[i+from].TaskDuration,0)
        const heap=end.slice(from,to).reduce((sum,m)=>sum+m.JSHeapUsedSize,0)
        assert.ok(Number.isFinite(delta) && heap>0)
        console.log(name,'task ms',Math.round(delta*1000),'heap MiB',(heap/1048576).toFixed(2))
      }
      await sw.evalJS('chrome.tabs.remove('+JSON.stringify(tabs)+')')
    }
    await scenario('normal','muted')
    assert.equal(await ui.evalJS("document.querySelector('#metrics')===null"),true)
    assert.ok((await call('scan')).stats)
    // Unmuting autoplay requires a gesture from the popup.
    const fix=await ui.send('Runtime.evaluate',{
      expression:"chrome.runtime.sendMessage({op:'fix',tab:"+id+"})",
      userGesture:true,awaitPromise:true,returnByValue:true
    })
    assert.equal(fix.result.value,true)
    assert.ok(await page.evalJS("!document.querySelector('video').paused && !document.querySelector('video').muted"))
    assert.equal((await call('scan')).code,'ok')
    assert.equal((await call('scan')).comparison.length,3)
    await scenario('quality','muted',450)
    assert.equal(await page.evalJS("document.querySelector('video').videoHeight"),180)
    const pos=await page.evalJS("document.querySelector('video').currentTime")
    assert.ok(pos>0)
    const changed=await sw.evalJS("chrome.tabs.sendMessage("+id+",{op:'fix',code:'quality',id:1})")
    assert.equal(changed,true)
    assert.ok(await page.evalJS("document.querySelector('video').currentSrc.endsWith('/low.webm') && document.querySelector('video').currentTime>"+pos))
    assert.equal(await page.evalJS("document.querySelector('video').videoHeight"),90)
    console.log('PASS alternate source and progress',pos)
    await scenario('quality','muted',450)
    await page.evalJS("document.querySelectorAll('source')[1].src='/404.webm'")
    assert.equal(await sw.evalJS("chrome.tabs.sendMessage("+id+",{op:'fix',code:'quality',id:1})"),false)
    await until(()=>page.evalJS("document.querySelector('video').videoHeight===180 && !document.querySelector('video').paused"),'quality rollback')
    console.log('PASS unavailable alternative rolled back')
    await scenario('403','denied')
    await until(()=>ui.evalJS("document.querySelector('#reason').textContent.includes('403') && document.querySelector('#test').hidden"),'403 popup')
    assert.equal(await call('fix'),false)
    assert.equal(await call('test'),false)
    assert.equal(await sw.evalJS("chrome.permissions.contains({permissions:['management']})"),!optional)
    if(!optional) assert.equal(await enabled(),true)
    await scenario('404','missing')
    await scenario('frame','denied')
    await scenario('slow','slow',5250)
    assert.equal(await sw.evalJS('chrome.action.getBadgeText({tabId:'+id+'})'),'!')
    await scenario('stall','buffer',9000)
    assert.ok(await page.evalJS("document.querySelector('video').currentTime>0"))
    assert.equal(await call('fix'),false)
    console.log('PASS exhausted MSE does not report success')
    await scenario('overlay','overlay')
    assert.equal(await call('fix'),true)
    assert.equal(await page.evalJS("document.querySelector('div').style.pointerEvents"),'none')
    await scenario('blocked','blocked')
    await until(()=>ui.evalJS("!document.querySelector('#test').hidden"),'test button')
    if(!optional) {
      await sw.evalJS(`globalThis.changes=[]
        chrome.management.onDisabled.addListener(e=>changes.push('-'+e.name))
        chrome.management.onEnabled.addListener(e=>changes.push('+'+e.name))`)
      assert.equal(await call('test'),false)
      const list=await call('candidates')
      assert.deepEqual(list.entries.map(e=>e.name),['Doctor test innocent','Doctor test blocker'])
      assert.equal(await call('test',{...list,entries:list.entries.slice(1)}),false)
      await ui.send('Runtime.evaluate',{expression:"document.querySelector('#test').click()",userGesture:true})
      await until(()=>ui.evalJS("document.querySelectorAll('#names li').length===2"),'review candidates')
      await ui.evalJS("document.querySelector('#cancel').click()")
      assert.equal(await ui.evalJS("document.querySelector('#review').hidden"),true)
      assert.deepEqual(await sw.evalJS('changes'),[])
      console.log('PASS preview, cancel, missing and mismatched approval')
      const confirm=async()=>call('test',await call('candidates'))
      assert.equal(await confirm(),true)
      assert.deepEqual(await sw.evalJS('changes'),['-Doctor test innocent','+Doctor test innocent','-Doctor test blocker'])
      console.log('PASS innocent restored before blocker')
      assert.equal(await enabled(),false)
      assert.equal((await call('scan')).confirmed,true)
      assert.ok(await page.evalJS("document.querySelector('video').currentTime>0"))
      await until(()=>ui.evalJS("!document.querySelector('#restore').hidden && !document.querySelector('#cross').hidden"),'restore button')
      console.log('PASS resume and popup controls')
      await call('cross')
      assert.equal((await call('scan')).confirmed,true)
      assert.equal(await call('restore'),true)
      assert.equal(await enabled(),true)
      console.log('PASS cross and manual restore')
      await scenario('blocked','blocked')
      const running=confirm()
      await until(async()=>!(await enabled()),'disabled before cancel')
      await call('restore')
      await running
      assert.equal(await enabled(),true)
      assert.equal((await call('scan')).name,undefined)
      console.log('PASS cancel during diagnosis')
      await scenario('blocked','blocked')
      await confirm()
      assert.equal(await enabled(),false)
      await page.send('Page.navigate',{url:base.replace('127.0.0.1','localhost')+'seed'})
      await until(enabled,'site change')
      console.log('PASS site change')
      await scenario('blocked','blocked')
      await confirm()
      assert.equal(await enabled(),false)
      await sw.evalJS('chrome.tabs.remove('+id+')')
      await until(enabled,'restore')
      assert.equal(await sw.evalJS("chrome.storage.local.get('pending').then(x=>!!x.pending)"),false)
      console.log('PASS close and restore')
    }
  }
  if(!optional && recovery) {
    // Seed an interrupted transaction in this disposable profile, without killing Edge.
    const interrupt=()=>sw.evalJS(`(async()=>{
      const e=(await chrome.management.getAll()).find(e=>e.name==='Doctor test blocker')
      await chrome.storage.local.set({pending:{tab:999999,site:'http://127.0.0.1',id:e.id,name:e.name}})
      await chrome.management.setEnabled(e.id,false)
    })()`)
    await interrupt()
    assert.equal(await enabled(),false)
    await sw.evalJS("chrome.alarms.create('recover',{when:Date.now()+600})")
    await until(enabled,'alarm recovery')
    console.log('PASS alarm recovery')
    await interrupt()
    assert.equal(await enabled(),false)
    if(crash) {
      await sleep(1500)
      edge.kill()
    } else await browser.send('Browser.close')
    await until(()=>edge.exitCode!==null || edge.signalCode!==null,'exit')
    if(fs.existsSync(portFile)) fs.unlinkSync(portFile)
    edge=launch()
    await until(()=>fs.existsSync(portFile),'restart')
    const newApi='http://127.0.0.1:'+parseInt(fs.readFileSync(portFile,'utf8'))+'/json/'
    browser=new CDPClient((await fetchJson(newApi+'version')).webSocketDebuggerUrl)
    // Read state through the extension page, independent of worker target lifetime.
    const {targetId}=await browser.send('Target.createTarget',{url})
    const reopened=await connect(await until(async()=> (await fetchJson(newApi+'list'))
      .find(x=>x.id===targetId && x.url===url),'reopened popup'))
    await until(()=>reopened.evalJS("typeof chrome.management!=='undefined'"),'extension API after restart')
    await until(()=>reopened.evalJS(`(async()=>{
      const e=(await chrome.management.getAll()).find(e=>e.name==='Doctor test blocker')
      return e?.enabled && !(await chrome.storage.local.get('pending')).pending
    })()`),'startup recovery')
    console.log('PASS restart with pending record')
  }
  if(thirdParty.length) console.log('Third party exceptions',thirdParty)
  assert.deepEqual(errors,[])
  console.log('PASS no observed Doctor or unattributed exceptions')
} finally {
  await browser?.send('Browser.close').catch(()=>{})
  server.closeAllConnections()
  server.close()
  if(edge.exitCode===null) await Promise.race([new Promise(r=>edge.once('exit',r)),sleep(2500)])
  if(edge.exitCode===null) edge.kill()
  if(path.dirname(dir)===root && path.basename(dir).startsWith('.edge-test-'))
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:8,retryDelay:250})
}
