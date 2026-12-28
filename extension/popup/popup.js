const $=id=>document.getElementById(id)
const t=(id,value)=>chrome.i18n.getMessage(id,value)
let tab, state, review
const send=op=>chrome.runtime.sendMessage({op,tab:tab.id,approved:op==='test'?review:undefined})
const status=key=>document.querySelector('output').textContent=key?t(key):''
document.title=t('title')
document.documentElement.lang=chrome.i18n.getUILanguage()
document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))

function themes(storage) {
  const root=document.documentElement
  const controls=document.querySelectorAll('[data-mode],[data-color]')
  let theme={mode:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',color:'jade'}
  function draw() {
    Object.assign(root.dataset,theme)
    for(const button of controls) {
      const key=button.dataset.mode || button.dataset.color
      button.title=t(key)
      button.setAttribute('aria-label',button.title)
      button.setAttribute('aria-pressed',String(key===theme.mode || key===theme.color))
    }
  }
  draw()
  storage?.get('theme').then(({theme:saved})=>{
    if(saved) {theme=saved;draw()}
  }).catch(()=>{})
  for(const button of controls) button.onclick=()=>{
    Object.assign(theme,button.dataset)
    draw()
    storage?.set({theme}).catch(()=>status('problem'))
  }
}
function render(data) {
  state=data
  const {code,busy,name,confirmed,canCross}=data
  const good=confirmed || !name && code==='ok'
  document.querySelector('section').classList.toggle('good',!!good)
  $('heading').textContent=t(confirmed?'resume':good?'normal':'issue')
  $('reason').textContent=data.failed?t('failed',name):busy?t('busy'):name?t(confirmed?'success':'pending',name):t(code)
  $('hint').hidden=!data.hint || !!name
  $('hint').textContent=data.hint?t(data.hint):''
  $('comparison').hidden=!data.comparison || !!name
  $('comparison').textContent=data.comparison?t('comparison',data.comparison):''
  $('fix').textContent=t(data.fixing?'progress':data.quality?'quality':'fix')
  const blocked=code==='blocked' && !busy && !name
  if(!blocked) review=null
  const entries=review?.entries
  $('review').hidden=!review
  $('cancel').hidden=!review
  $('test').hidden=!blocked || entries?.length===0
  $('test').textContent=t(review?'confirmTest':'test')
  $('warning').hidden=!blocked || entries?.length===0
  if(blocked) {
    $('heading').textContent=t('suspect')
    $('reason').textContent=t(review?'reviewHelp':'blocked')
  }
  if(entries) {
    $('count').textContent=entries.length?t('candidateCount',String(entries.length)):t('emptyList')
    $('names').replaceChildren(...entries.map(item=>{
      const li=document.createElement('li')
      li.textContent=item.name
      return li
    }))
  }
  $('fix').hidden=busy || !!name || !['retry','overlay','muted','buffer'].includes(code)
  $('restore').hidden=!name && !busy
  $('options').hidden=!canCross || busy
  $('cross').hidden=!canCross
}
async function refresh(op='scan') {
  const data=await send(op)
  if(!data) throw Error()
  render(data)
}
async function action(id) {
  status('')
  if(id==='restore' && state.failed && !await chrome.permissions.request({permissions:['management']})) return status('problem')
  if(id==='cancel' || id==='check') review=null
  if(id==='cancel') return render(state)
  if(id==='test' && !review) {
    if(state.code!=='blocked' || state.busy || state.name) return
    if(!await chrome.permissions.request({permissions:['management']})) return status('declined')
    review=await send('candidates')
    if(!review) return status('changed')
    return render(state)
  }
  if(id==='copy') {
    await navigator.clipboard.writeText(JSON.stringify({code:state.code,stats:state.stats}))
    return status('copied')
  }
  if(id==='privateTest') {
    if(!/^https?:/.test(tab.url)) return status('unavailable')
    return chrome.windows.create({incognito:true,url:tab.url})
  }
  if(id==='settings') {
    if(!await send('restore')) return status('problem')
    return chrome.tabs.create({url:navigator.userAgent.includes('Edg/')?'edge://extensions/':'chrome://extensions/'})
  }
  if(id==='test') {
    const ok=await send('test')
    review=null
    if(!ok) status('changed')
    return refresh()
  }
  const sound=id==='fix' && state.code==='muted'
  if(id!=='check' && !await send(id)) status(sound?'soundHelp':'problem')
  await refresh()
}
themes(chrome.storage.local)
document.querySelectorAll('button[id]').forEach(button=>{
  button.onclick=async()=>{
    button.disabled=true
    try {await action(button.id)} catch {status('problem')}
    finally {button.disabled=false}
  }
})
async function init() {
  ;[tab]=await chrome.tabs.query({active:true,currentWindow:true})
  await refresh()
  setInterval(()=>refresh('state').catch(()=>status('problem')),1000)
}
init().catch(()=>status('unavailable'))
