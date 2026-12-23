import {install} from './feed.js'
export default {plugins:[{name:'market-quotes',configureServer:install,configurePreviewServer:install}],build:{target:'esnext',modulePreload:false}}
