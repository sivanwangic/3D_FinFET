import assert from 'node:assert/strict'
import {lessons} from './src/lessons.js'
import {physical} from './src/physical.js'
import {trace} from './src/lab-motion.js'
import db from './src/pipeline.json' with {type:'json'}

const lab=physical(lessons.find(l=>l.id==='openroad').parts)
const batches=()=>Object.values(lab.meshes).flatMap(group=>group.children)
const snapshot=()=>batches().map(m=>[m.instanceMatrix.array.slice(),m.instanceColor.array.slice()])
const visible=id=>lab.meshes[id].children.flatMap(m=>m.userData.items).filter(item=>!item.hidden)
for(const records of Object.values(db.wires)){
  const order=trace(records)
  assert.equal(order.length,records.length)
  assert.equal(new Set(order.map(e=>e.index)).size,records.length)
}
for(let i=0;i<9;i++){
  assert(lab.build(i))
  const end=snapshot()
  lab.seek(0)
  const start=snapshot()
  if(i===2||i===3){
    const prev=i===2?db.global:db.place
    for(const id of ['ff','logic']){
      for(const {userData,instanceMatrix} of lab.meshes[id].children){
        userData.items.forEach((item,index)=>{
          const [,x,y,w]=prev[item.text.split(' ')[0]]
          assert.equal(instanceMatrix.array[16*index+12],Math.fround((x+w/2-42000)/500))
          assert.equal(instanceMatrix.array[16*index+14],Math.fround((35000-y-1400)/500))
        })
      }
    }
  }
  if(i===6)assert.equal(visible('fillcell').length,0)
  if(i===7)assert.equal(visible('floating').length,0)
  lab.seek(.5)
  const midway=snapshot()
  assert.notDeepEqual(midway,start)
  assert.notDeepEqual(midway,end)
  if(i===3)assert.equal(visible('clktree').length,9)
  if(i===6)assert(visible('fillcell').length>0&&visible('fillcell').length<389)
  if(i===7)assert(visible('floating').length>0&&visible('floating').length<928)
  lab.seek(.91)
  lab.seek(.5)
  assert.deepEqual(snapshot(),midway)
  lab.seek(1)
  assert.deepEqual(snapshot(),end)
  if(i===3)assert.equal(visible('clktree').length,80)
  if(i===6)assert.equal(visible('fillcell').length,389)
  if(i===7)assert.equal(visible('floating').length,928)
}
assert(lab.build(5,'q0_5'))
lab.seek(.5)
assert(visible('vias').length&&visible('signal').length)
assert(visible('vias').length+visible('signal').length<db.wires.q0_5.length)
assert(lab.build(7,'heat'))
lab.seek(0)
assert.equal(visible('floating').length,48) // Only density window borders
assert.equal(lab.build(7,'heat',0,true),false)
lab.seek(1)
assert.equal(visible('floating').length,48)
console.log('OpenROAD motion, placement coordinates and all nine endpoints passed')
