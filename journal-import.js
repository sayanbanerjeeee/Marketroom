import {parse} from 'csv-parse/browser/esm/sync'
import {assets,fmt} from './market.js'
import {download,today} from './journal.js'
const columns=['Symbol','Book','Date','Quantity','Entry','Fees','Exit date','Exit','Notes']
const date=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d<=today()
const number=(n,min)=>/^\d+(\.\d{1,2})?$/.test(n)&&+n>=min&&+n<=1e8
const signature=x=>JSON.stringify([x.asset,x.kind,x.date,x.qty,x.entry,x.fees,x.end||null,x.exit||null,x.notes||''])
export function parseTrades(csv,prior){
 const items=parse(csv,{bom:true,trim:true,skip_empty_lines:true})
 const header=items.shift()||[]
 if(new Set(header).size!==header.length||!columns.every(k=>header.includes(k)))throw Error('Check column names against the template.')
 if(items.length>2000)throw Error('Import up to 2,000 trades at a time.')
 const index=new Map(assets.slice(4).filter(a=>!a.inactive).map(a=>[a.symbol,a.id]))
 const keys=new Set(prior.filter(x=>!x.model).map(signature)),rows=[],errors=[]
 let duplicates=0
 for(const [i,row] of items.entries()){
 const [symbol,kind,start,qty,entry,fees,end,exit,notes]=columns.map(k=>row[header.indexOf(k)])
 const id=index.get(symbol.toUpperCase().replace(/\.NS$/,''))
 const invalid=reason=>errors.push('Row '+(i+2)+' · '+reason)
 if(id==null){invalid('Unknown symbol');continue}
 if(!['Manual','Paper'].includes(kind)){invalid('Use Manual or Paper as the book');continue}
 if(!date(start)||exit&&(!date(end)||end<start)||!exit&&end){invalid('Check entry and exit dates');continue}
 if(!number(qty,1)||!Number.isInteger(+qty)||!number(entry,.01)||exit&&!number(exit,.01)||!number(fees||'0',0)){invalid('Check quantity, prices and fees');continue}
 if(notes.length>300){invalid('Limit notes to 300 characters');continue}
 const stop=row[header.indexOf('Stop')]||'',target=row[header.indexOf('Target')]||''
 if(stop&&(!number(stop,.01)||+stop>=+entry)||target&&(!number(target,.01)||+target<=+entry)){invalid('Check optional stop and target');continue}
 const trade={stop:+stop||null,target:+target||null,id:crypto.randomUUID(),asset:id,kind,date:start,qty:+qty,entry:+entry,fees:+fees,exit:exit?+exit:null,end:end||null,status:exit?'Closed':'Open',notes}
 const key=signature(trade)
 if(keys.has(key)){duplicates++;continue}
 keys.add(key);rows.push(trade)
 }
 return {rows,duplicates,errors}
}
export function importer(root,read,save,repaint){
 const box=document.createElement('details');box.className='panel backupPanel csvPanel'
 box.innerHTML='<summary>Import trades from CSV</summary><p>Use one row per long trade. Use Manual or Paper for the book and YYYY-MM-DD for dates. Leave both exit fields blank for open positions. Include total costs in rupees and use plain numbers without currency symbols. Duplicate rows are skipped, including identical fills.</p><div class="row"><button>Download template</button><label>Choose CSV<input type="file" accept=".csv,text/csv"></label></div><div class="csvPreview" role="status"></div>'
 root.querySelector('#jMetrics').before(box)
 const input=box.querySelector('input'),preview=box.querySelector('.csvPreview')
 box.querySelector('button').onclick=()=>download('marketroom-trades-template',[[...columns,'Stop','Target']])
 input.onchange=async()=>{
 const file=input.files[0]
 preview.replaceChildren()
 if(!file)return
 try{
 if(file.size>1000000)throw Error('Choose a CSV smaller than 1 MB.')
 const csv=await file.text(),{rows,duplicates,errors}=parseTrades(csv,read())
 preview.innerHTML='<p>'+rows.length+' new · '+duplicates+' duplicates · '+errors.length+' invalid</p>'
 if(errors.length){
 const p=document.createElement('p');p.className='down'
 p.textContent=errors.slice(0,8).join(' / ')+'. Fix these errors before importing.'
 preview.append(p);return
 }
 if(!rows.length)return
 const table=document.createElement('div');table.className='scanScroll'
 table.innerHTML='<table><thead><tr><th>Stock</th><th>Book</th><th>Date</th><th>Units</th><th>Entry</th><th>Fees</th><th>Exit</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+assets[x.asset].symbol+'</td><td>'+x.kind+'</td><td>'+x.date+'</td><td>'+x.qty+'</td><td>'+fmt(x.entry)+'</td><td>'+fmt(x.fees)+'</td><td>'+(x.exit?fmt(x.exit):'Open')+'</td></tr>').join('')+'</tbody></table>'
 preview.append(table)
 const btn=document.createElement('button');btn.className='primary';btn.textContent='Import '+rows.length+' trades'
 preview.append(btn)
 btn.onclick=()=>{
 const prior=read(),newRows=parseTrades(csv,prior).rows
 if(newRows.length!==rows.length){preview.textContent='Journal changed. Select the file again.';return}
 const merged=[...newRows,...prior]
 if(merged.length>2500||JSON.stringify(merged).length>1350000){preview.textContent='The merged journal exceeds the workspace limit.';return}
 save(merged);repaint();preview.textContent=rows.length+' trades imported.'
 }
 }catch(e){preview.textContent=e.code?'Could not read the CSV. Check the template and quoting.':e.message}
 finally{input.value=''}
 }
}
