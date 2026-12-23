// Site pitch 8, row pitch 16. Reserve the legal cell footprints before animation.
export function packRows(meshes){
  const occupied=Array.from({length:7},()=>Array(20).fill(false))
  for(const id of ['registers','gates','buffers']){
    const {index,attributes:{position:p}}=meshes[id].geometry
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
      const row=Math.round(p.getZ(a)/16)+3
      const cols=[a,b,c].map(v=>Math.floor((p.getX(v)+80)/8))
      occupied[row].fill(true,Math.min(...cols),Math.max(...cols)+1)
    }
  }
  const result=[]
  for(const [r,row] of occupied.entries()){
    let c=0
    while(c<row.length){
      if(row[c]){c++;continue}
      const n=[4,2,1].find(w=>c+w<=20&&!row.slice(c,c+w).some(Boolean))
      result.push({x:-80+8*c+4*n,y:48-16*r,z:3,w:8*n-1,h:15,d:6,sites:n})
      c+=n
    }
  }
  return result
}

// Conservative 2D keep-out across projected wires and vias, in schematic units.
export function metalFill(wires){
  const result=[]
  for(let y=49;y>=-49;y-=14){
    for(let x=-66;x<=66;x+=12){
      if(wires.some(([left,right,bottom,top])=>
        x+3+3>left&&x-3-3<right&&y+2+3>bottom&&y-2-3<top))continue
      result.push({x,y,z:14,w:6,h:4,d:1.5})
    }
  }
  return result
}
