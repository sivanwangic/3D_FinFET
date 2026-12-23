import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {physical} from './physical.js'
import {addFlow} from './flow.js'
const data = MODEL_DATA
const vec=([x,y,z])=>new T.Vector3(x,z,-y)
const clamp=T.MathUtils.clamp
const $=s=>document.querySelector(s)
const press=(id,value)=>$(id).setAttribute('aria-pressed',value)
const svgLine=(a,b,color,width)=>`<path d="M${a} L${b}" stroke="${color}" stroke-width="${width}" fill="none"/>`

export async function setup(select,advanceLab){
  const canvas=$('canvas'), scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,1,1800)
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const sky=new T.HemisphereLight(0xffffff,0xc8d5fa,1.52)
  const light=new T.DirectionalLight(0xfffcfa,2.03)
  light.position.set(140,290,125)
  Object.assign(light.shadow.camera,{left:-160,right:160,top:160,bottom:-160,near:20,far:650})
  light.shadow.mapSize.set(1024,1024)
  light.shadow.normalBias=.28
  light.shadow.radius=4
  light.castShadow=true
  const rim=new T.DirectionalLight(0xe0edff,1.2)
  rim.position.set(-100,140,-190)
  scene.add(light,sky,rim)
  const shadow=new T.Mesh(new T.PlaneGeometry(420,420),new T.ShadowMaterial({color:0x304060,opacity:.14}))
  shadow.rotation.x=-Math.PI/2
  shadow.receiveShadow=true
  scene.add(shadow)
  const models={}
  await Promise.all(Object.entries(data).map(async ([id,raw])=>{
    const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer,'')
    const meshes={}
    gltf.scene.traverse(m=>{
      if(!m.isMesh)return
      // Sculta can instance equal shapes. Bake each node transform before
      // converting metres, so explosion offsets do not discard translations.
      m.updateMatrix()
      m.geometry=m.geometry.clone().applyMatrix4(m.matrix).scale(1e6,1e6,1e6)
      m.position.set(0,0,0)
      m.quaternion.identity()
      m.scale.setScalar(1)
      m.material=new T.MeshStandardMaterial({roughness:.43,metalness:.05})
      m.receiveShadow=true
      m.castShadow=m.name!=='ild'
      meshes[m.name]=m
    })
    models[id]={group:gltf.scene,meshes}
  }))
  let lesson,group,meshes,parts,selected,auto,exploded,progress,demo,labels=true
  let step=0,phase=0,updateFlow
  let w,h,azimuth,elevation,zoom,scale,dirty=true,previous=0
  const flow=new T.Group()
  scene.add(flow)
  function path(points){
    const line=new T.CurvePath()
    const coords=points.map(vec)
    for(let i=1;i<coords.length;i++)line.add(new T.LineCurve3(coords[i-1],coords[i]))
    const wire=new T.Mesh(new T.TubeGeometry(line,80,.65,8),new T.MeshBasicMaterial({color:0xffeb8b,depthTest:false,transparent:true}))
    wire.renderOrder=5
    flow.add(wire)
    if(lesson.id==='finfet'){
      for(let i=0;i<5;i++){
        const bead=new T.Mesh(new T.SphereGeometry(1.55,12,10),new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthTest:false}))
        bead.renderOrder=6
        bead.userData={line,t:i/5}
        flow.add(bead)
      }
    }
  }
  function setLesson(next){
    if(group)scene.remove(group)
    lesson=next
    if(next.id==='openroad')models.openroad??=physical(next.parts)
    ;({group,meshes}=models[next.id])
    scene.add(group)
    if(next.id==="prflow")models[next.id].updateFlow??=addFlow(group,meshes)
    updateFlow=models[next.id].updateFlow
    step=phase=0
    flow.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
    flow.clear()
    if(next.id==='finfet')[-36,0,36].forEach(y=>path([[-70,y,33],[70,y,33]]))
    else if(next.id==='routing')path([[-80,-22,-18],[22,-22,-18],[22,-22,20],[22,64,20]])
    $('#tags').replaceChildren()
    parts=lesson.parts.map(p=>{
      const tag=document.createElement('button')
      tag.style.setProperty('--color',p.color)
      tag.textContent=p.title
      tag.onclick=()=>select(p.id)
      $('#tags').append(tag)
      const objects=[p.id,...(p.members||[])].map(id=>meshes[id])
      const materials=[]
      objects.forEach(obj=>obj.traverse(child=>{
        if(!child.isMesh)return
        child.userData.part=p.id
        child.material.color.set(p.colors?.[child.name]||p.color)
        materials.push(child.material)
      }))
      return {...p,tag,objects,materials,mesh:objects[0],pos:vec(p.anchor),delta:vec(p.offset)}
    })
    updateFlow?.(0,parts)
    progress=0
    demo=false
    reset()
    setSelected(next.parts[0].id)
  }
  function setLab(i,mode,windowId,before){
    step=phase=i
    dirty=true
    return models.openroad.build(i,mode,windowId,before)
  }
  function seekLab(t){
    models.openroad.seek(t)
    dirty=true
  }
  function setStep(i,compare=false){
    // Scrubbing starts at the previous milestone. Comparisons preserve the camera.
    if(compare||i===0||Math.abs(i-phase)>1){
      phase=compare?i:Math.max(0,i-1)
      updateFlow(phase,parts)
    }
    step=i
    if(compare){dirty=true;return}
    spin(false)
    explode(false)
    dirty=true
  }
  function setSelected(id){
    selected=id
    parts.forEach(p=>p.tag.setAttribute('aria-pressed',p.id===id))
    dirty=true
  }
  function setDemo(value){
    demo=value
    if(value){explode(false);spin(false)}
    dirty=true
  }
  function view(i){
    ;[azimuth,elevation]=[lesson.camera||[.64,.56],[0,Math.PI/2-.0001],[0,0],[Math.PI/2,0]][i]
    zoom=lesson.id==='openroad'?1.12:1
    spin(false)
    $('#view span').textContent=$('#choices').children[i].textContent
    dirty=true
  }
  function spin(state){auto=state;press('#spin',auto);dirty=true}
  function explode(state){exploded=state;press('#explode',state);dirty=true}
  function reset(){
    view(0)
    explode(false)
    showLabels(lesson.id!=='openroad')
  }
  function showLabels(value){
    labels=value
    press('#labels',labels)
    $('#tags').hidden=!labels
    $('#leaders').style.display=labels?'':'none'
    dirty=true
  }
  const resize=new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight
    renderer.setSize(w,h,false)
    dirty=true
  })
  resize.observe(canvas)
  const project=p=>{
    const v=p.clone().project(camera)
    return [(1+v.x)*w/2,(1-v.y)*h/2]
  }
  function annotate(){
    // Sort by projected position to keep labels separated while orbiting.
    const items=parts.filter(p=>!p.tag.hidden).map(p=>{
      const anchor=p.id==='rows'&&phase>3?vec([-64,-61,-1]):p.pos
      const [x,y]=project(anchor.clone().add(p.mesh.position))
      return {p,x,y}
    }).sort((a,b)=>a.x-b.x)
    const compact=w<600
    const middle=Math.floor(items.length/2)
    let markup=''
    for(const side of [-1,1]){
      const list=(side<0?items.slice(0,middle):items.slice(middle)).sort((a,b)=>a.y-b.y)
      const stacked=lesson.id==='openroad'&&w<=700
      const top=stacked?122:compact?86:106,bottom=h-(compact?98:122)
      const gap=Math.min(compact?48:68,(bottom-top)/Math.max(1,list.length-1))
      let last=top-gap
      list.forEach(({p,x,y},i)=>{
        const tw=p.tag.offsetWidth
        const edge=clamp((w-scale*202)/2-tw-34,compact?8:24,w*.16)
        const left=side<0?edge:w-edge-tw
        const wanted=(y-h*.48)*1.42+h*.48
        const ty=clamp(wanted,last+gap,bottom-gap*(list.length-1-i))
        last=ty
        p.tag.style.left=left+'px'
        p.tag.style.top=ty+'px'
        const tx=side<0?left+tw:left
        const active=selected===p.id,color=active?'#316af6':'#889bb8'
        const elbow=x+side*Math.min(Math.abs(ty-y),Math.abs(tx-x)*.68)
        markup+=svgLine([x,y],[[elbow,ty],[tx,ty]].join(' '),color,active?1.8:1.25)
        markup+=`<circle cx="${x}" cy="${y}" r="${active?5.5:4.5}" stroke="white" stroke-width="2" fill="${p.color}"/>`
      })
    }
    $('#leaders').innerHTML=markup
  }
  function axes(){
    $('#axes').innerHTML=[[1,0,0,'X','#dd5459'],[0,1,0,'Y','#1aa678'],[0,0,1,'Z','#3974eb']].map(([x,y,z,text,color])=>{
      const v=vec([x,y,z]).applyQuaternion(camera.quaternion.clone().invert())
      const a=v.x*26,b=-v.y*26
      return svgLine([0,0],[a,b],color,2)+`<text x="${a*1.35}" y="${b*1.35+4}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="600" fill="${color}">${text}</text>`
    }).join('')+'<circle r="3" fill="#7585a1"/>'
  }
  function render(time){
    requestAnimationFrame(render)
    const elapsed=Math.min(.25,(time-previous)/1000)
    const dt=Math.min(.05,elapsed)
    previous=time
    if(!w||!h||!parts)return
    if(lesson.id==='openroad')advanceLab(elapsed)
    if(auto){azimuth+=dt*.31;dirty=true}
    const target=exploded?1:0
    if(progress!==target){
      progress+=Math.sign(target-progress)*Math.min(Math.abs(target-progress),dt*1.8)
      dirty=true
    }
    if(updateFlow&&phase!==step){
      phase+=Math.sign(step-phase)*Math.min(Math.abs(step-phase),elapsed*(step>=4 ? .56 : .85))
      updateFlow(phase,parts)
      dirty=true
    }
    if(!dirty&&!(demo&&lesson.id==="finfet"))return
    const updateOverlay=dirty
    dirty=false
    const k=progress*progress*(3-2*progress)
    const stacked=lesson.id==='openroad'&&w<=700
    const fit=Math.min((w- (w<600?96:212))/208,(h-(stacked?205:168))/(184+62*k))
    scale=Math.max(.55,fit)*zoom
    const center=new T.Vector3(0,lesson.id==='finfet'?6+k*9:lesson.camera?5+k*8:0,0)
    camera.position.set(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(510).add(center)
    camera.lookAt(center)
    const centerY=h*.485+(stacked?18:0)
    Object.assign(camera,{left:-w/(2*scale),right:w/(2*scale),top:centerY/scale,bottom:(centerY-h)/scale})
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    shadow.position.y=lesson.id==='finfet'?-36-30*k:lesson.camera?-14-18*k:-26-24*k
    shadow.visible=elevation>.08
    for(const p of parts){
      if(lesson.id==='openroad'){
        p.tag.hidden=true
        for(const m of p.mesh.children){
          m.position.y=m.userData.layer*8*k
          m.material.emissive.set(p.id===selected?0x3a3723:0)
          if(!p.tag.hidden)continue
          const {items}=m.userData,mid=Math.floor(items.length/2)
          const index=items[mid].hidden?items.findIndex(item=>!item.hidden):mid
          if(index<0)continue
          p.tag.hidden=false
          p.pos.fromArray(m.instanceMatrix.array,index*16+12).add(m.position)
        }
        continue
      }
      const hide=demo&&((lesson.id==='stdcell'&&p.id==='access')||
        (lesson.id==='chip'&&['power','ground'].includes(p.id)))
      const ready=p.from===undefined||phase>p.from-1
      p.tag.hidden=hide||!ready||(p.from!==undefined&&phase<p.from&&p.id!=='buffers')
      for(const obj of p.objects){
        obj.visible=!hide&&ready
        obj.position.copy(p.delta).multiplyScalar(k)
      }
      const alpha=p.id==='ild'?.19:demo&&['gate','oxide','other'].includes(p.id)?.25:1
      for(const mat of p.materials){
        mat.emissive.set(p.id===selected?mat.color:0)
        mat.emissiveIntensity=.18
        if(mat.transparent!==(alpha<1)){
          mat.transparent=alpha<1
          mat.depthWrite=alpha===1
          mat.needsUpdate=true
        }
        mat.opacity=alpha
      }
    }
    flow.visible=demo&&progress===0
    if(flow.visible)flow.children.forEach(m=>{
      const {line,t}=m.userData
      if(line)m.position.copy(line.getPoint((t+time/3700)%1))
    })
    renderer.render(scene,camera)
    if(updateOverlay){
      if(labels)annotate()
      axes()
    }
  }
  requestAnimationFrame(render)
  const pointers=new Map()
  let down
  const ray=new T.Raycaster()
  function pick(e){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/w-1,1-2*(e.clientY-rect.top)/h),camera)
    const hits=ray.intersectObjects(Object.values(meshes).filter(m=>m.visible)).filter(h=>h.object.visible&&!h.object.userData.items?.[h.instanceId]?.hidden)
    const hit=hits.find(a=>a.object.name!=='ild')||hits[0]
    if(hit)select(hit.object.userData.part,hit.object.userData.items?.[hit.instanceId]?.text)
  }
  canvas.onpointerdown=e=>{
    spin(false)
    pointers.set(e.pointerId,e)
    down=pointers.size===1?e:null
    canvas.setPointerCapture(e.pointerId)
  }
  const dist=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  function magnify(f){zoom=clamp(zoom*f,.52,2.6);dirty=true}
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId)
    if(!prev)return
    if(down&&dist(e,down)>4)down=null
    if(pointers.size===2){
      const other=[...pointers.values()].find(a=>a!==prev)
      magnify(dist(other,e)/Math.max(1,dist(other,prev)))
    }else{
      azimuth-=(e.clientX-prev.clientX)*.008
      elevation=clamp(elevation+(e.clientY-prev.clientY)*.008,-1.565,1.565)
      dirty=true
    }
    pointers.set(e.pointerId,e)
  }
  canvas.onpointerup=e=>{pointers.delete(e.pointerId);if(down)pick(e);down=null}
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);down=null}
  canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0013))},{passive:false})
  $('#plus').onclick=()=>magnify(1.2)
  $('#minus').onclick=()=>magnify(1/1.2)
  $('#labels').onclick=()=>showLabels(!labels)
  $('#spin').onclick=()=>spin(!auto)
  $('#explode').onclick=()=>{if(demo)select(lesson.parts[0].id);explode(!exploded)}
  $('#reset').onclick=reset
  Array.from($('#choices').children).forEach((b,i)=>b.onclick=()=>view(i))
  return {setLesson,setSelected,setDemo,setStep,setLab,seekLab}
}
