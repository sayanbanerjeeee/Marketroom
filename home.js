import {sculpture} from './sculpture.js'
import {ticker} from './quotes.js'
export function home(root){
 root.innerHTML=`<section class="hero">
 <div class="intro">
 <h1>Indian markets,<br><em>in motion.</em></h1>
 <p>Compare 10,000 historical openings, test the next session and track your trades in one place.</p>
 <div class="row hero-actions"><a class="primary" href="#markets">Explore markets <span>↗</span></a><a class="secondary" href="#opening">Opening Lab <span>▷</span></a></div>
 </div>
 <div class="sculpture"><canvas aria-label="Animated gold rupee coin surrounded by market candlesticks"></canvas><div class="backup">₹</div><button class="flat">Pause animation</button></div>
 </section>
 <section class="ticker">${ticker()}</section>
 <section class="directory"><h2>From research to rehearsal</h2>
 ${[['opening','Opening Lab','Compare 10,000 historical stock openings'],['journal','Trade journal','Track positions, fees and realised performance'],['pulse','Market pulse','Sector performance and institutional cash flows'],['analyst','Stock intelligence','Explore forecasts, historical errors and headlines'],['strategy','Strategy lab','Test rules against NIFTY 50 and export your trades'],['wealth','Wealth','Plan a SIP and explore 500 possible outcomes'],['options','Options','Inspect the NSE chain and model Greeks'],['desk','Trader desk','Screen shares, read disclosures and rebalance'],['history','Event replay','Navigate crashes, budgets and election days'],['arena','Daily arena','Five shared charts and a local leaderboard'],['practice','Paper trading','Manage your virtual portfolio'],['replay','Market replay','Practise reading the next six bars'],['calculator','Risk calculator','Size your position and compare outcomes'],['learn','Learn','Understand orders and test your knowledge']].map(([url,label,description])=>`<a href="#${url}"><strong>${label}</strong><span>${description}</span><b>↗</b></a>`).join('')}</section>`
 return sculpture(root.querySelector('.sculpture'))
}
