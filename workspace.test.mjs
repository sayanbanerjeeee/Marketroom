import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
for(const width of [1440,390]){
 const p=await b.newPage({viewport:{width,height:910},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e);console.log(e.message)})
 p.setDefaultTimeout(12000)
 const click=s=>p.click(s)
 await p.goto('http://127.0.0.1:5190/#markets')
 await p.waitForSelector('#plot svg')
 await click('[data-mode="level"]')
 await p.locator('#plot').click({position:{x:95,y:106}})
 await click('[data-mode="trend"]')
 for(const x of [25,159])await p.locator('#plot').click({position:{x,y:185-x/2}})
 await p.reload()
 await p.waitForSelector('#plot svg g line',{state:'attached'})
 assert.equal(await p.locator('#plot svg g line').count(),2)
 await click('.drawbar button:last-child')
 await click('[data-tab="1"]')
 assert.equal(await p.locator('.studyGrid b').count(),35)
 await p.evaluate(()=>scrollTo(0,0))
 await p.screenshot({path:'cook/new-final'+width+'.png'})
 await p.keyboard.press('Control+k')
 await p.fill('dialog input','wealth')
 await p.keyboard.press('Enter')
 await click('[href="#wealth/funds"]')
 await p.fill('input[name=title]','119551')
 await click('#lookup')
 await p.waitForFunction(()=>/MFAPI|unavailable/.test(document.querySelector('#wm [role=status]').textContent))
 console.log(width,await p.innerText('#wm [role=status]'))
 await click('#wm .primary')
 await p.waitForSelector('[data-remove]')
 for(const r of ['balance','income','portfolio','plan']){
  await click('[href="#wealth/'+r+'"]')
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await click('nav [href="#history"]')
 await click('#hist .primary')
 console.log(await p.innerText('#hist .pulseStats'))
 await click('.brand')
 assert.deepEqual(errors,[])
 await p.close()
}
}finally{await b.close()}

