import {mkdirSync,copyFileSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
const dir='sites/marketroom/'
mkdirSync(dir,{recursive:true})
for(const f of ['solo.js','preview.mjs','build-worker.mjs'])copyFileSync('hosting/'+f,dir+f)
for(const f of readdirSync('.')){
 if(!/^[\w-]+\.(js|css)$/.test(f)&&!['bundle.mjs','index.html','paired-audit.json','us-close.json','opening-audit.json','intraday.json','opening-snapshot.json','stocks.json','package.json','package-lock.json','Trading-Skills-LICENSE.txt','Trader-Skill-LICENSE.txt','opening.test.mjs','prediction.test.mjs','import.test.mjs'].includes(f))continue
 copyFileSync(f,dir+f)
}
const change=(file,transform)=>writeFileSync(dir+file,transform(readFileSync(dir+file,'utf8')))
change('account.js',s=>s.replace(/^const remote=.*$/m,'const remote=false').replace('Accounts need the local server on port 5190.','Your journal, watchlist and paper trades are saved in this browser only. Export the journal before switching devices. The local edition supports separate profiles.'))
change('pulse.js',s=>s.replace(/if\(!user\)\{root.innerHTML=.*?;return\}/,'if(!user){localChallenge(root);return}')+"\nimport {localChallenge} from './solo.js'\n")
change('home.js',s=>s.replace('Five shared charts and a local leaderboard','Five simulated sessions and your daily score'))
change('package.json',s=>JSON.stringify({...JSON.parse(s),scripts:{build:'vite build && node bundle.mjs && node build-worker.mjs',start:'node preview.mjs'}},null,2))
writeFileSync(dir+'vite.config.js',"export default {build:{target:'esnext',modulePreload:false}}")
writeFileSync(dir+'.gitignore','dist/\nnode_modules/\nMarketroom.html\n')

