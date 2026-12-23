import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {assets} from './market.js'
import snapshot from './opening-snapshot.json' with {type:'json'}
import {completed,observations,simulateOpening,defaults} from './opening-engine.js'
const series=Object.fromEntries(Object.entries(snapshot).filter(([i])=>i>=4&&i<=15).map(([i,v])=>[i,observations(completed(v),Number(i))]))
const results=[],stats=[]
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
const fixed=v=>v.toFixed(3)
const describe=(label,data)=>{
 const mae=mean(data.map(c=>Math.abs(c.gap-c.estimate))),flat=mean(data.map(c=>Math.abs(c.gap)))
 const coverage=mean(data.map(c=>Number(c.gap>=c.lo&&c.gap<=c.hi)))*100
 const better=data.filter(c=>Math.abs(c.gap-c.estimate)<Math.abs(c.gap)).length
 const filled=data.filter(c=>c.eligible&&c.actual!=null)
 return '| '+[label,data.length,fixed(mae),fixed(flat),fixed(mae-flat),coverage.toFixed(1)+'%',better,filled.length,filled.length?fixed(mean(filled.map(x=>x.actual)))+'%':'—'].join(' | ')+' |'
}
for(let id=4;id<16;id++){
 const name=assets[id].symbol,observed=[]
 for(let offset=0;offset<300;offset+=60){
 const {checks,nearest,anchor,count}=simulateOpening(series,id,defaults,offset)
 assert.equal(count,10000)
 assert(nearest.every(x=>x.outcome.date<=anchor.asof))
 assert.equal(checks.length,60)
 observed.push(...checks.map(t=>({...t,name})))
 }
 observed.sort((a,b)=>a.date.localeCompare(b.date))
 assert.equal(new Set(observed.map(x=>x.date)).size,300)
 stats.push(describe(name,observed))
 results.push(...observed)
}
const dates=[...new Set(results.map(x=>x.date))].sort()
const rows=[['symbol','date','median_gap_pct','actual_gap_pct','low_gap_pct','high_gap_pct','model_error_pp','unchanged_error_pp','passes_initial_filters','net_if_filled_pct'],...results.map(c=>[c.name,c.date,c.estimate,c.gap,c.lo,c.hi,Math.abs(c.gap-c.estimate),Math.abs(c.gap),Number(c.eligible),c.actual??''])]
writeFileSync('opening-audit.csv',rows.map(r=>r.join(',')).join('\n'))
const overall=describe('All stock sessions',results)
const tableRows=[...stats,overall].map(s=>s.split('|').slice(1,-1).map((x,i)=>[1,6,7].includes(i)?Number(x):x.trim()))
writeFileSync('opening-audit.json',JSON.stringify({first:dates[0],last:dates.at(-1),dates:dates.length,rows:tableRows}))
const report=`# Opening Lab · Historical forecast audit

The frozen Yahoo Finance snapshot covers ${results.length.toLocaleString('en-IN')} scored stock sessions across ${dates.length} trading dates, from ${dates[0]} through ${dates.at(-1)}. Each stock contributes its latest 300 completed openings. Each origin compares the latest 10,000 eligible stock sessions in the 12-name basket. The forecast uses the median of the 250 closest earlier observations, before the interactive resampling step.

The table measures the raw opening estimate and the first-stage trading filter separately. Mean absolute errors and their difference are in percentage points. A negative difference favours the model. Coverage counts actual gaps inside the model’s 10th-to-90th percentile range. Wins count forecasts with strictly lower error than an unchanged open. Ties do not count as wins.

| Stock | Tests | Model error | Flat error | Difference | Coverage | Wins | Filter fills | Mean net per fill |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${stats.join('\n')}
${overall}

## Interpretation

A forecast can have low error while missing profitable trades. The unchanged benchmark assumes a zero opening gap. A share with small typical gaps may be difficult to improve upon. Market-wide events affect several names on the same day, so the observations are correlated. The fixed basket introduces selection bias.

Filter fills use the default 1% absolute gap cap, 1% stop, 1.8% target and 0.12% round-trip cost. A session qualifies if at least half of its nearest historical observations would fill, at least half of those fills would profit, and the mean net return would exceed 0.10%. A same-day stop and target tie is treated as a stop. The final live paper rule also checks the last 60 sessions and available capital. Filter statistics alone cannot establish a tradable edge. No thresholds were tuned on these results.

[Row-level data](opening-audit.csv) · [Simulation guide](OPENING-LAB.md)

Reproduce with \`node audit-opening.mjs\` using the bundled snapshot. The CSV includes hypothetical net returns even when the initial filters fail. Use the filter column when grouping qualifying fills. A missing net value means the observed gap was outside the limit.
`
writeFileSync('OPENING-AUDIT.md',report)
console.log(dates[0],dates.at(-1),overall)
