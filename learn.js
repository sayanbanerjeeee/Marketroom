import {storage as localStorage} from './account.js'
const lessons = [
  {
    title: 'How Indian markets work',
    intro: 'A share gives you a small ownership stake in a company. On Indian exchanges such as NSE and BSE, buyers and sellers trade shares through brokers.',
    detail: 'Your bank account handles payments. Your trading account with a SEBI-registered broker lets you place orders. After a delivery purchase settles, your demat account holds the shares electronically.',
    example: 'Suppose you buy 5 shares at ₹200 each. You pay ₹1,000 before fees. If the price falls to ₹190, your holding is worth ₹950 even if you haven’t sold.',
    question: 'Where do the five shares sit after settlement?',
    choices: ['Trading account', 'Demat account', 'Bank account'],
    correct: 1,
    hint: 'Think about which account stores securities electronically.',
    explanation: 'The demat account records your ownership of the shares.',
    source: ['SEBI’s guide to investing', 'https://investor.sebi.gov.in/securities-trading.html']
  },
  {
    title: 'Buying and selling shares',
    intro: 'Check the stock symbol, exchange, quantity and order type before submitting a buy or sell order. The exchange matches compatible orders, giving priority to the best price and then the earliest order at that price.',
    detail: 'A market order takes available prices, which can change while you trade. A limit order sets the most you’ll pay to buy or the least you’ll accept to sell. It may fill only partly or expire unfilled.',
    example: 'You own 5 shares and set a sell limit of ₹210. The highest buyer offers ₹208. Your order waits. If a buyer takes all 5 at ₹210, the gross proceeds are ₹1,050. Check your trade confirmation for the actual fill.',
    question: 'You set a buy limit of ₹200. Which price can fill it?',
    choices: ['₹202', '₹201', '₹199'],
    correct: 2,
    hint: 'A buy limit puts a ceiling on the price you pay.',
    explanation: '₹199 is below your maximum of ₹200.',
    source: ['NSE’s trading system', 'https://www.nseindia.com/static/products-services/equity-market-trading-system']
  },
  {
    title: 'Reading a price trend',
    intro: 'Look at successive peaks and dips on the same time scale. Higher peaks and higher dips suggest an uptrend. A level where previous rallies stalled is called resistance.',
    detail: 'Before the next close, write down what would support your idea and what would weaken it. Compare the closing price with resistance and check how many shares traded. Even a strong move can reverse.',
    example: 'A share has stalled near ₹500 three times. A close above ₹500 on heavier volume supports a breakout scenario. A move above ₹500 that closes back at ₹492 suggests the breakout may have failed.',
    question: 'The price briefly hits ₹506 and closes at ₹492. What changed?',
    choices: ['The breakout looks weaker', 'A rally is certain', 'A fall is certain'],
    correct: 0,
    hint: 'Compare the close with the ₹500 level. The next move is still uncertain.',
    explanation: 'Buyers did not hold the price above resistance. The next move remains uncertain.',
    source: ['Technical analysis skill', 'https://github.com/Shubhamkumartrichy/claude-trading-skills-india/tree/main/skills/technical-analysis']
  },
  {
    title: 'Sizing a trade',
    intro: 'For a practice purchase, choose a loss budget and an exit level. Estimate the loss per share by subtracting the planned exit from the entry price and adding estimated round-trip costs.',
    detail: 'Divide the budget by the estimated loss per share and round down to whole shares. Check that you can afford the purchase. A stop order activates at its trigger, but a price gap or lack of buyers can leave you with a larger loss.',
    example: 'With a ₹500 budget, a ₹200 entry, a ₹191 stop and ₹1 in estimated costs per share, the planned loss is ₹10 per share. That gives 50 shares, requiring ₹10,000 before fees.',
    question: 'If the loss budget drops to ₹250 at the same ₹10 risk per share, how many shares fit?',
    choices: ['50 shares', '25 shares', '100 shares'],
    correct: 1,
    hint: 'Divide ₹250 by ₹10 per share.',
    explanation: '25 × ₹10 uses the full ₹250 planned loss budget.',
    source: ['Position sizing skill', 'https://github.com/Shubhamkumartrichy/claude-trading-skills-india/tree/main/skills/position-sizing']
  }
]

