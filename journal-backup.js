import {assets} from './market.js'
import {defaults} from './opening-engine.js'
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
export function validateBackup(data){
 if(data?.format!=='marketroom.journal.1'||!Array.isArray(data.records)||data.records.length>2500)throw Error('Choose a Marketroom journal backup with up to 2,500 records.')
 const index=new Map(assets.map(a=>[a.symbol,a.id]))
 return data.records.map((r,i)=>{
 const reject=()=>{throw Error('Invalid or unknown trade in row '+(i+1)+'. Nothing was imported.')}
 if(!r||typeof r.id!=='string'||!/^[a-f0-9-]{36}$/.test(r.id)||!index.has(r.symbol)||!date(r.date)||!Number.isSafeInteger(r.qty)||!valid(r.qty,0,1e11)||!valid(r.entry,.000001,1e10)||!valid(r.fees,0,1e12)||typeof r.notes!=='string'||r.notes.length>1500)reject()
 const row={id:r.id,asset:index.get(r.symbol),date:r.date,qty:r.qty,entry:r.entry,fees:r.fees,notes:r.notes}
 if(r.model===true){
  if(!['Wait','Conditional long'].includes(r.decision)||!valid(r.expected,-1e5,1e5)||!valid(r.win,0,100)||typeof r.replay!=='boolean'||!r.cfg)reject()
  const cfg=Object.fromEntries(Object.keys(defaults).map(k=>[k,r.cfg[k]]))
  if([1000,10000].includes(r.cfg.draws))cfg.draws=r.cfg.draws
  if(!valid(cfg.cash,1,1e9)||!valid(cfg.risk,.01,100)||!valid(cfg.stop,.01,50)||!valid(cfg.target,.01,100)||!valid(cfg.cost,0,20)||!valid(cfg.limit,.01,50))reject()
  return {...row,model:true,savedAt:valid(r.savedAt,1,Date.now())?r.savedAt:undefined,exercise:r.exercise===true,overnight:valid(r.overnight,0,1e10)?r.overnight:undefined,ref:r.symbol+'-'+r.date+'-'+JSON.stringify(cfg),close:valid(r.close,.000001,1e10)?r.close:undefined,status:'Plan',decision:r.decision,cfg,expected:r.expected,win:r.win,replay:r.replay}
 }
 if(row.asset<4||!['Manual','Paper'].includes(r.kind)||!row.qty||row.qty>1e8||r.exit!=null&&(!valid(r.exit,.01,1e8)||!date(r.end)||r.end<r.date))reject()
 if(r.stop!=null&&(!valid(r.stop,.01,1e8)||r.stop>=r.entry)||r.target!=null&&(!valid(r.target,.01,1e8)||r.target<=r.entry))reject()
 return {...row,stop:r.stop||null,target:r.target||null,watch:false,kind:r.kind,status:r.exit?'Closed':'Open',end:r.exit?r.end:null,exit:r.exit||null}
 })
}
export function backupControls(root,read,save,repaint){
 const box=document.createElement('details');box.className='panel backupPanel'
 box.innerHTML='<summary>Backup and restore</summary><p>Download a private copy of the entire journal, including plans and notes. Restore it in another browser. Existing records are kept. Duplicate IDs are skipped. Restore does not activate price alerts.</p><div class="row"><button>Download backup</button><label>Restore backup <input type="file" accept="application/json,.json"></label></div><p role="status"></p>'
 root.append(box)
 const input=box.querySelector('input'),status=box.querySelector('[role=status]')
 box.querySelector('button').onclick=()=>{
 const records=read().map(r=>({...r,symbol:assets[r.asset].symbol}))
 const blob=new Blob([JSON.stringify({format:'marketroom.journal.1',records},null,2)],{type:'application/json'})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download='marketroom-journal-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 input.onchange=async()=>{
 const file=input.files[0];if(!file)return
 try{
 if(file.size>1800000)throw Error('Choose a backup smaller than 1.8 MB.')
 const data=validateBackup(JSON.parse(await file.text()))
 const existing=read(),ids=new Set(existing.map(x=>x.id)),refs=new Set(existing.map(x=>x.ref).filter(Boolean))
 const fresh=data.filter(x=>{if(ids.has(x.id)||x.ref&&refs.has(x.ref))return false;ids.add(x.id);if(x.ref)refs.add(x.ref);return true})
 if(!fresh.length){status.textContent='No new records.';return}
 const merged=[...fresh,...existing]
 if(merged.length>2500||JSON.stringify(merged).length>1350000)throw Error('The merged journal would exceed the workspace limit.')
 if(!confirm('Add '+fresh.length+' new records to this journal?'))return
 save(merged);repaint();status.textContent=fresh.length+' entries restored.'
 }catch(e){status.textContent=e instanceof SyntaxError?'Choose a valid JSON backup.':e.message}
 finally{input.value=''}
 }
}
