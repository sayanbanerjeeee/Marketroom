import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e)})
 const base=process.env.APP_URL||'http://localhost:5190/'
 const quote=p.waitForResponse(r=>r.url().endsWith('api/market?id=4&p=0'))
 await p.goto(base+'#practice')
 const q=await (await quote).json()
 await p.waitForSelector('.paper [type=submit]:enabled')
 const mark=await p.innerText('.paper form strong')
 assert.equal(Number(mark.replace(/[^0-9.]/g,'')),Math.round(q.price*100)/100)
 for(const side of ['Buy','Sell']){
  await p.click('[data-side='+side+']')
  await p.click('.paper [type=submit]')
  await p.click('[data-confirm]')
 }
 await p.route('**/api/market?*',r=>r.abort())
 await p.click('[data-next]')
 await p.waitForSelector('.paper form small:has-text("Unavailable")')
 assert(await p.isDisabled('.paper [type=submit]'))
 await p.unrouteAll()
 await p.goto(base+'#replay/4')
 await p.waitForSelector('.replay-title:has-text("Daily candles")')
 await p.click('[data-call="1"]')
 await p.waitForSelector('.forecast [role=status]:has-text("→")')
 await p.goto(base+'#opening/4')
 await p.waitForSelector('.pathView canvas')
 await p.screenshot({path:'cook/paths.png'})
 await p.click('.lineTabs button:last-child')
 await p.locator('.netView').scrollIntoViewIfNeeded()
 await p.locator('.netView').screenshot({path:'cook/network.png'})
 for(const [sel,lines] of [['.netSummary button',61],['.pathView button',1001]]){
  if(lines===61)await p.click('.netSummary summary')
  else await p.click('.lineTabs button:first-child')
  const pending=p.waitForEvent('download')
  await p.click(sel)
  let csv=''
  for await(const chunk of await (await pending).createReadStream())csv+=chunk
  assert.equal(csv.trim().split('\n').length,lines)
 }
 if(process.env.HOSTED){
  await p.goto(base+'#arena')
  await p.click('section.panel:has(.gamechart) button.primary')
  assert((await p.innerText('body')).includes('1 / 5 played'))
 }
 assert.deepEqual(errors,[])
 console.log('Quote match, buy, sell, unavailable quote lock, historical replay and both CSVs passed')
}finally{await b.close()}
