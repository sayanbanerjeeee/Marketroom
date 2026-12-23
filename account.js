const remote=typeof location!=='undefined'&&location.protocol!=='file:'&&location.port!=='5187'
export async function api(action,body={}){
 const r=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body}),signal:AbortSignal.timeout(9000)})
 const response=await r.json()
 if(!r.ok)throw Error(response.error||'Request failed')
 return response
}
const session=remote?await api('session').catch(()=>null):null
export const user=session?.name
let saving=Promise.resolve(),failed=false
function update(){
 const data={...session.data}
 saving=saving.then(async()=>{
  if(failed)return
  const next=await api('save',{owner:user,data,rev:session.rev})
  session.rev=next.rev
 }).catch(()=>{
  failed=true
  const note=document.createElement('div');note.className='notice';note.textContent='Could not save. Session expired or another tab changed this account. Reload to reconnect.';document.body.append(note)
 })
}
export const storage=user?{
 getItem:key=>session.data[key]??null,
 setItem(key,value){session.data[key]=String(value);update()},
 removeItem(key){delete session.data[key];update()}
}:globalThis.localStorage
export function profile(modal,popup,watch){
 const render=(create=false)=>{
 popup(user?'Account · '+user:'Guest workspace',`<p>${watch.length} watched stocks · ${JSON.parse(storage.getItem('learn.completed.v1')||'[]').length}/4 lessons completed</p>
 ${!remote?'<p>Accounts need the local server on port 5190.</p>':user?`<p>This account saves to the local Marketroom database. Guest activity stays in your browser.</p><p><a href="#arena">Today's challenge ↗</a></p><button id="logout">Sign out</button>`:`
 <form class="account-form"><h3>${create?'Create a local account':'Sign in'}</h3>
 <label>Handle<input required name="handle" minlength="3" maxlength="24" pattern="[a-zA-Z0-9_\\-]{3,24}" autocomplete="username"></label>
 <label>Password<input required name="pass" type="password" minlength="12" maxlength="128" placeholder="12 or more characters" autocomplete="${create?'new':'current'}-password"></label>
 <small>Accounts are stored on this computer. Your guest data stays separate. Use a separate password.</small>
 <button class="primary">${create?'Create account':'Sign in'}</button>
 <button type="button" class="flat">${create?'Use an existing account':'Create a local account'}</button></form>`}
 <div class="down" role="status"></div>`)
 const form=modal.querySelector('form')
 if(form){
  form.querySelector('[type=button]').onclick=()=>render(!create)
  form.onsubmit=async e=>{
   e.preventDefault()
   try{await api(create?'register':'login',{name:form.elements.handle.value,password:form.elements.pass.value});location.reload()}
   catch(e){modal.querySelector('[role=status]').textContent=e.message}
  }
 }
 const logout=modal.querySelector('#logout')
 if(logout)logout.onclick=async()=>{await saving;await api('logout');location.reload()}
 }
 render()
}
