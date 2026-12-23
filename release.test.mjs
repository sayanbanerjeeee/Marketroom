import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const widths=[320,360,390,600,768,980,981,1100,1280,1281,1440,1920]
const routes=['home','markets','opening','journal','analyst','strategy','practice','desk','calculator','wealth','pulse','history','options','learn','arena','replay']
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({reducedMotion:'reduce'})
p.setDefaultTimeout(15000)
const errors=[],overflow=[]
p.on('pageerror',e=>{errors.push(e);console.log('error',e.message)})
await p.goto((process.env.APP_URL||'http://127.0.0.1:5190/')+'#home')
await p.waitForSelector('.ticker')
for(const route of routes){
 await p.evaluate(r=>{location.hash=r},route)
 await p.waitForTimeout(300)
 const selector={opening:'.opHero',analyst:'.modelComparison',markets:'#plot svg',strategy:'.panel svg',options:'.chainRows tr',pulse:'#sectors button',history:'#hist svg'}[route]
 if(selector)await p.waitForSelector(selector).catch(()=>console.log(route,'source unavailable'))
 for(const width of widths){
  await p.setViewportSize({width,height:width<=600?844:920})
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const result=await p.evaluate(()=>{
   const excess=document.documentElement.scrollWidth-innerWidth
   if(excess<=1)return null
   const els=[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('nav')).slice(0,4)
   return [excess,els.map(el=>el.tagName+'.'+String(el.className).slice(0,32))]
  })
  if(result){overflow.push([route,width,result]);console.log(route,width,result)}
 }
 console.log(route,'checked')
}
assert.deepEqual(errors,[])
assert.equal(overflow.length,0)
console.log(widths.length*routes.length,'responsive checks passed')
}finally{await b.close()}
