import {writeFileSync} from 'node:fs'
const data={}
for(let i=0;i<16;i+=4)await Promise.all([i,i+1,i+2,i+3].map(async id=>{
 const q=await fetch('http://127.0.0.1:5190/api/market?id='+id+'&p=0').then(r=>r.json())
 if(!q?.rows?.length)return
 data[id]={...q,stale:true,snapshot:true,rows:q.rows.map(([t,...v])=>[t,...v.map(n=>n==null?n:Math.round(n*100)/100)])}
}))
if(Object.keys(data).length>=4)writeFileSync('intraday.json',JSON.stringify(data))
console.log('Intraday snapshots:',Object.keys(data).length)
