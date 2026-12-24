import assert from 'node:assert/strict'
import {estimate,trajectories} from './neural.js'
import {observations,defaults,simulateOpening} from './opening-engine.js'
import snapshot from './opening-snapshot.json' with {type:'json'}
const rows=snapshot[4].slice(0,-5)
const m=estimate(rows)
assert.equal(estimate(rows.slice(0,200)),null)
assert.equal(m.checks.length,60)
assert.equal(m.weights.length,136)
assert(m.weights.every(Number.isFinite))
assert.deepEqual(m,estimate(rows))
const changed=structuredClone(rows)
changed.at(-1)[1]*=1.01
const altered=estimate(changed)
assert.deepEqual(altered.checks.map(d=>d.pred),m.checks.map(d=>d.pred))
assert.notDeepEqual(altered.weights,m.weights)
assert.equal(m.mae,m.checks.reduce((s,d)=>s+Math.abs(d.pred-d.y),0)/60)
const history=n=>Object.fromEntries(Object.entries(snapshot).filter(([id])=>+id>=4).map(([id,v])=>[id,observations(v.slice(0,v.length-n),+id)]))
const cfg={...defaults,draws:1000}
const r=simulateOpening(history(0),4,cfg,5),paths=trajectories(r)
assert.equal(paths.length,1000)
assert.deepEqual(paths,trajectories(simulateOpening(history(5),4,cfg,0)))
assert(paths.every((p,i)=>p.length===11&&p.every(Number.isFinite)&&p[1]===r.anchor.close*(1+r.samples[i].outcome.gap/100)))
assert.equal(paths.map(p=>p[1]).sort((a,b)=>a-b)[500],r.entry)
console.log('Neural holdout, refit, replay cutoff and 1,000 path checks passed')
