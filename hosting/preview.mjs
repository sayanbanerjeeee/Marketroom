import worker from './dist/server/index.js'
import {createServer} from 'node:http'
export const server=createServer(async(req,res)=>{
 const result=await worker.fetch(new Request('http://localhost:5297'+req.url,{method:req.method}))
 res.writeHead(result.status,Object.fromEntries(result.headers))
 res.end(Buffer.from(await result.arrayBuffer()))
}).listen(5297,'127.0.0.1')

