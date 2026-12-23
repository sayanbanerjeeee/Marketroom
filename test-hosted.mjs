const {server}=await import('./sites/marketroom/preview.mjs')
process.env.APP_URL='http://127.0.0.1:5297/'
try{await import('./opening.test.mjs'); await import('./prediction.test.mjs'); await import('./import.test.mjs')}finally{server.close()}

