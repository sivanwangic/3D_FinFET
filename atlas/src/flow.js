import * as T from 'three'
import {packRows,metalFill} from './fill.js'

// The GLB stores the legal positions. Animate whole cells using their grid centers.
function displacement(x,y){
  const b=Math.round(y/16)
  const a=Math.abs(b)===3?Math.round(x/40):Math.round(x/16)
  return [10*Math.sin(2.3*a+1.7*b+2),9*Math.cos(4.8*a+2.5*b)]
}
export function addFlow(group,meshes){
  const moves=['registers','gates'].map(id=>{
    const mesh=meshes[id],pos=mesh.geometry.attributes.position
    const base=pos.array.slice()
    // Register corners extend beyond half a gate pitch.
    const offsets=Array.from({length:pos.count},(_,i)=>
      displacement(id==='registers'?48*Math.sign(pos.getX(i)):pos.getX(i),-pos.getZ(i)))
    mesh.frustumCulled=false
    return f=>{
      for(let i=0;i<pos.count;i++){
        pos.setX(i,base[3*i]+f*offsets[i][0])
        pos.setZ(i,base[3*i+2]-f*offsets[i][1])
      }
      pos.needsUpdate=true
      mesh.geometry.computeBoundingSphere()
      mesh.geometry.computeBoundingBox()
    }
  })
  const traces=[],wires=[]
  for(const id of ['clock','data','filler','dummy']){
    meshes[id]=new T.Group()
    group.add(meshes[id])
  }
  const block=new T.BoxGeometry(1,1,1)
  function wire(net,points,start,end){
    const size=net==='clock'?2.1:1.65
    for(let i=1;i<points.length;i++){
      const [x,y,z]=points[i-1]
      const [u,v,w]=points[i]
      const r=size/2
      wires.push([Math.min(x,u)-r,Math.max(x,u)+r,Math.min(y,v)-r,Math.max(y,v)+r])
      const a=new T.Vector3(x,z,-y),delta=new T.Vector3(u-x,w-z,y-v)
      const m=new T.Mesh(block,new T.MeshStandardMaterial({roughness:.42}))
      m.castShadow=true
      meshes[net].add(m)
      const span=(end-start)/(points.length-1)
      traces.push(t=>{
        const f=T.MathUtils.clamp((t-start)/span-i+1,0,1)
        m.visible=f>0
        m.position.copy(a).addScaledVector(delta,f/2)
        m.scale.set(Math.abs(delta.x)*f+size,Math.abs(delta.y)*f+size,Math.abs(delta.z)*f+size)
      })
    }
  }
  // Clock topology is drawn above the cells. Data tracks use two heights.
  wire('clock',[[0,61,18],[0,4,18],[0,4,6]],1,1.25)
  wire('clock',[[0,-3,6],[0,-3,18],[0,0,18]],1.25,1.36)
  for(const s of [-1,1]){
    const input=44*s,output=51*s
    wire('clock',[[0,0,18],[input,0,18],[input,0,6]],1.36,1.62)
    wire('clock',[[output,0,6],[output,0,18]],1.62,1.72)
    for(const y of [-32,32])wire('clock',[[output,0,18],[output,y,18],[output,y,6]],1.72,2)
  }
  for(const side of [-1,1]){
    const a=32*side,b=16*side
    wire('data',[[-40,a,6],[-40,a,10],[-30,a,10],[-30,a,14],[-30,b,14],[-30,b,10],[-22,b,10],[-22,b,6]],2,2.4)
    wire('data',[[-10,b,6],[-10,b,10],[10,b,10],[10,b,6]],2.4,2.6)
    wire('data',[[22,b,6],[22,b,10],[30,b,10],[30,b,14],[30,a,14],[30,a,10],[40,a,10],[40,a,6]],2.6,3)
  }
  function fill(id,boxes,start){
    const material=new T.MeshStandardMaterial({roughness:.5})
    for(const [i,box] of boxes.entries()){
      const {x,y,z,w,h,d,sites}=box
      const m=new T.Mesh(block,material)
      m.userData.sites=sites
      m.castShadow=m.receiveShadow=true
      meshes[id].add(m)
      m.position.set(x,z,-y)
      traces.push(t=>{
        const f=T.MathUtils.smoothstep(t-start-.8*i/boxes.length,0,.2)
        m.visible=f>0
        m.scale.set(w*f,d*f,h*f)
      })
    }
  }
  fill('filler',packRows(meshes),3)
  fill('dummy',metalFill(wires),4)
  return (t,parts)=>{
    const f=Math.max(0,1-t)
    moves.forEach(move=>move(f))
    for(const p of parts){
      if(['gates','registers'].includes(p.id)){
        const [x,y,z]=p.anchor,[dx,dy]=displacement(x,y)
        p.pos.set(x+dx*f,z,-y-dy*f)
      }
    }
    traces.forEach(draw=>draw(t))
  }
}
