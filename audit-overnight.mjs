import {readFileSync,writeFileSync} from 'node:fs'
import {assets} from './market.js'
import {observations,completed} from './opening-engine.js'
import {overnight,stats} from './overnight-model.js'
import {loadUS} from './us-feed.js'
import snapshot from './opening-snapshot.json' with {type:'json'}
import assert from 'node:assert/strict'
if(process.argv.includes('--update'))writeFileSync('us-close.json',JSON.stringify((await loadUS()).values))
const us=JSON.parse(readFileSync('us-close.json','utf8'))
const all=[],rows=[],csv=[['instrument','Indian reference close','US move %','Indian next date','estimate %','gap %','model error pp','baseline error pp']]
const format=(name,tests)=>{
 const m=stats(tests)
 return '| '+[name,m.n,m.error.toFixed(3),m.baseline.toFixed(3),(m.error-m.baseline).toFixed(3),m.direction.toFixed(1)+'%'].join(' | ')+' |'
}
for(let i=0;i<16;i++){
 const own=observations(completed(snapshot[i]),i)
 const result=overnight(own,us)
 const tests=result.tests.slice(-300)
 const test=tests[150],j=own.findIndex(x=>x.asof===test.asof)
 const truncated=own.slice(0,j+1)
 truncated[j]={...truncated[j],outcome:null}
 const ready=Date.parse(test.asof+'T22:00:00Z')
 assert.equal(overnight(truncated,us,ready-1000).current,null)
 assert.equal(overnight(truncated,us,ready).current.estimate,test.estimate)
 assert(tests.every(t=>t.date>t.asof))
 if(i>=4)all.push(...tests)
 rows.push(format(assets[i].symbol,tests))
 for(const t of tests)csv.push([assets[i].symbol,t.asof,t.x,t.date,t.estimate,t.actual,t.error,t.base])
}
const total=format('12 equities only',all)
const text=`# Overnight comparison

This retrospective check uses one US input, the S&P 500 daily percentage return for the calendar date of the Indian reference close. That input is withheld until 22:00 UTC on the US trading date. The following available Indian opening gap is the target. No later US session is substituted when there is no US bar for a date.

For each eligible observation a linear model with an intercept uses the previous 252 matched outcomes. After making that estimate, the actual outcome joins the rolling training set. This audit scores the latest 300 matched origins per instrument. Their dates differ from the Opening Lab audit because of exchange holidays. The two audits should each be compared with their own unchanged-open baseline.

| Instrument | Tests | Mean error | Flat error | Difference | Direction match |
| --- | ---: | ---: | ---: | ---: | ---: |
${rows.join('\n')}
${total}

Mean absolute errors are in percentage points. Negative differences favour the overnight model. Direction match counts identical signs, with zero counted separately. Index results are separate from the aggregate. Observations share market days and are not independent. Data are historical Yahoo Finance snapshots, subject to missing observations, revisions and corporate actions. These results are retrospective and do not measure an executable trading profit. The model was explored after reviewing the first simulation audit. Fresh forward observations are needed for independent validation.

[Detailed rows](overnight-audit.csv)
`
writeFileSync('OVERNIGHT-AUDIT.md',text)
writeFileSync('overnight-audit.csv',csv.map(a=>a.join(',')).join('\n'))
console.log(rows[0],total)
