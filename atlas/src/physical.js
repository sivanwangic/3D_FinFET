import * as T from 'three'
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
  function build(i,mode=defaultMode(i),windowId=0,before=false){
    const stage=before?i-1:i
    const cells=stage<1?{}:stage===1?db.global:stage===2?db.place:db.cts
    const metal=mode.startsWith('metal')?Number(mode.slice(-1)):0
    const path=mode==='path',single=Object.hasOwn(db.wires,mode),heat=mode==='heat'
    const batches=new Map()
    function box(id,x,y,w,h,height,d,text,color,layer=0,angle=0){
      const key=id+'_'+layer
      if(!batches.has(key))batches.set(key,{id,layer,items:[]})
      batches.get(key).items.push({x:X(x),y:Y(y),w:w/500,h:h/500,height,d,text,color,angle})
    }
    box('die',42000,35000,84000,70000,-3,6,'Die · 42 × 35 µm','#162a48')
    for(let r=0;r<23;r++)box('die',41990,4200+r*2800,76380,2730,.12,.24,
      'ROW_'+r+' · '+(r%2?'FS':'N')+' · 201 sites',r%2?'#334b68':'#395476')
    for(const [name,[x,y]] of Object.entries(db.pins)){
      box('ports',x,y,610,610,1.8,3.6,'Port '+name+' · '+xy(x,y),'#ffd878')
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
        box(part,x+w/2,y+1400,w-58,2680,1.85,3.2,label,color)
      }
    }
    if(stage===3&&mode!=='cells'&&mode!=='power'){
      const center=k=>k==='PIN'?db.pins.clk:[cells[k][1]+cells[k][3]/2,cells[k][2]+1400]
      for(const [net,[driver,...sinks]] of Object.entries(db.tree)){
        const [x,y]=center(driver)
        for(const sink of sinks){
          const [u,v]=center(sink)
          box('clktree',(x+u)/2,(y+v)/2,Math.hypot(u-x,v-y),300,7,.6,
            net+' · '+driver+' → '+sink,'#ffba26',1,Math.atan2(v-y,u-x))
        }
      }
    }
    if(stage===4){
      for(const [x,y,u,v,l] of db.guides[mode]||[]){
        box('guide',(x+u)/2,(y+v)/2,u-x-12,v-y-12,z(l),.5,
          mode+' · M'+l+' guide · '+xy(x,y)+' – '+xy(u,v),['','#f8b54d','#39a9ed','#d569f7','#ef6b60'][l],l)
      }
    }
    if(mode!=='cells'&&!mode.startsWith('X')&&stage!==4){
      for(const [net,records] of Object.entries(db.wires)){
        const pg=net==='VDD'||net==='VSS',clk=net.startsWith('clk')
        if(!pg&&stage<5)continue
        if(single&&net!==mode||path&&!pathNets.includes(net)||mode==='power'&&!pg||mode==='clock'&&!clk)continue
        for(const [l,x,y,u,v,width] of records){
          const via=u==null
          if((metal||heat)&&(l!==(metal||4)||via))continue
          const part=pg?'power':clk?'clktree':'signal'
          const label=net+' · M'+l+(via?' → M'+(l+1):' · '+width/2000+' µm')+' · '+xy(x,y)
          const color=pg?(net==='VDD'?'#f2605d':'#498deb'):clk?'#ffbc27':path?'#ff4976':single?'#ff7b58':['','#f9ae80','#ff7195','#66dbe8','#ffd964'][l]
          if(via)box('vias',x,y,pg?290:170,pg?290:170,z(l)+1.4,2.8,label,pg?'#a3bfe5':'#ffe7ad',l)
          else box(part,(x+u)/2,(y+v)/2,Math.abs(x-u)+width,Math.abs(y-v)+width,z(l),.52,label,color,l)
        }
      }
    }
    if(stage===7&&['overview','metal4','heat'].includes(mode)){
      for(const [x,y,u,v] of db.fill)box('floating',(x+u)/2,(y+v)/2,u-x,v-y,z(4),.54,
        'M4 · '+(u-x)/2000+' × '+(v-y)/2000+' µm · '+xy(x,y),'#c9e958',4)
    }
    if(heat){
      windows.forEach(({bounds:[x,y,u,v]},j)=>{
        const c=j===windowId?'#fff8bb':'#748aa9',w=j===windowId?320:90
        for(const a of [x,u])box('floating',a,(y+v)/2,w,v-y,z(4)+.5,.3,'窗口 '+(j+1),c,4)
        for(const b of [y,v])box('floating',(x+u)/2,b,u-x,w,z(4)+.5,.3,'窗口 '+(j+1),c,4)
      })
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
      meshes[id].add(m)
    }
  }
  return {group,meshes,build}
}
