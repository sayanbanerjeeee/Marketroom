import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const url=process.env.APP_URL||'http://127.0.0.1:5190/'
const sample=await (await p.request.get(url+'api/market?id=4&p=0')).json()
assert(sample.rows.length>15)
const start=Date.now();let calls=0
const base=sample.price, threshold=base+1
await p.addInitScript(({threshold})=>localStorage.setItem('desk.alerts',JSON.stringify([{id:4,type:'At or above',level:threshold,created:Date.now()/1000}])),{threshold})
await p.route('**/api/market?id=4&p=0',route=>{
 calls++
 const stale=Date.now()-start<10000
 const price=stale?base+5:Date.now()-start<25000?base:base+2
 const last=sample.rows.at(-1)
 last[4]=price;last[2]=Math.max(last[2],price);last[3]=Math.min(last[3],price)
 return route.fulfill({json:{...sample,at:Date.now()/1000-(stale?3600:0),change:sample.change+price-base,price}})
})
await p.goto(url+'#markets/4')
await p.waitForSelector('#plot svg')
await p.click('[data-mode="level"]')
await p.locator('#plot').click({position:{x:100,y:100}})
const hit=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('desk.alerts'))[0].hit)
assert(!await hit())
assert((await p.innerText('.feed-stamp')).includes('Last quote'))
const price=()=>p.locator('.quote strong').innerText()
console.log('Initial stale mark',await price())
await p.waitForTimeout(16400)
assert(!await hit())
console.log('Fresh below threshold',await price())
assert.equal(await p.locator('#plot g line').count(),1)
await p.waitForTimeout(15700)
assert.equal((await hit()).price,base+2)
console.log('Fresh above threshold',await price())
assert.equal(await p.locator('#plot g line').count(),1)
assert.deepEqual(errors,[])
console.log('Timed quote replacement, persistent level and freshness-gated alert passed',calls)
}finally{await b.close()}

