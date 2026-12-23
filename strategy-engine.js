// Long-only cash equity simulator. Trading rules consume completed bars only.
export const presets={
  trend:{label:'Moving averages',a:12,b:36,inputs:['Fast days','Slow days']},
  breakout:{label:'Channel breakout',a:20,b:10,inputs:['Entry days','Exit days']},
  reversal:{label:'RSI reversal',a:32,b:65,inputs:['Buy below','Sell above']}
}
export const defaults={rule:'trend',a:12,b:36,capital:100000,percent:95,stop:6,take:15,fee:0.15,years:3,volume:false,trend:false}
export const day=t=>new Date((t+19800)*1000).toISOString().slice(0,10)

export function simulate(rows,benchmark,cfg=defaults){
 const {rule,a,b,capital,percent,stop,take,fee,years,volume,trend}=cfg
 if(!presets[rule]||!(capital>=1&&percent>0&&percent<=100&&stop>0&&stop<100&&take>0&&fee>=0&&fee<100&&a>0&&b>0&&years>0))throw Error('Check your rule settings.')
 if(rule!=='breakout'&&a>=b)throw Error('The first rule value must be smaller than the second.')
 if(rule==='reversal'&&b>100)throw Error('RSI thresholds must be at most 100.')
 if(rows.length<2)throw Error('Not enough daily prices.')
 const last=rows.at(-1)[0]
 const start=rows.findIndex(r=>r[0]>=last-years*365.25*86400)
 const warm=Math.max(rule==='reversal'?14:rule==='breakout'?Math.max(a,b):b-1,trend?99:0,volume?20:0)
 if(rows.length<=warm+1)throw Error('Shorten your lookback or choose a stock with more history.')
 if(volume&&!rows.some(r=>r[5]>0))throw Error('This series lacks volume data. Turn off the volume filter.')
 const close=rows.map(r=>r[4])
 const mean=(i,n)=>close.slice(i+1-n,i+1).reduce((s,x)=>s+x,0)/n
 let gain=0,loss=0
 const rsi=close.map((v,i)=>{
  if(!i)return 50
  const k=Math.min(i,14),d=v-close[i-1]
  gain+=(Math.max(0,d)-gain)/k
  loss+=(Math.max(0,-d)-loss)/k
  return gain+loss?100*gain/(gain+loss):50
 })
 function signal(i){
  if(i<warm)return 0
  let buy,sell
  if(rule==='trend'){
   const spread=mean(i,a)-mean(i,b)
   buy=spread>0;sell=spread<0
  }else if(rule==='breakout'){
   buy=close[i]>Math.max(...rows.slice(i-a,i).map(x=>x[2]))
   sell=close[i]<Math.min(...rows.slice(i-b,i).map(x=>x[3]))
  }else{
   buy=rsi[i]<a;sell=rsi[i]>b
  }
  if(sell)return -1
  if(trend&&close[i]<=mean(i,100))return 0
  if(volume&&!(rows[i][5]>rows.slice(i-20,i).reduce((v,r)=>v+r[5],0)/20))return 0
  return buy?1:0
 }
 const aligned=new Map(benchmark.map(r=>[day(r[0]),r[4]]))
 const trades=[],curve=[],returns=[]
 let cash=capital,peak=capital,drawdown=0,position=null,fees=0,exposure=0
 const charge=fee/100
 const benchStart=aligned.get(day(rows[start][0]))
 for(let i=start;i<rows.length;i++){
  const [timestamp,open,high,low,price]=rows[i]
  const date=day(timestamp)
  const action=signal(i-1)
  if(!position&&action===1){
   const qty=Math.floor((cash*percent/100)/(open*(1+charge)))
   if(qty>0){
    const cost=qty*open*(1+charge)
    cash-=cost;fees+=qty*open*charge
    position={date,qty,entry:open,cost}
   }
  }
  if(position){
   const {entry,qty,cost}=position
   const floor=entry*(1-stop/100),ceiling=entry*(1+take/100)
   let exit,reason
   if(open<=floor){exit=open;reason='Gap stop'}
   else if(open>=ceiling){exit=open;reason='Gap target'}
   else if(action===-1){exit=open;reason='Signal'}
   else if(low<=floor){exit=floor;reason='Stop'}
   else if(high>=ceiling){exit=ceiling;reason='Target'}
   if(exit!=null){
    const proceeds=exit*qty*(1-charge)
    cash+=proceeds;fees+=exit*qty*charge
    trades.push({...position,closed:date,exit,reason,pnl:proceeds-cost})
    position=null
   }
  }
  if(position)exposure++
  const value=cash+(position?.qty||0)*price
  const prev=curve.at(-1)?.value??capital
  returns.push(value/prev-1)
  peak=Math.max(peak,value)
  const dd=value/peak-1
  drawdown=Math.min(drawdown,dd)
  const bench=aligned.get(date)
  curve.push({date,value,pct:value/capital-1,dd,hold:price/close[start]-1,benchmark:benchStart&&bench?bench/benchStart-1:null})
 }
 const final=curve.at(-1)
 const elapsed=(last-rows[start][0])/(365.25*86400)
 const avg=returns.reduce((a,b)=>a+b,0)/returns.length
 const sd=Math.sqrt(returns.reduce((s,x)=>s+(x-avg)**2,0)/Math.max(1,returns.length-1))
 return {trades,curve,position,fees,drawdown,exposure:exposure/curve.length,sharpe:sd?avg/sd*Math.sqrt(252):null,
  win:trades.length?trades.filter(t=>t.pnl>0).length/trades.length:null,
  cagr:elapsed>=1?(final.value/capital)**(1/elapsed)-1:null,final,warmup:Math.max(0,warm+1-start)}
}

export function sample(id){
 let seed=1234+id
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const rows=[]
 let price=200+rand()*1000
 for(let d=0;d<1825;d++){
  const t=Date.UTC(2021,0,1)+86400000*d
  if([0,6].includes(new Date(t).getUTCDay()))continue
  const open=price*(.994+rand()*.012)
  price=open*(.981+rand()*.039+Math.sin(d/25+id)*.003)
  rows.push([t/1000,open,Math.max(price,open)*(1+rand()*.01),Math.min(price,open)*(1-rand()*.01),price,Math.round(rand()*1000000)])
 }
 return rows
}
