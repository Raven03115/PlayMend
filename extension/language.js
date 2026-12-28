export const languages={"zh_TW":"繁體中文","zh_CN":"简体中文","en":"English","ja":"日本語","ko":"한국어","es":"Español","fr":"Français","de":"Deutsch","pt_BR":"Português (Brasil)","ru":"Русский","id":"Bahasa Indonesia","vi":"Tiếng Việt","th":"ไทย","ar":"العربية"}

export function resolveLanguage(tag) {
  const [base,...parts]=String(tag).toLowerCase().split(/[-_]/)
  if(base==='zh') {
    if(parts.includes('hant')) return 'zh_TW'
    if(parts.includes('hans')) return 'zh_CN'
    return parts.some(x=>['tw','hk','mo'].includes(x))?'zh_TW':'zh_CN'
  }
  if(base==='pt') return 'pt_BR'
  return Object.hasOwn(languages,base)?base:'zh_TW'
}

export function translator(locale,dict) {
  const rtl=locale==='ar'
  function t(key,value) {
    const params=Array.isArray(value)?value:[value]
    return dict[key].message.replace(/\$(\d+)/g,(_,n)=>{
      const text=String(params[n-1]??'')
      return rtl?'\u2068'+text+'\u2069':text
    })
  }
  return {locale,dir:rtl?'rtl':'ltr',t}
}

const cache=new Map()
export async function translation(choice) {
  const locale=Object.hasOwn(languages,choice)?choice:resolveLanguage(chrome.i18n.getUILanguage())
  if(!cache.has(locale)) {
    const response=await fetch(chrome.runtime.getURL('_locales/'+locale+'/messages.json'))
    if(!response.ok) throw Error('Missing locale '+locale)
    cache.set(locale,translator(locale,await response.json()))
  }
  return cache.get(locale)
}
