import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export function sculpture(host){
 const canvas=host.querySelector('canvas')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let renderer
 try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})}
 catch{host.classList.add('fallback');return ()=>{}}
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.17
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.1,80)
 const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
 const env=pm.fromScene(room,.025)
 scene.environment=env.texture
 room.dispose();pm.dispose()
 const metal=(color,roughness=.23,metalness=.91)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const gold=metal(0xffb33a),edge=metal(0xffd785,.14),face=metal(0xcf7915,.34),groove=metal(0x663206,.33)
 function put(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m
 }
 const pixels=new Uint8Array(512*512*4)
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const dx=x-256,dy=y-256,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
  const gleam=0.69+.18*Math.cos(a*2+.7)+.08*Math.sin(a*4)+.035*Math.sin(r*1.84)+.015*Math.random()
  pixels.set([255*gleam,255*gleam,255*gleam,255],4*(x+y*512))
 }
 const texture=new T.DataTexture(pixels,512,512)
 texture.needsUpdate=true;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearFilter
 face.map=texture;face.color.setHex(0xfda332)
 const rig=new T.Group(),coin=new T.Group()
 scene.add(rig);rig.add(coin)
 const radius=1.79
 put(coin,new T.CylinderGeometry(radius,radius,.30,128),gold).rotation.x=Math.PI/2
 for(const side of [1,-1]){
  put(coin,new T.CircleGeometry(1.72,128),face,0,0,.154*side).rotation.y=side<0?Math.PI:0
  for(const [r,t,m] of [[1.745,.05,edge],[1.652,.018,groove],[1.476,.023,gold],[1.43,.012,edge]])
   put(coin,new T.TorusGeometry(r,t,10,128),m,0,0,.16*side)
 }
 const ticks=(count,r,w,h,d,z,mat)=>{
  const inst=new T.InstancedMesh(new T.BoxGeometry(w,h,d),mat,count)
  for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count
   inst.setMatrixAt(i,new T.Matrix4().makeRotationZ(a).setPosition(-r*Math.sin(a),r*Math.cos(a),z))
  }
  coin.add(inst)
 }
 ticks(160,1.79,.035,.024,.27,edge)
 ticks(96,1.56,.025,.087,.026,.169,edge)
 const path=new T.Shape()
 path.moveTo(-.64,1);path.lineTo(.82,1);path.lineTo(.65,.77);path.lineTo(.22,.77)
 path.quadraticCurveTo(.32,.67,.34,.53);path.lineTo(.8,.53);path.lineTo(.64,.31);path.lineTo(.34,.31)
 path.quadraticCurveTo(.27,-.14,-.23,-.21);path.lineTo(.62,-1.07);path.lineTo(.18,-1.07);path.lineTo(-.64,-.2);path.lineTo(-.64,.016)
 path.bezierCurveTo(-.22,.016,-.07,.04,.01,.31);path.lineTo(-.74,.31);path.lineTo(-.58,.53);path.lineTo(.01,.53)
 path.quadraticCurveTo(-.06,.79,-.45,.77);path.lineTo(-.8,.77);path.closePath()
 const letter=new T.ExtrudeGeometry(path,{depth:.105,bevelSegments:4,bevelSize:.028,bevelThickness:.03})
 put(coin,letter,[edge,gold],0,0,.18)
 put(coin,letter,[edge,gold],0,0,-.18).rotation.y=Math.PI
 const light=(color,intensity,x,y,z)=>{
  const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l)
 }
 light(0xffe4b0,3,-4,5,4);light(0xffac34,4,5,-3,-4);light(0xffffff,2,2,4,-3)
 const candles=[]
 const green=metal(0x1abb91,.16,.49),red=metal(0xe55751,.21,.57)
 const cube=new RoundedBoxGeometry(1,1,1,2,.065)
 const wick=new T.CylinderGeometry(.023,.023,1,8)
 const levels=[-1.42,-.85,-1.12,-.33,.27,-.04,.75,1.13,.72,1.37,1.96,1.48,2.32]
 for(let i=0;i<levels.length-1;i++){
  const group=new T.Group(),a=levels[i],b=levels[i+1],height=Math.abs(a-b)
  const mat=b>a?green:red
  put(group,cube,mat).scale.set(.30,height+.22,.30)
  put(group,wick,mat).scale.y=height+1.04
  group.position.set((i-5.5)*.61,(a+b)/2-.38,-1.45+Math.sin(i*.7)*.52)
  group.rotation.y=.56
  rig.add(group);candles.push(group)
 }
 const floor=new T.GridHelper(24,32,0xd08f3c,0xa47539)
 floor.position.y=-2.32;floor.material.transparent=true;floor.material.opacity=.22
 rig.add(floor)
 scene.fog=new T.FogExp2(0x110e0b,.034)
 let px=0,py=0,spin=0,angle=0,raf,prev=0,frozen=reduced.matches
 const button=host.querySelector('button')
 const render=t=>{
  const k=frozen?0:t*.001
  angle+=(spin-angle)*.07
  coin.rotation.set(.15+py*.23+Math.sin(k*.69)*.07,-.58+Math.sin(k*.64)*.23+px*.42+angle,-.18+Math.cos(k*.6)*.04)
  coin.position.set(-.07,Math.sin(k*1.23)*.14+.12,.85)
  rig.rotation.y=px*.11;rig.rotation.x=.09+py*.04
  candles.forEach((g,i)=>{g.scale.y=1+.28*Math.sin(k*1.7+i*2.1);g.rotation.y=.53+.18*Math.cos(k+i)})
  renderer.render(scene,cam)
 }
 function loop(t){
  if(!frozen){if(t-prev>32){render(t);prev=t}raf=requestAnimationFrame(loop)}
 }
 const resize=new ResizeObserver(()=>{
  const w=host.clientWidth,h=host.clientHeight
  if(!h||!w)return
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.position.z=Math.max(9.1,11.5/cam.aspect)
  cam.updateProjectionMatrix();render(performance.now())
 })
 resize.observe(host)
 canvas.onpointermove=e=>{if(frozen)return;px=e.offsetX/canvas.clientWidth-.5;py=e.offsetY/canvas.clientHeight-.5}
 canvas.onpointerleave=()=>{px=py=0}
 canvas.onclick=()=>{if(!frozen)spin+=Math.PI*2}
 function state(){button.textContent=frozen?'Play animation':'Pause animation';button.setAttribute('aria-pressed',String(frozen))}
 button.onclick=()=>{frozen=!frozen;state();if(!frozen)loop(performance.now());else cancelAnimationFrame(raf)}
 state();loop(0)
 return ()=>{resize.disconnect();cancelAnimationFrame(raf);scene.traverse(m=>{m.geometry?.dispose();if(m.material)[m.material].flat().forEach(v=>v.dispose());if(m.isInstancedMesh)m.dispose()});texture.dispose();env.dispose();renderer.dispose()}
}
