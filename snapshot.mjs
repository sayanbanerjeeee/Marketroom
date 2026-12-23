import {writeFileSync} from 'node:fs'
const snapshot={}
for(let i=0;i<16;i+=4)await Promise.all([i,i+1,i+2,i+3].map(async id=>{
 const q=await fetch('http://127.0.0.1:5190/api/market?id='+id+'&p=6').then(r=>r.json())
 if(!q?.rows?.length)throw Error('Missing '+id)
 snapshot[id]=q.rows.map(([t,...v])=>[t,...v.map(n=>Math.round(n*100)/100)])
 console.log(id,q.rows.length,new Date(q.rows.at(-1)[0]*1000))
}))
writeFileSync('opening-snapshot.json',JSON.stringify(snapshot))
