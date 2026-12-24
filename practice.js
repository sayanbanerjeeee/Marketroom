import {online,fetchQuote,stamp,lag} from './quotes.js'
import {storage as localStorage} from './account.js'
import {filterPicker} from './directory.js'
import {check,limits} from './trader-core.js'
const initialCash = 10000000 // paise
const key = 'paper-trades-v1'
const format = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'})
const money = value => format.format(value / 100)
const pnl = value => `<span class="${value < 0 ? 'down' : 'up'}">${value > 0 ? '+' : ''}${money(value)}</span>`
function equity(history,step,updated){
 const data=history.slice(-80)
 const lo=Math.min(...data,initialCash),hi=Math.max(...data,initialCash)
 const y=value=>hi===lo?54:102-96*(value-lo)/(hi-lo)
 const path=data.map((n,i)=>(i*600/Math.max(data.length-1,1))+','+y(n)).join(' ')
 const color=data.at(-1)>=initialCash?'var(--green)':'var(--red)'
 return `<div class="equity ${updated?'fresh':''}"><div class="between"><h3>Portfolio value</h3><span>${money(data.at(-1))}</span></div>
 ${data.length<2?`<p>${online?'Refresh quotes':'Advance prices'} to start tracking portfolio changes.</p>`:`<svg viewBox="0 0 600 110" role="img" aria-label="Portfolio value by price step" preserveAspectRatio="none">
 <defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".3"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
 <path stroke="#666870" stroke-dasharray="4 5" d="M0 ${y(initialCash)}h600"/><polygon points="0,110 ${path} 600,110" fill="url(#fill)"/><polyline points="${path}" stroke="${color}" stroke-linejoin="round" stroke-width="2" vector-effect="non-scaling-stroke" fill="none"/></svg>
 <div class="between"><span>Step ${step-data.length+1}</span><span>Baseline ₹1,00,000</span><span>Step ${step}</span></div>`}
 </div>`
}
function exportTrades(trades,stocks){
 const rows=[['Step','Stock','Side','Quantity','Price INR','Realised P&L INR','Quote UTC'],...trades.slice().reverse().map(t=>[Number(t.step),stocks.find(s=>s.symbol===t.symbol)?.symbol||'',t.buy?'Buy':'Sell',Number(t.qty),(t.price/100).toFixed(2),t.buy?'':(t.gain/100).toFixed(2),t.at?new Date(t.at*1000).toISOString():''])]
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv'}))
 link.download='Marketroom-paper-trades.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1500)
}
let memory

