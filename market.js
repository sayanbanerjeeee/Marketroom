import listings from './stocks.json' with {type:'json'}
export const directory=listings
export const assets=[
 ['NIFTY 50','NSE',24836.75,186.45],
 ['SENSEX','BSE',81573.48,482.86],
 ['BANK NIFTY','NSE',53842.15,-168.35],
 ['NIFTY IT','NSE',38462.30,434.65],
 ['RELIANCE','Reliance Industries',1487.65,18.45,'R','#c69337'],
 ['TCS','Tata Consultancy Services',3542.8,-21.3,'tcs','#503b99'],
 ['HDFCBANK','HDFC Bank',1726.45,14.25,'▣','#17458a'],
 ['INFY','Infosys',1583.20,24.95,'Infy','#0476ae'],
 ['ICICIBANK','ICICI Bank',1394.15,-7.45,'i','#bc4717'],
 ['SBIN','State Bank of India',812.6,9.6,'●','#008acc'],
 ['ITC','ITC Limited',432.5,-2.4,'ITC','#194295'],
 ['WIPRO','Wipro',264.35,2.85,'W','#6d3699'],
 ['BHARTIARTL','Bharti Airtel',1904.1,22.7,'a','#d61931'],
 ['MARUTI','Maruti Suzuki',12905.8,-94,'M','#2757b7'],
 ['AXISBANK','Axis Bank',1185.2,4.95,'A','#971843'],
 ['LT','Larsen & Toubro',3618.7,32.5,'LT','#00658b']
].map(([symbol,name,price,change,mark,color],id)=>({symbol,name,price,change,mark,color,id}))
for(const [i,row] of listings.entries.entries()){
 const id=i+4,base=assets[id],price=base?.price??row.close??100
 const info={...row,id,sme:['SM','ST','SZ','M','MT','MS','TS'].includes(row.group),daily:row.prev?(row.close/row.prev-1)*100:null}
 assets[id]={...info,price,change:base?.change??(row.prev?price-row.prev:price*.005),mark:base?.mark??row.symbol[0],color:base?.color??['#4f5381','#347260','#A4652A','#814366','#296980'][id%5]}
}
export const periods=['1D','1W','1M','3M','6M','1Y']
export const fmt=n=>n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
export function series(a,p=0){
 let seed=133+a.id*89+p*9
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const start=p?a.price*(1-(rand()-.32)*[0,.05,.09,.14,.21,.32][p]):a.price-a.change
 const diff=a.price-start, scale=Math.max(Math.abs(diff),a.price*[.006,.017,.035,.06,.09,.12][p])
 const anchors=!a.id&&!p?[0,.16,.08,.23,.19,.33,.05,-.08,.04,-.15,.09,.11,.38,.29,.46,.4,.53,.49,.7,.62,.82,.97,.87,.94,.78,.81,.68,.74,.57,.66,.64,.86,.82,1.02,.96,1.1,.97,1]:
 Array.from({length:38},(_,i)=>i*diff/37/scale+(!i||i===37?0:(rand()-.5)*.32+Math.sin(i*.34+a.id)*.24*Math.sin(i*Math.PI/37)+Math.sin(i*.71-a.id)*.09))
 let noise=0
 return Array.from({length:297},(_,i)=>{
  let j=Math.floor(i/8),t=i%8/8
  noise=noise*.64+(rand()-.5)*.103
  return i===296?a.price:i===0?start:start+scale*(anchors[j]*(1-t)+anchors[j+1]*t+noise)
 })
}
export function signals(v){
 const avg=v.slice(-20).reduce((s,x)=>s+x,0)/20
 let g=0,l=0
 for(let i=1;i<v.length;i++){
  let d=v[i]-v[i-1],k=Math.min(i,14)
  g=(g*(k-1)+Math.max(d,0))/k
  l=(l*(k-1)+Math.max(-d,0))/k
 }
 return {avg,rsi:g+l?100*g/(g+l):50,low:Math.min(...v.slice(-40)),high:Math.max(...v.slice(-40))}
}
export function size(c,r,e,s,t,f,cap=20){
 const cost=e*f/100, risk=e-s+cost, gain=t-e-cost
 const qty=Math.min(Math.floor(c*r/100/risk),Math.floor(c*cap/100/e),Math.floor(c/(e+cost)))
 return {qty,loss:qty*risk,gain:qty*gain,ratio:gain/risk}
}


