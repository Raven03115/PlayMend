import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {languages,resolveLanguage,translator} from '../extension/language.js'
const read=locale=>JSON.parse(fs.readFileSync(new URL('../extension/_locales/'+locale+'/messages.json',import.meta.url),'utf8'))
const base=read('en')
const slots=text=>(text.match(/\$\d+/g)||[]).sort()
for(const locale of Object.keys(languages)) test(locale,()=>{
  const dict=read(locale)
  assert.deepEqual(Object.keys(dict).sort(),Object.keys(base).sort())
  assert.equal(dict.title.message,'PlayMend')
  for(const [key,{message}] of Object.entries(dict)){
    assert.ok(message.trim(),key)
    assert.deepEqual(slots(message),slots(base[key].message),key)
  }
  const {t,dir}=translator(locale,dict)
  assert.equal(dir,locale==='ar'?'rtl':'ltr')
  assert.ok(t('success','Test $1').includes('Test $1'))
  const summary=t('comparison',['1.23','2.34','3.45'])
  for(const value of ['1.23','2.34','3.45']) assert.ok(summary.includes(value),summary)
})
test('browser locale mapping',()=>{
  for(const [tag,locale] of Object.entries({'zh-Hant-CN':'zh_TW','zh-HK':'zh_TW','zh-Hans':'zh_CN','zh-SG':'zh_CN','en-GB':'en','pt-PT':'pt_BR','ar-EG':'ar','it':'zh_TW'})) assert.equal(resolveLanguage(tag),locale)
})