export function practice(root, stocks, initialIndex = 0, proposal=0) {
  const fresh = () => ({
    cash: initialCash, history:[initialCash], step: 0, trades: [],
    book: Object.fromEntries(stocks.slice(0,12).map(s => [s.symbol, {price: Math.round(s.price * 100), qty: 0, cost: 0}]))
  })
  let state = memory || fresh()
  let snapshot=localStorage.getItem(key)
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved?.book && Array.isArray(saved.trades)) state = saved
  } catch {}
  let selected = stocks[initialIndex] || stocks[0]
  let side = proposal<0?'Sell':'Buy', qty = Number.isSafeInteger(proposal)&&proposal?Math.abs(proposal):1
  const value=()=>state.cash+Object.values(state.book).reduce((sum,p)=>sum+p.qty*p.price,0)
  state.history??=[value()]
  const find = selector => root.querySelector(selector)
  let latest,pending=false
  const usable=q=>q&&!q.snapshot&&!q.stale&&Number.isFinite(q.price)&&q.price>=.01&&Number.isFinite(q.at)&&Date.now()/1000-q.at<5*86400
  async function refresh(){
    if(!online)return render()
    pending=true;latest=null
    render('Fetching quotes…')
    const el=find('[data-next]')
    const list=[selected,...stocks.filter(s=>s!==selected&&state.book[s.symbol]?.qty>0)]
    const quotes=await Promise.all(list.map(s=>fetchQuote(s.id)))
    if(!root.contains(el))return
    pending=false
    if(localStorage.getItem(key)!==snapshot)return render('Account changed. Reload before continuing.')
    let missing=0,changed=false
    quotes.forEach((q,i)=>{
      if(!usable(q)){missing++;return}
      const p=state.book[list[i].symbol],price=Math.round(q.price*100)
      if(p.qty&&p.price!==price)changed=true
      p.price=price;p.at=q.at
      if(!i)latest=q
    })
    if(changed){state.step++;state.history=[...state.history.slice(-79),value()]}
    save((latest?'':'Quote unavailable. Orders paused. ')+(missing?'Missing quotes retain the last portfolio marks.':'Quotes updated.'))
  }
  function save(message) {
    memory = state
    try { localStorage.setItem(key, JSON.stringify(state));snapshot=localStorage.getItem(key) }
    catch { message += ' Storage unavailable. Refreshing will clear your trades.' }
    render(message)
  }
  function render(message = '') {
    const {book, cash, step, trades} = state
    const held = stocks.filter(s => book[s.symbol]?.qty > 0)
    const total = held.reduce((sum,s) => sum + book[s.symbol].price * book[s.symbol].qty, cash)
    const {symbol} = selected
    const quote = book[symbol]??={price:Math.round(selected.price*100),qty:0,cost:0}
    root.innerHTML = `
      <section class="panel between row" style="flex-wrap:wrap;gap:20px;margin-bottom:20px">
        <div><span class="muted">Portfolio value</span><h2 style="margin:6px 0">${money(total)}</h2></div>
        <div><span class="muted">Available cash</span><h3 style="margin:6px 0">${money(cash)}</h3></div>
        <div><span class="muted">Total profit / loss</span><h3 style="margin:6px 0">${pnl(total-initialCash)}</h3></div>
        <div class="row" style="gap:12px;flex-wrap:wrap"><span class="muted">Step ${step}</span><button data-next>${online?'Refresh quotes':'Advance prices →'}</button></div>
      </section>
      <div class="grid paper">
        <form class="panel" style="display:grid;gap:16px;min-width:0;align-content:start">
          <h2>Market order</h2>
          <div class="lookup"><input type="search" aria-label="Search shares" placeholder="Search company, symbol or ISIN"><select aria-label="Stock"></select></div>
          <small>Order for ${symbol} · ${selected.venue} · ${online?(latest?lag(latest)+' · '+stamp(latest):pending?'Loading quote':'Unavailable'):'Offline simulation'}</small>
          <div class="row between"><strong>${online&&!latest?'—':money(quote.price)}</strong><span class="muted">${quote.qty} held</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            ${['Buy','Sell'].map(action => `<button type="button" data-side="${action}" aria-pressed="${action===side}" class="${action===side?'primary':''}">${action}</button>`).join('')}
          </div>
          <label>Quantity<input type="number" min="1" step="1" required style="width:100%;margin-top:8px"></label>
          <div class="row between"><span class="muted">Order value</span><strong data-value></strong></div>
          <button class="primary" type="submit">Review ${side.toLowerCase()} · ${symbol}</button>
          <a href="#desk/plan">Paper order limits ↗</a>
          <div role="status" aria-live="polite"></div>
          <small class="muted">Virtual orders fill instantly at the displayed price. Fees, taxes and slippage are excluded. No orders reach a broker.</small>
        </form>
        <section class="panel" style="min-width:0">
          <h2>Holdings</h2>
          ${held.length ? `<div style="overflow:auto"><table style="white-space:nowrap;width:100%"><thead><tr><th>Stock</th><th>Qty</th><th>Avg. cost</th><th>Price</th><th>Open P&amp;L</th></tr></thead>
            <tbody>${held.map(s => {
              const p = book[s.symbol]
              return `<tr><td><button data-select="${stocks.indexOf(s)}">${s.symbol}</button></td><td>${p.qty}</td><td>${money(p.cost/p.qty)}</td><td>${money(p.price)}</td><td>${pnl(p.qty*p.price-p.cost)}</td></tr>`
            }).join('')}</tbody></table></div>` : '<p class="muted">Buy a share with your virtual cash to see it here.</p>'}
          ${equity(state.history,step,message==='Simulated prices updated.')}
          <h3 style="margin-top:24px">Try a round trip</h3>
          <p class="muted">Write down why you expect the stock to rise and the price that would change your mind. Buy a few shares, then ${online?"refresh quotes":"advance prices"} to test your plan.</p>
          <p class="muted">${online?'Refresh to revalue holdings using the latest available quotes. Quotes can be delayed or from the previous session.':'Each step randomly moves each price by up to 3%.'} Sell some or all of your shares and compare your portfolio value with the starting ₹1,00,000.</p>
        </section>
      </div>
      <section class="panel" style="margin-top:20px">
        <div class="row between" style="flex-wrap:wrap;gap:12px"><h2>Trade history</h2><div class="row"><button data-export ${trades.length?'':'disabled'}>Export CSV</button><button data-reset>Reset account</button></div></div>
        ${trades.length ? `<div style="overflow:auto;max-height:320px"><table style="white-space:nowrap;width:100%"><thead><tr><th>Step</th><th>Stock</th><th>Side</th><th>Qty</th><th>Price</th><th>Realised P&amp;L</th></tr></thead>
          <tbody>${trades.map(t => `<tr><td>${Number(t.step)}</td><td>${stocks.find(s=>s.symbol===t.symbol)?.symbol || '—'}</td><td class="${t.buy?'up':'down'}">${t.buy?'Buy':'Sell'}</td><td>${Number(t.qty)}</td><td>${money(t.price)}</td><td>${t.buy?'—':pnl(t.gain)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No trades yet.</p>'}
      </section>`
    filterPicker(find('[type=search]'),find('select'),stocks,selected)
    find('[type=search]').addEventListener('input',()=>{const sel=find('select');sel.insertBefore(new Option('Choose a match…','',true,true),sel.firstChild);find('[type=submit]').disabled=true})
    const input=find('[type=number]'), status=find('[role=status]')
    status.textContent=message
    find('[data-next]').disabled=pending
    find('[type=submit]').disabled=online&&!latest
    if(pending)root.querySelectorAll('form input, form select, form button, [data-select], [data-reset]').forEach(el=>el.disabled=true)
    input.value=qty
    function update(){
      qty=input.valueAsNumber
      const amount=qty*quote.price
      const valid=Number.isSafeInteger(qty)&&qty>0&&Number.isSafeInteger(amount)
      find('[data-value]').textContent=valid&&(!online||latest)?money(amount):'—'
      input.setCustomValidity(!valid?'Enter a positive whole number.':side==='Buy'&&amount>cash?'Insufficient virtual cash.':side==='Sell'&&qty>quote.qty?'You can only sell shares you hold.':'')
    }
    update()
    input.oninput=()=>{status.textContent='';update()}
    find('select').onchange=e=>{if(!e.target.value)return;selected=stocks[e.target.value-4];qty=1;refresh()}
    root.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{side=b.dataset.side;render()})
    root.querySelectorAll('[data-select]').forEach(b=>b.onclick=()=>{selected=stocks[b.dataset.select];side='Sell';qty=1;refresh()})
    find('form').onsubmit=e=>{
      e.preventDefault()
      update()
      if(online&&(!usable(latest)||Date.now()-latest.fetchedAt>90000)){status.textContent='Refresh quotes to review your order.';return}
      if(!input.reportValidity())return
      const buy=side==='Buy',amount=qty*quote.price
      const blocked=check(state,symbol,qty,buy,limits())
      if(blocked){status.textContent='Blocked · '+blocked+'. Check paper order limits.';return}
      const ticket=document.createElement('dialog')
      const before=snapshot
      ticket.className='ticket'
      ticket.innerHTML=`<h2>Review paper order</h2><p>${side} ${qty} × ${symbol} at ${money(quote.price)}</p><p>Order value · ${money(amount)}<br>Cash after fill · ${money(cash+(buy?-amount:amount))}</p><small>Simulated market fill only. No brokerage order.</small><div class="row" style="margin-top:20px"><button data-cancel>Cancel</button><button class="primary" data-confirm>Confirm ${side.toLowerCase()}</button></div>`
      document.body.append(ticket)
      ticket.onclose=()=>ticket.remove()
      ticket.querySelector('[data-cancel]').onclick=()=>ticket.close()
      ticket.showModal()
      ticket.querySelector('[data-confirm]').onclick=()=>{
      ticket.close()
      if(online&&(!usable(latest)||Date.now()-latest.fetchedAt>90000)){status.textContent='Quote expired. Refresh and review again.';return}
      if(!root.contains(input)||localStorage.getItem(key)!==before||check(state,symbol,qty,buy,limits())){status.textContent='Account or limits changed. Refresh and review again.';return}
      const basis=buy?amount:Math.round(quote.cost*qty/quote.qty)
      state.cash+=buy?-amount:amount
      quote.cost+=buy?basis:-basis
      quote.qty+=buy?qty:-qty
      trades.unshift({step,symbol,buy,qty,price:quote.price,at:latest?.at,gain:amount-basis})
      const receipt=`${buy?'Bought':'Sold'} ${qty} × ${symbol} at ${money(quote.price)} each.`
      qty=1
      save(receipt)
      }
    }
    find('[data-next]').onclick=()=>{
      if(online)return refresh()
      for(const p of Object.values(book))p.price=Math.max(1,Math.round(p.price*(.97+Math.random()*.06)))
      state.step++
      state.history=[...state.history.slice(-79),value()]
      save('Simulated prices updated.')
    }
    find('[data-export]').onclick=()=>exportTrades(trades,stocks)
    find('[data-reset]').onclick=()=>{
      if(!confirm('Clear all practice trades and restore ₹1,00,000 in virtual cash?'))return
      state=fresh();side='Buy';qty=1
      latest=null;save('Practice account reset.');if(online)refresh()
    }
  }
  refresh()
}
