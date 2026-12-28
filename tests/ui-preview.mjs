import fs from 'node:fs'
const read=file=>fs.readFileSync(new URL('../extension/'+file,import.meta.url),'utf8')
const popup=read('popup/popup.js')
const render=popup.slice(popup.indexOf('function themes'),popup.indexOf('async function refresh'))
const dict=JSON.parse(read('_locales/zh_TW/messages.json'))
const js=`
const $=id=>document.getElementById(id)
const dict=${JSON.stringify(dict)}
const t=(key,value)=>dict[key].message.replace('$1',value)
let state,review
document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
${render}
themes()
function show(code) {
  review=code==='review'?{entries:[{name:'AdGuard（範例）'},{name:'IDM Integration Module（範例）'}]}:null
  const paused=code==='success'
  render({code:review?'blocked':code,confirmed:paused,canCross:paused,name:paused?'AdGuard（範例）':null})
  $('scene').value=code
  document.querySelector('output').textContent=''
}
$('scene').onchange=e=>show(e.target.value)
$('test').onclick=()=>show(review?'success':'review')
$('cancel').onclick=()=>show('blocked')
$('restore').onclick=()=>show('blocked')
$('fix').onclick=()=>show('ok')
$('check').onclick=()=>show($('scene').value)
for(const id of ['privateTest','settings','copy','cross']) $(id).onclick=()=>{
  document.querySelector('output').textContent='預覽模式，未實際執行「'+t(id)+'」。'
}
show('blocked')
`
const html=read('popup/popup.html')
  .replace('<link rel="stylesheet" href="popup.css">','<style>'+read('popup/popup.css')+
    'body{width:auto}main,nav{max-width:380px;margin:auto}nav{padding:12px 20px;border-bottom:1px solid var(--line)}select{font:inherit;padding:5px;border-radius:7px}</style>')
  .replace('../icons/icon48.png','data:image/png;base64,'+fs.readFileSync(new URL('../extension/icons/icon48.png',import.meta.url)).toString('base64'))
  .replace('<main>',`<nav>模擬情境　<select id="scene" aria-label="模擬情境">
    <option value="blocked">疑似外掛攔截</option><option value="review">授權後查看名單</option><option value="success">暫停後恢復播放</option>
    <option value="denied">伺服器拒絕 403</option><option value="missing">影片不存在</option>
    <option value="slow">載入緩慢</option><option value="buffer">播放途中卡住</option>
    <option value="overlay">遮罩阻擋</option><option value="muted">靜音</option>
    <option value="retry">播放器停住</option><option value="ok">播放正常</option>
  </select></nav><main>`)
  .replace('<script src="popup.js"></script>',()=>'<script>'+js+'</script>')
fs.writeFileSync(new URL('../UI-preview.html',import.meta.url),html)
