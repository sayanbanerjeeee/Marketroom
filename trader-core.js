import {storage as localStorage} from './account.js'
// Indian equity adaptation of Jake Schincariol's trader-skill. See Trader-Skill-LICENSE.txt.
export const defaults={buffer:10,cap:25,band:5,max:25000,blocked:[]}
export function limits(){return {...defaults,...JSON.parse(localStorage.getItem('desk.rules')||'{}')}}
export function account(stocks){
 const saved=JSON.parse(localStorage.getItem('paper-trades-v1')||'null')
 const state=saved||{cash:10000000,trades:[],book:{}}
 for(const a of stocks)state.book[a.symbol]??={qty:0,price:Math.round(a.price*100),cost:0}
 return state
}
export const nav=state=>Object.values(state.book).reduce((s,p)=>s+p.qty*p.price,state.cash)
export function check(state,symbol,qty,buy,rules){
 const pos=state.book[symbol]
 if(!pos||!Number.isSafeInteger(qty)||qty<1)return 'Use whole shares'
 const value=qty*pos.price,capital=nav(state)
 if(value>Math.round(rules.max*100))return 'Order limit exceeded'
 if(!buy)return qty>pos.qty?'Insufficient shares':''
 if(rules.blocked.includes(symbol))return 'Buys blocked'
 if(value+pos.qty*pos.price>Math.floor(capital*rules.cap/100))return 'Position cap exceeded'
 if(state.cash-value<Math.ceil(capital*rules.buffer/100))return 'Cash reserve breached'
 return ''
}
export function parseWeights(text,symbols){
 const weights={},unknown=[]
 for(const [i,line] of text.trim().split(/\r?\n/).entries()){
  if(!line.trim())continue
  const parts=line.split(',').map(x=>x.trim().replace(/^"|"$/g,''))
  if(!i&&/^(symbol|ticker)$/i.test(parts[0]))continue
  const key=parts[0].toUpperCase().replace(/^NSE:/,'').replace(/\.NS$/,'')
  const n=Number(parts[1]?.replace(/%$/,''))
  if(parts.length!==2||!key||!Number.isFinite(n)||n<=0||n>1e8)throw Error('Invalid symbol or weight on row '+(i+1))
  if(!symbols.includes(key)){unknown.push(key);continue}
  if(weights[key])throw Error('Repeated symbol on row '+(i+1))
  weights[key]=n
 }
 if(unknown.length)throw Error('Unsupported symbols: '+unknown.join(', ')+'. Remove them explicitly to normalise the remaining weights.')
 if(!Object.keys(weights).length)throw Error('Add at least one symbol and a positive weight.')
 return weights
}
export function balance(state,weights,rules){
 const total=nav(state),cap=Math.floor(total*rules.cap/100)
 const reserve=Math.ceil(total*rules.buffer/100)
 let active=Object.keys(weights).filter(k=>!rules.blocked.includes(k))
 const frozen=Object.entries(state.book).filter(([k,v])=>v.qty&&!active.includes(k))
 let room=Math.max(0,total-reserve-frozen.reduce((n,[,v])=>n+v.qty*v.price,0))
 const targets={}
 while(active.length){
  const sum=active.reduce((n,k)=>n+weights[k],0)
  const above=active.filter(k=>room*weights[k]/sum>cap)
  if(!above.length){for(const k of active)targets[k]=Math.floor(room*weights[k]/sum);break}
  for(const k of above){targets[k]=cap;room-=cap}
  active=active.filter(k=>!above.includes(k))
 }
 const rows=Object.entries(targets).map(([symbol,target])=>{
  const pos=state.book[symbol],current=pos.qty*pos.price,drift=(target-current)/total*100
  const delta=Math.abs(drift)>rules.band?Math.floor(target/pos.price)-pos.qty:0
  return {symbol,target,current,drift,delta,price:pos.price}
 }).sort((a,b)=>a.delta-b.delta)
 const projected=structuredClone(state)
 for(const row of rows){
  if(!row.delta)continue
  row.reason=check(projected,row.symbol,Math.abs(row.delta),row.delta>0,rules)
  if(!row.reason){
   projected.cash-=row.delta*row.price
   projected.book[row.symbol].qty+=row.delta
  }
 }
 return {rows,remaining:projected.cash,total,reserve,frozen:frozen.map(([s])=>s)}
}
export function fifo(state){
 const lots={},sales=[]
 for(const t of state.trades.slice().reverse()){
  const queue=lots[t.symbol]??=[]
  if(t.buy)queue.push({...t})
  else{
   let left=t.qty
   while(left>0&&queue.length){
    const lot=queue[0],qty=Math.min(left,lot.qty)
    sales.unshift({symbol:t.symbol,qty,bought:lot.step,sold:t.step,gain:(t.price-lot.price)*qty})
    left-=qty;lot.qty-=qty
    if(!lot.qty)queue.shift()
   }
   if(left)throw Error('Incomplete trade history')
  }
 }
 return {sales,open:Object.values(lots).flat().map(l=>({...l,gain:(state.book[l.symbol].price-l.price)*l.qty}))}
}
