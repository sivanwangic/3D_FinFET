// Normalized teaching time. DEF records describe snapshots, not solver iterations.
export function grow(start,duration,axis=1,direction=1){
  return {start,duration,axis,direction}
}
export function ordered(items,compare,span){
  items.sort(compare)
  items.forEach((item,k)=>item.cue=grow(k/Math.max(1,items.length-1)*(1-span),span,0))
}

// Traverse touching track ends and vias together. Each disconnected component
// starts at its first record. This order does not imply signal direction.
export function trace(records){
  const ends=new Map(),edges=records.map(([l,x,y,u,v])=>{
    const a=[l,x,y].join(),b=u==null?[l+1,x,y].join():[l,u,v].join()
    return [a,b]
  })
  edges.forEach((edge,i)=>edge.forEach(key=>{
    if(!ends.has(key))ends.set(key,[])
    ends.get(key).push(i)
  }))
  const order=[],seen=new Set()
  for(const [a] of edges){
    if(seen.has(a))continue
    const queue=[a]
    for(const key of queue){
      if(seen.has(key))continue
      seen.add(key)
      for(const index of ends.get(key)){
        const [from,to]=edges[index],reverse=to===key
        const next=reverse?from:to
        if(seen.has(next)&&next!==key)continue
        order.push({index,direction:reverse?-1:1})
        queue.push(next)
      }
    }
  }
  return order
}

// Preserve the original float matrices for exact endpoints and reversible seeking.
export function animateBatch(mesh){
  const {items}=mesh.userData
  const matrix=mesh.instanceMatrix,values=matrix.array,target=values.slice()
  const colors=mesh.instanceColor.array
  const tint=items.some(item=>item.cue?.tint)?colors.slice():null
  return time=>{
    values.set(target)
    if(tint)colors.set(tint)
    for(let i=0;i<items.length;i++){
      const item=items[i],cue=item.cue
      if(!cue)continue
      const t=time>=1?1:Math.min(1,Math.max(0,(time-cue.start)/cue.duration))
      item.hidden=t===0&&cue.axis!=null
      if(t===1)continue
      const offset=i*16,remain=1-t*t*(3-2*t)
      if(item.hidden){
        values.fill(0,offset,offset+12)
      }else if(cue.tint){
        for(let j=0;j<3;j++)colors[3*i+j]+=(cue.tint[j]-colors[3*i+j])*remain
      }else if(cue.axis==null){
        values[offset+12]=cue.x*remain+item.x*(1-remain)
        values[offset+14]=cue.y*remain+item.y*(1-remain)
      }else{
        // Shorten one local axis and keep its starting face fixed, even for CTS diagonals.
        for(let j=0;j<3;j++){
          const k=offset+4*cue.axis+j
          values[offset+12+j]-=target[k]*remain*cue.direction/2
          values[k]*=1-remain
        }
      }
    }
    matrix.needsUpdate=true
    if(tint)mesh.instanceColor.needsUpdate=true
    mesh.boundingSphere=null
  }
}
