import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Vector3} from 'three'
import {addFlow} from './src/flow.js'

const raw=readFileSync(new URL('../modeling/output/prflow.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'')
const meshes={}
scene.traverse(m=>{
  if(!m.isMesh)return
  m.geometry=m.geometry.clone().applyMatrix4(m.matrix).scale(1e6,1e6,1e6)
  meshes[m.name]=m
})
const animate=addFlow(scene,meshes)
for(const t of [3,3.5,4,4.5,5,4,3,5]){
  animate(t,[])
  for(const [id,start,n] of [['filler',3,44],['dummy',4,56]]){
    const count=meshes[id].children.filter(m=>m.visible).length
    if(t<=start)assert.equal(count,0)
    else if(t>=start+1)assert.equal(count,n)
    else assert.ok(count>0&&count<n)
  }
}
// Each site center must be covered exactly once, including the 3-site flops.
const occupied=new Set()
for(const id of ['gates','registers','buffers']){
  const p=meshes[id].geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const center=id==='registers'?Math.sign(p.getX(i))*44:p.getX(i)
    const row=Math.round(-p.getZ(i)/16)
    occupied.add(row+':'+Math.floor((center+80)/8))
    if(id==='registers')for(const dx of [-8,8])occupied.add(row+':'+Math.floor((center+dx+80)/8))
  }
}
assert.equal(occupied.size,46)
for(const m of meshes.filler.children){
  const n=m.userData.sites
  assert.ok([1,2,4].includes(n))
  for(let i=0;i<n;i++){
    const col=(m.position.x+80)/8-n/2+i,row=-m.position.z/16
    assert.ok(Number.isInteger(col)&&col>=0&&col<20&&Math.abs(row)<=3)
    assert.ok(!occupied.has(row+':'+col))
    occupied.add(row+':'+col)
  }
}
assert.equal(occupied.size,140)
const boxes=['clock','data'].flatMap(id=>meshes[id].children.map(m=>new Box3().setFromObject(m)))
let area=0
for(const m of meshes.dummy.children){
  const tile=new Box3().setFromObject(m)
  const pad=tile.clone().expandByVector(new Vector3(2.99,100,2.99))
  assert.ok(boxes.every(b=>!pad.intersectsBox(b)))
  boxes.push(tile)
  area+=m.scale.x*m.scale.z
}
assert.equal(area/(160*112),.075)
console.log('Verified site coverage, metal spacing and stage transitions')
