import * as T from 'three'
import {grow,ordered,trace,animateBatch} from './lab-motion.js'
import db from './pipeline.json' with {type:'json'}
import {defaultMode,windows,pathCells,pathNets} from './experiment.js'

// DEF coordinates are in 1/2000 µm. Keep XY proportions, exaggerate Z.
const X=x=>(x-42000)/500,Y=y=>(35000-y)/500
const z=l=>5+l*2.8
const xy=(x,y)=>'('+x/2000+', '+y/2000+') µm'
export function physical(parts){
  const group=new T.Group(),meshes={},cube=new T.BoxGeometry()
  for(const p of parts){
    meshes[p.id]=new T.Group()
    group.add(meshes[p.id])
  }
  let animations=[],trails
  function seek(t){
    for(const animate of animations)animate(t)
    if(trails)trails.visible=t>0&&t<1
  }
  function build(i,mode=defaultMode(i),windowId=0,before=false){
    const stage=before?i-1:i
    const cells=stage<1?{}:stage===1?db.global:stage===2?db.place:db.cts
    const metal=mode.startsWith('metal')?Number(mode.slice(-1)):0
    const path=mode==='path',single=Object.hasOwn(db.wires,mode),heat=mode==='heat'
    animations=[]
    if(trails){
      group.remove(trails)
      trails.material.dispose()
      trails.geometry.dispose()
      trails=null
    }
    const batches=new Map(),filling=[],lines=[],routes=[]
    const muted=new T.Color('#44597b').toArray()
    let cellIndex=0
    function box(id,x,y,w,h,height,d,text,color,layer=0,angle=0){
      const key=id+'_'+layer
      if(!batches.has(key))batches.set(key,{id,layer,items:[]})
      const item={x:X(x),y:Y(y),w:w/500,h:h/500,height,d,text,color,angle}
      batches.get(key).items.push(item)
      return item
    }
    box('die',42000,35000,84000,70000,-3,6,'Die · 42 × 35 µm','#162a48')
    for(let r=0;r<23;r++){
      const row=box('die',41990,4200+r*2800,76380,2730,.12,.24,
        'ROW_'+r+' · '+(r%2?'FS':'N')+' · 201 sites',r%2?'#334b68':'#395476')
      if(i===0)row.cue=grow(r*.012,.18,0)
    }
    for(const [name,[x,y]] of Object.entries(db.pins)){
      const pin=box('ports',x,y,610,610,1.8,3.6,'Port '+name+' · '+xy(x,y),'#ffd878')
      if(i===0)pin.cue=grow(.22+(x+y)/800000,.12)
    }
    if(mode!=='power'&&!heat&&!metal){
      const visibleCells=stage>=6?{...cells,...db.filler}:cells
      for(const [name,[type,x,y,w,orientation]] of Object.entries(visibleCells)){
        const fill=name.startsWith('FILLER'),seq=type.startsWith('DFF'),clk=name.startsWith('clk')
        if(mode.startsWith('X')&&(!fill||!type.endsWith('_'+mode)))continue
        const part=fill?'fillcell':clk?'clkbuf':seq?'ff':'logic'
        let color=fill?'#548cf2':clk?'#ffac20':seq?'#a185fc':type.startsWith('MUX')?'#0caa9d':'#35d5be'
        if(path)color=pathCells.includes(name)?'#fb6a84':'#44597b'
        if((mode==='clock'&&!seq&&!clk)||single||mode.startsWith('X')&&!fill)color='#465878'
        const label=name+' · '+type+' · '+orientation+' · '+xy(x,y)+' · '+w/380+' sites'
        const item=box(part,x+w/2,y+1400,w-58,2680,1.85,3.2,label,color)
        const index=cellIndex++
        if(i===1){
          // No pre-GPL placement is available. Start from an illustrative array.
          item.cue={start:(index%12)*.02,duration:.78,x:(index%16-7.5)*9,y:(Math.floor(index/16)-5.5)*8}
        }else if(i===2||i===3){
          const previous=(i===2?db.global:db.place)[name]
          if(previous){
            const a=X(previous[1]+previous[3]/2),b=Y(previous[2]+1400)
            item.cue={start:0,duration:i===2?1:.24,x:a,y:b}
            if(i===2&&(a!==item.x||b!==item.y))lines.push(a,3.6,b,item.x,3.6,item.y)
          }else{
            item.cue=grow(name==='clkbuf_0_clk'?.1:name.startsWith('clkload')?.64:.37,.14)
          }
        }else if(i===6&&fill)filling.push(item)
        else if(i===8&&path&&pathCells.includes(name))item.cue={start:pathCells.indexOf(name)*.3,duration:.1,tint:muted}
      }
    }
    if(stage===3&&mode!=='cells'&&mode!=='power'){
      const center=k=>k==='PIN'?db.pins.clk:[cells[k][1]+cells[k][3]/2,cells[k][2]+1400]
      for(const [net,[driver,...sinks]] of Object.entries(db.tree)){
        const [x,y]=center(driver)
        for(const sink of sinks){
          const [u,v]=center(sink)
          const branch=box('clktree',(x+u)/2,(y+v)/2,Math.hypot(u-x,v-y),300,7,.6,
            net+' · '+driver+' → '+sink,'#ffba26',1,Math.atan2(v-y,u-x))
          branch.cue=driver==='PIN'?grow(.19,.17,0):driver==='clkbuf_0_clk'?grow(.36,.26,0):grow(.62,.38,0)
        }
      }
    }
    if(stage===4){
      const guides=db.guides[mode]||[]
      for(const [k,[x,y,u,v,l]] of guides.entries()){
        const guide=box('guide',(x+u)/2,(y+v)/2,u-x-12,v-y-12,z(l),.5,
          mode+' · M'+l+' guide · '+xy(x,y)+' – '+xy(u,v),['','#f8b54d','#39a9ed','#d569f7','#ef6b60'][l],l)
        guide.cue=grow(k*.76/Math.max(1,guides.length-1),.24,u-x>=v-y?0:2)
      }
    }
    if(mode!=='cells'&&!mode.startsWith('X')&&stage!==4){
      for(const [net,records] of Object.entries(db.wires)){
        const pg=net==='VDD'||net==='VSS',clk=net.startsWith('clk')
        if(!pg&&stage<5)continue
        if(single&&net!==mode||path&&!pathNets.includes(net)||mode==='power'&&!pg||mode==='clock'&&!clk)continue
        const route=[]
        for(const [l,x,y,u,v,width] of records){
          const via=u==null
          if((metal||heat)&&(l!==(metal||4)||via))continue
          const part=pg?'power':clk?'clktree':'signal'
          const label=net+' · M'+l+(via?' → M'+(l+1):' · '+width/2000+' µm')+' · '+xy(x,y)
          const color=pg?(net==='VDD'?'#f2605d':'#498deb'):clk?'#ffbc27':path?'#ff4976':single?'#ff7b58':['','#f9ae80','#ff7195','#66dbe8','#ffd964'][l]
          const item=via?box('vias',x,y,pg?290:170,pg?290:170,z(l)+1.4,2.8,label,pg?'#a3bfe5':'#ffe7ad',l)
            :box(part,(x+u)/2,(y+v)/2,Math.abs(x-u)+width,Math.abs(y-v)+width,z(l),.52,label,color,l)
          if(i===0||i===5&&!pg||i===8&&path)route.push({item,record:via?[l,x,y]:[l,x,y,u,v,width]})
        }
        if(route.length)routes.push({net,route})
      }
    }
    // Stagger networks, then trace connected segments across layers within each net.
    for(const [k,{net,route}] of routes.entries()){
      const span=routes.length===1?1:Math.max(.12,1.6/routes.length)
      const start=k*(1-span)/Math.max(1,routes.length-1)
      const order=trace(route.map(r=>r.record))
      for(const [j,{index,direction}] of order.entries()){
        const {item,record:[,x,y,u,v]}=route[index]
        const fraction=j/Math.max(1,order.length-1)
        if(i===8){
          item.cue={start:pathNets.indexOf(net)*.3+.1+.15*fraction,duration:.05,tint:muted}
        }else{
          const via=u==null,axis=via?1:x===u?2:0
          const sign=via?1:Math.sign(x===u?y-v:u-x)||1
          const base=i===0?.42:0
          const duration=order.length===1?1:Math.max(.09,2/order.length)
          item.cue=grow(base+(1-base)*(start+fraction*span*(1-duration)),(1-base)*span*duration,axis,direction*sign)
        }
      }
    }
    if(stage===7&&['overview','metal4','heat'].includes(mode)){
      for(const [x,y,u,v] of db.fill)filling.push(box('floating',(x+u)/2,(y+v)/2,u-x,v-y,z(4),.54,
        'M4 · '+(u-x)/2000+' × '+(v-y)/2000+' µm · '+xy(x,y),'#c9e958',4))
    }
    if(heat){
      windows.forEach(({bounds:[x,y,u,v]},j)=>{
        const c=j===windowId?'#fff8bb':'#748aa9',w=j===windowId?320:90
        for(const a of [x,u])box('floating',a,(y+v)/2,w,v-y,z(4)+.5,.3,'窗口 '+(j+1),c,4)
        for(const b of [y,v])box('floating',(x+u)/2,b,u-x,w,z(4)+.5,.3,'窗口 '+(j+1),c,4)
      })
    }
    // Scan DEF rows bottom up. For M4 show the larger rule first.
    if(!before)ordered(filling,(a,b)=>(i===7?b.w-a.w:0)||b.y-a.y||a.x-b.x,.055)
    if(lines.length){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(lines,3))
      trails=new T.LineSegments(geometry,new T.LineBasicMaterial({color:'#ffdb71'}))
      trails.visible=false
      group.add(trails)
    }
    for(const obj of Object.values(meshes)){
      for(const m of obj.children){m.dispose();m.material.dispose()}
      obj.clear()
    }
    const helper=new T.Object3D()
    for(const {id,layer,items} of batches.values()){
      const m=new T.InstancedMesh(cube,new T.MeshStandardMaterial({roughness:.58}),items.length)
      m.userData={part:id,layer,items}
      for(const [k,item] of items.entries()){
        helper.position.set(item.x,item.height,item.y)
        helper.scale.set(item.w,item.d,item.h)
        helper.rotation.y=item.angle
        helper.updateMatrix()
        m.setMatrixAt(k,helper.matrix)
        m.setColorAt(k,new T.Color(item.color))
      }
      if(!before&&items.some(item=>item.cue)){
        m.instanceMatrix.setUsage(T.DynamicDrawUsage)
        animations.push(animateBatch(m))
      }
      meshes[id].add(m)
    }
    return animations.length>0
  }
  return {group,meshes,build,seek}
}
