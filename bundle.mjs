import {readFileSync as read, writeFileSync} from 'node:fs'
const content=path=>read(path,'utf8')
const licenses=['Trader-Skill-LICENSE.txt','node_modules/three/LICENSE','Trading-Skills-LICENSE.txt','node_modules/@fontsource-variable/inter/LICENSE','node_modules/lucide/LICENSE'].map(content).join('\n')
const html=content('dist/index.html')
 .replace(/<script .*?src="(.*?)"><\/script>/,(_,src)=>'<script type="module">'+content('dist'+src)+'</script>')
 .replace(/<link rel="stylesheet".*?href="(.*?)">/,(_,href)=>'<style>'+content('dist'+href).replace(/url\(["']?(\/assets\/[^"')]+)["']?\)/g,(_,file)=>'url(data:font/woff2;base64,'+read('dist'+file).toString('base64')+')')+'</style>')
writeFileSync('Marketroom.html',html+'\n<!--\n'+licenses+'\n-->')

