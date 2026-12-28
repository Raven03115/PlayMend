import fs from 'node:fs'
import {languages} from '../extension/language.js'
const read=file=>fs.readFileSync(new URL('../extension/'+file,import.meta.url),'utf8')
const popup=read('popup/popup.js')
const render=popup.slice(popup.indexOf('function themes'),popup.indexOf('async function refresh'))
const shared=read('language.js').split('const cache=')[0].replaceAll('export ','')
const dictionaries=Object.fromEntries(Object.keys(languages).map(key=>[key,JSON.parse(read('_locales/'+key+'/messages.json'))]))
function simulate(){
  const $=id=>document.getElementById(id)
  let t,updateTheme,state,review
  const status=key=>document.querySelector('output').textContent=key?t(key):''
  const saveChoice=()=>{}
  function translation(choice){
    const locale=Object.hasOwn(languages,choice)?choice:resolveLanguage(navigator.language)
    return translator(locale,dictionaries[locale])
  }
  /*RENDER*/
  languagePicker('zh_TW')
  applyLanguage(translation('zh_TW'))
  themes()
  const scenes={blocked:'suspect',review:'candidateCount',success:'resume',denied:'denied',missing:'missing',slow:'slow',buffer:'buffer',overlay:'overlay',muted:'muted',retry:'retry',ok:'normal',reload:'reloadTab'}
  function show(code){
    $('scene').replaceChildren(...Object.entries(scenes).map(([id,key])=>new Option(t(key,'2'),id)))
    const example=name=>name+' ('+t('example')+')'
    review=code==='review'?{entries:['AdGuard','IDM Integration Module'].map(name=>({name:example(name)}))}:null
    const paused=code==='success'
    render({code:review?'blocked':code,confirmed:paused,canCross:paused,name:paused?example('AdGuard'):null})
    $('scene').value=code
    status('')
  }
  const change=$('language').onchange
  $('language').onchange=async()=>{await change();show($('scene').value)}
  $('scene').onchange=e=>show(e.target.value)
  $('test').onclick=()=>show(review?'success':'review')
  $('cancel').onclick=$('restore').onclick=()=>show('blocked')
  $('fix').onclick=()=>show('ok')
  $('check').onclick=()=>show($('scene').value)
  for(const id of ['privateTest','settings','copy','cross']) $(id).onclick=()=>{
    document.querySelector('output').textContent=t('demo')+' · '+t(id)
  }
  show('blocked')
}
const js=shared+'\nconst dictionaries='+JSON.stringify(dictionaries)+';\n('+simulate.toString().replace('/*RENDER*/',()=>render)+')()'
const html=read('popup/popup.html')
  .replace('<link rel="stylesheet" href="popup.css">',()=>'<style>'+read('popup/popup.css')+
    'body{width:auto;background:transparent}article{max-width:380px;margin:auto;background:var(--bg);border-radius:var(--radius,14px)}nav{padding:12px 16px;border-bottom:1px solid var(--line)}nav label{display:flex;align-items:center;gap:12px;font-weight:600;font-size:14px}nav span{flex-shrink:0}#scene{min-width:0;flex:1;font:inherit;padding:6px;border-radius:7px;color:var(--ink);background:var(--bg);border:1px solid var(--sub);text-overflow:ellipsis}#scene option{white-space:normal}main{padding:16px}</style>')
  .replace('../icons/icon48.png','data:image/png;base64,'+fs.readFileSync(new URL('../extension/icons/icon48.png',import.meta.url)).toString('base64'))
  .replace('<main>','<article><nav><label><span data-t="demo"></span><select id="scene"></select></label></nav><main>')
  .replace('</main>','</main></article>')
  .replace('<script type="module" src="popup.js"></script>',()=>'<script>'+js+'</script>')
fs.writeFileSync(new URL('../UI-preview.html',import.meta.url),html)