const key = 'learn.completed.v1'
let completed = new Set()
try {
  const stored = JSON.parse(localStorage.getItem(key))
  if (Array.isArray(stored)) completed = new Set(stored.filter(i => lessons[i]))
} catch { /* Keep in-memory progress when storage is unavailable. */ }

export function learn(root, index = 0) {
  if (!Number.isInteger(index) || !lessons[index]) index = 0
  const lesson = lessons[index]
  const buttonStyle = 'text-align:left;white-space:normal;min-height:44px;height:auto;padding:12px 15px'
  root.innerHTML = `
    <div class="grid" style="align-items:start">
      <article class="panel" style="line-height:1.7">
        <h2 tabindex="-1">${lesson.title}</h2>
        <p style="margin:16px 0">${lesson.intro}</p>
        <p style="margin:16px 0">${lesson.detail}</p>
        <p style="border-left:2px solid currentColor;padding-left:16px;margin:20px 0" class="muted">${lesson.example}</p>
        <a class="up" style="text-decoration:underline;text-underline-offset:4px" href="${lesson.source[1]}" target="_blank" rel="noopener noreferrer">${lesson.source[0]} ↗</a>
        <h3 style="margin:26px 0 14px">${lesson.question}</h3>
        <div style="display:grid;gap:8px">
          ${lesson.choices.map((choice,i)=>`<button data-answer="${i}" style="${buttonStyle}">${choice}</button>`).join('')}
        </div>
        <p role="status" style="margin-top:14px"></p>
        <div data-next></div>
      </article>
      <aside class="panel">
        <h2>Learning path</h2>
        <p class="muted" data-progress style="margin:8px 0 20px"></p>
        <div style="display:grid;gap:8px">
          ${lessons.map((item,i)=>`<button data-lesson="${i}" aria-current="${i===index?'step':'false'}" class="${i===index?'primary':''}" style="${buttonStyle}"><span></span>${item.title}</button>`).join('')}
        </div>
      </aside>
    </div>`

  function openLesson(i) {
    learn(root, i)
    root.querySelector('h2').focus({preventScroll:true})
    root.scrollIntoView({block:'start'})
  }
  const buttons = root.querySelectorAll('[data-lesson]')
  buttons.forEach((button,i)=>button.onclick = ()=>openLesson(i))
  function updateProgress() {
    root.querySelector('[data-progress]').textContent = `${completed.size} of ${lessons.length} lessons complete`
    buttons.forEach((button,i)=>button.querySelector('span').textContent = completed.has(i) ? '✓ ' : '')
  }
  updateProgress()
  const answers = root.querySelectorAll('[data-answer]')
  const feedback = root.querySelector('[role="status"]')
  answers.forEach((button,i)=>button.onclick = ()=>{
    if (i !== lesson.correct) {
      feedback.textContent = 'Try again. ' + lesson.hint
      feedback.className = 'down'
      button.disabled = true
      return
    }
    completed.add(index)
    try { localStorage.setItem(key, JSON.stringify([...completed])) } catch { /* Session only. */ }
    answers.forEach(answer=>answer.disabled = true)
    button.classList.add('up')
    feedback.textContent = 'Correct. ' + lesson.explanation
    feedback.className = 'up'
    updateProgress()
    const nextIndex = lessons.findIndex((_,i)=>i>index && !completed.has(i))
    const next = nextIndex < 0 ? lessons.findIndex((_,i)=>!completed.has(i)) : nextIndex
    const action = document.createElement('button')
    action.className = 'primary'
    action.style.marginTop = '14px'
    action.textContent = next < 0 ? 'Review lessons' : 'Next lesson'
    action.onclick = ()=>openLesson(next < 0 ? 0 : next)
    root.querySelector('[data-next]').append(action)
  })
}
