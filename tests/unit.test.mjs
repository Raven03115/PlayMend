import test from 'node:test'
import assert from 'node:assert/strict'
import { primary, diagnose } from '../extension/background/diagnosis.js'
import { rank } from '../extension/background/suspect-ranker.js'
const v = {width:800,height:450,visible:360000,src:'movie',frame:2,started:1000}
const event = {url:'movie',frame:2,end:3000}
const check = (video, events=[]) => diagnose({...v,...video},events,7000)
test('main only',()=>{
  const noise = [{...v,width:300,height:250},{...v,visible:0},{...v,ad:true}]
  assert.equal(primary(noise),undefined)
  assert.equal(primary([...noise,v]),v)
  assert.equal(diagnose(), 'absent')
})
for(const [status,code] of [[403,'denied'],[404,'missing'],[410,'missing'],[503,'server']])
  test(String(status),()=>assert.equal(check({error:4},[{...event,status}]),code))
for(const [error,code] of [['ERR_TIMED_OUT','network'],['ERR_CONNECTION_RESET','network'],['ERR_BLOCKED_BY_CLIENT','blocked']])
  test(error,()=>assert.equal(check({},[{...event,error:'net::'+error}]),code))
test('priority and unrelated failures',()=>{
  const bad={...event,status:403}
  assert.equal(check({error:3},[{...bad,frame:1},{...bad,url:'ad'}]),'decode')
  assert.equal(check({error:4},[bad,{...event,status:206}]),'retry')
  assert.equal(check({blob:true,src:'blob:x'},[{...bad,stream:true,host:'cdn'}]),'denied')
  assert.equal(check({src:''},Array(2).fill({...event,error:'net::ERR_BLOCKED_BY_CLIENT'})),'blocked')
})
test('playback states',()=>{
  for(const [video,code] of [[{},'slow'],[{first:200,wait:1200,buffer:0},'buffer'],
    [{first:20,wait:6500,buffer:0,stalls:2},'buffer'],[{overlay:true},'overlay'],
    [{zero:true},'decode'],[{started:2000},'idle'],[{first:10,muted:true},'muted'],
    [{first:10,playing:true},'ok'],[{first:50,autoplay:true},'retry']])
    assert.equal(check(video),code)
})
test('cap candidates and exclude disabled, self, policy and unrelated domains',()=>{
  const item={enabled:true,mayDisable:true,type:'extension',permissions:['scripting'],hostPermissions:['https://*.example.com/*']}
  const items=[{id:'self'},{enabled:false},{mayDisable:false},{permissions:[]},
    {hostPermissions:['*://badexample.com/*']},{id:'dnr',permissions:['declarativeNetRequest']}]
  const list=items.map(x=>({...item,...x}))
  const sorted=entries=>rank(entries,'self',['https://example.com'])
  assert.deepEqual(sorted(list).map(x=>x.id),['dnr'])
  assert.equal(sorted([...list,...Array(10).fill(item)]).length,4)
})

test('MSE startup failure survives a later unrelated stream',()=>{
  const blob={src:'blob:x',blob:true,ready:0,buffer:0}
  const main={...event,stream:true,url:'https://cdn/movie.m3u8',host:'cdn',status:403,end:1700,duration:500}
  const other={...main,url:'https://other/promo.m3u8',host:'other',status:200,end:6200,duration:20}
  assert.equal(check(blob,[main,other,{...other,url:'segment.ts'}]),'denied')
  assert.equal(check(blob,[main,{...other,end:1800}]),'slow')
  assert.equal(check(blob,[main,other,{...main,status:200,end:6600}]),'slow')
  assert.equal(check({...blob,first:120,playing:true},[main,other]),'ok')
  assert.equal(check(blob,[{...main,status:200},{...other,status:403}]),'slow')
  assert.equal(check(blob,[{...main,status:0,error:'net::ERR_BLOCKED_BY_CLIENT'},other]),'slow')
})

import { evidence } from '../extension/background/diagnosis.js'
test('uncertainty and network evidence are scoped to recent media',()=>{
  const slow={...event,media:true,host:'one',duration:3200,ttfb:3000,status:200}
  const fast={...slow,host:'two',duration:100,ttfb:50}
  const hint=events=>evidence(v,events,'slow',7000)
  assert.equal(hint([]),'unknown')
  assert.equal(hint([{...slow,ad:true},{...slow,frame:8}]),'unknown')
  assert.equal(hint([slow]),'response')
  assert.equal(hint([slow,{...slow,host:'two'}]),'multiple')
  assert.equal(hint([slow,slow,fast]),'endpoint')
  assert.equal(hint([{...slow,ttfb:50},fast]),'variable')
  assert.equal(evidence({...v,offline:true},[],'network',7000),'offline')
  assert.equal(evidence(v,[event],'denied',7000),'direct')
  assert.equal(evidence({...v,src:'blob:x'},[event],'denied',7000),'inferred')
  assert.equal(evidence(v,[slow],'ok',7000),'')
})
