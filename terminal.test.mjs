import {preview} from 'vite'
import {chromium} from 'playwright'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
process.env.MARKETROOM_DIR=mkdtempSync(join(tmpdir(),'mr-test-'))
const server=await preview({preview:{host:'127.0.0.1',port:5294,strictPort:true}})
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage()
p.on('pageerror',e=>console.error(e.message))
p.setDefaultTimeout(6000)
await p.goto('http://127.0.0.1:5294/#arena')
const click=s=>p.click(s)
const signin=async(create=false)=>{
 await click('#profile')
 if(create)await click('form button.flat')
 await p.fill('[name=handle]','temporary')
 await p.fill('[name=pass]','testing1234567')
 await Promise.all([p.waitForEvent('load'),click('form .primary')])
}
await signin(true)
for(let j=1;j<=5;j++){
 await p.waitForSelector('text=Round '+j+' of 5')
 await click('#app .primary')
}
await p.waitForSelector('text=Challenge complete')
await click('nav [href="#learn"]')
await click('[data-answer="1"]')
const session=()=>p.evaluate(()=>fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"session"}'}).then(x=>x.json()))
await click('#profile')
await Promise.all([p.waitForEvent('load'),click('#logout')])
assert.equal((await session()).name,null)
await signin()
const result=await session()
console.log('Saved keys',Object.keys(result.data))
assert(result.rev>0)
await click('nav [href="#arena"]')
await p.waitForSelector('text=Challenge complete')
console.log('Local profiles, save, reload and daily challenge passed')
}finally{await b.close();await server.close()}

