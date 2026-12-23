// The feature for an Indian close on D uses only the US close labelled D.
// It is unavailable before D 22:00 UTC. Never substitute a later US bar.
export function overnight(own,usValues,now=Date.now()){
 const moves=new Map()
 for(let i=1;i<usValues.length;i++){
  const [d,p]=usValues[i],prior=usValues[i-1][1]
  if(Date.parse(d+'T22:00:00Z')<=now&&p>0&&prior>0)moves.set(d,100*(p/prior-1))
 }
 const train=[],tests=[]
 let current=null
 for(const row of own){
  const x=moves.get(row.asof)
  if(!Number.isFinite(x))continue
  const outcome=row.outcome
  if(outcome&&outcome.date<=row.asof)continue
  if(train.length>=252){
   let sx=0,sy=0,sxy=0,sxx=0
   for(const t of train){sx+=t.x;sy+=t.y;sxy+=t.x*t.y;sxx+=t.x*t.x}
   const beta=(sxy-sx*sy/train.length)/(sxx-sx*sx/train.length||1)
   const intercept=(sy-beta*sx)/train.length
   const estimate=intercept+beta*x
   const forecast={asof:row.asof,x,beta,intercept,estimate,price:row.close*(1+estimate/100)}
   if(outcome)tests.push({...forecast,date:outcome.date,actual:outcome.gap,error:Math.abs(outcome.gap-estimate),base:Math.abs(outcome.gap)})
   else current=forecast
  }
  if(outcome){train.push({x,y:outcome.gap});if(train.length>252)train.shift()}
 }
 return {tests,current}
}
export function stats(tests){
 const n=tests.length
 if(!n)return null
 const mean=fn=>tests.reduce((s,t)=>s+fn(t),0)/n
 return {n,error:mean(t=>t.error),baseline:mean(t=>t.base),direction:100*mean(t=>Number(Math.sign(t.estimate)===Math.sign(t.actual)))}
}
