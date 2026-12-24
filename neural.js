import {day} from './opening-engine.js'

// Seven scale-independent inputs, fifteen tanh units, one linear gap estimate.
// Each hidden row ends in a bias. Output weights start at 120.
export const labels=['Open','Close','High','Low','Mean','Volume','Return']
export const definitions=['Open vs prior close','Close vs 20-day mean','High vs prior close','Low vs prior close','5-day vs 20-day mean','Log volume relative to 20-day mean','One-day close return']
function features(rows,i){
 const [,o,h,l,c,v]=rows[i],prev=rows[i-1][4]
 let fast=0,slow=0,volume=0
 for(let k=0;k<20;k++){
  slow+=rows[i-k][4]/20
  if(k<5)fast+=rows[i-k][4]/5
  volume+=(rows[i-k][5]||0)/20
 }
 return [o/prev-1,c/slow-1,h/prev-1,l/prev-1,fast/slow-1,Math.log((1+(v||0))/(1+volume)),c/prev-1]
}
function fit(data){
 const mean=Array(7).fill(0),scale=mean.slice()
 for(const d of data)d.x.forEach((v,i)=>mean[i]+=v/data.length)
 for(const d of data)d.x.forEach((v,i)=>scale[i]+=(v-mean[i])**2/data.length)
 const normalize=x=>x.map((v,i)=>Math.max(-5,Math.min(5,(v-mean[i])/(Math.sqrt(scale[i])||1))))
 const train=data.map(d=>({...d,x:normalize(d.x)}))
 let seed=319,step=0
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const w=Float64Array.from({length:136},(_,i)=>i===135||i<120&&i%8===7?0:(rand()-.5)*.56)
 const g=new Float64Array(136),m=g.slice(),v=g.slice(),h=new Float64Array(15)
 function forward(x){
  let y=w[135]
  for(let j=0;j<15;j++){
   let a=w[j*8+7]
   for(let k=0;k<7;k++)a+=x[k]*w[j*8+k]
   h[j]=Math.tanh(a)
   y+=w[120+j]*h[j]
  }
  return y
 }
 for(let epoch=0;epoch<12;epoch++){
  for(let i=train.length-1;i>0;i--){
   const j=Math.floor(rand()*(i+1))
   ;[train[i],train[j]]=[train[j],train[i]]
  }
  for(let i=0;i<train.length;i+=32){
   g.fill(0)
   const size=Math.min(32,train.length-i)
   for(let t=i;t<i+size;t++){
    const {x,y}=train[t]
    const delta=Math.max(-1,Math.min(1,forward(x)-y))/size // Huber loss
    g[135]+=delta
    for(let j=0;j<15;j++){
     g[120+j]+=delta*h[j]
     const d=delta*w[120+j]*(1-h[j]**2)
     g[8*j+7]+=d
     for(let k=0;k<7;k++)g[8*j+k]+=d*x[k]
    }
   }
   step++
   const rate=.004*Math.sqrt(1-.999**step)/(1-.9**step)
   for(let k=0;k<w.length;k++){
    m[k]=.9*m[k]+.1*g[k]
    v[k]=.999*v[k]+.001*g[k]**2
    w[k]-=rate*m[k]/(Math.sqrt(v[k])+1e-8)
   }
  }
 }
 return x=>{
  const inputs=normalize(x),gap=forward(inputs)
  return {inputs,gap,hidden:[...h],weights:[...w]}
 }
}
export function estimate(rows){
 if(rows.length<201)return null
 const data=[]
 for(let i=Math.max(19,rows.length-801);i<rows.length-1;i++){
  const close=rows[i][4],next=rows[i+1]
  data.push({x:features(rows,i),date:day(next[0]),close,actual:next[1],y:100*(next[1]/close-1)})
 }
 // The frozen test model never sees the last 60 labels or their scaling statistics.
 const test=fit(data.slice(0,-60))
 const checks=data.slice(-60).map(d=>({...d,pred:test(d.x).gap}))
 const mae=checks.reduce((s,d)=>s+Math.abs(d.pred-d.y),0)/60
 const base=checks.reduce((s,d)=>s+Math.abs(d.y),0)/60
 const model=fit(data)(features(rows,rows.length-1))
 return {...model,price:rows.at(-1)[4]*(1+model.gap/100),checks,mae,base,n:data.length}
}

export function trajectories(r){
 const byDate=new Map(r.comparisons.map(x=>[x.id+'/'+x.asof,x]))
 let seed=871
 return r.samples.map(x=>{
  const prices=[r.anchor.close]
  let close=prices[0]
  for(let i=0;i<10;i++){
   const d=x.outcome,open=close*(1+d.gap/100)
   prices.push(open)
   close=open*(1+d.end/100)
   x=byDate.get(x.id+'/'+d.date)??r.nearest[Math.floor((seed=seed*16807%2147483647)/2147483647*r.nearest.length)]
  }
  return prices
 })
}
