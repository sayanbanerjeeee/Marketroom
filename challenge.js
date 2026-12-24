import snapshot from './opening-snapshot.json' with {type:'json'}
import {day} from './opening-engine.js'
import {assets} from './market.js'

export function challenge(date,round){
 const seed=Number(date.replaceAll('-',''))+round*127
 const id=4+seed%12,rows=snapshot[id]
 let start=(seed*7919)%(rows.length-126)
 for(let i=0;i<rows.length-126&&rows[start+120][4]===rows[start+126][4];i++)start=(start+1)%(rows.length-126)
 const bars=rows.slice(start,start+127)
 return {prices:bars.map(r=>r[4]),symbol:assets[id].symbol,from:day(bars[120][0]),to:day(bars[126][0])}
}
