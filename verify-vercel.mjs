const url='https://marketroom.vercel.app/'
await Promise.all(['','api/market?id=4&p=6','api/market?id=0&p=0','api/pulse','api/pulse?chain=NIFTY','api/us-close','api/research?kind=news&symbol=RELIANCE'].map(async path=>{
try{const res=await fetch(url+path,{signal:AbortSignal.timeout(22000)})
const t=await res.text()
let q;try{q=JSON.parse(t)}catch{}
console.log(path||'home',res.status,t.length,q?.rows?.length||q?.sectors?.length||q?.values?.length||q?.data?.length||t.slice(0,65))}catch(e){console.log(path,e.message)}
}))
