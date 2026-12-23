import data from './pipeline.json' with {type:'json'}

// Area of the union of clipped rectangles. Do not double-count overlaps.
function coverage(rects,[l,b,r,t]){
  const clipped=rects.map(([x,y,u,v])=>[Math.max(l,x),Math.max(b,y),Math.min(r,u),Math.min(t,v)])
    .filter(([x,y,u,v])=>x<u&&y<v)
  const edges=[...new Set(clipped.flatMap(a=>[a[0],a[2]]))].sort((a,b)=>a-b)
  let area=0
  for(let i=1;i<edges.length;i++){
    let top=b
    for(const [x,y,u,v] of clipped.filter(a=>a[0]<edges[i]&&a[2]>=edges[i]).sort((a,b)=>a[1]-b[1])){
      area+=(edges[i]-edges[i-1])*Math.max(0,v-Math.max(top,y))
      top=Math.max(top,v)
    }
  }
  return (100*area/((r-l)*(t-b))).toFixed(1)
}
const stripes=Object.values(data.wires).flat().filter(w=>w[0]===4&&w.length===6)
  .map(([,x,y,u,v,w])=>[Math.min(x,u)-w/2,Math.min(y,v),Math.max(x,u)+w/2,Math.max(y,v)])
export const windows=Array.from({length:12},(_,i)=>{
  const x=3800+i%4*19095,y=67200-Math.floor(i/4)*64400/3
  const bounds=[x,y-64400/3,x+19095,y]
  return {bounds,before:coverage(stripes,bounds),after:coverage([...stripes,...data.fill],bounds)}
})
export const pathNets=['q0_5','x1_3','d1_3']
export const pathCells=['reg_0_5','xor_1_3','mux_1_3','reg_1_3']
export function netStats(name){
  const segments=data.wires[name]||[]
  const vias=segments.filter(w=>w.length===3).length
  const length=segments.reduce((total,[,x,y,u=x,v=y])=>total+Math.abs(u-x)+Math.abs(v-y),0)/2000
  return {vias,length}
}
export const modes=[
  ['overview','全景'],['power','供电网'],['cells','单元层'],['clock','时钟网络'],
  ['path','寄存器关键路径'],['metal1','M1'],['metal2','M2'],['metal3','M3'],['metal4','M4'],['metal5','M5']
]
export const labSteps=[
  ['Floorplan','平面规划','42 × 35 µm · 34 个端口',
    '16 位、4 级同步流水线，每一级由 16 组 XOR、选择器和触发器构成。en 为低时选择器反馈原值。时钟周期为 1 ns，时钟不确定度为 50 ps。',
    '23 行各有 201 个 site。行高 1.4 µm，site 宽 0.19 µm，相邻行按 N / FS 交替翻转。分解后观察 M1 电源轨如何通过通孔栈接到 M4、M5 条带。'],
  ['GPL','全局布局','192 个实例 · HPWL 1,404.0 µm',
    '全局布局在网线长度和区域密度之间折中。本次 global_placement 的目标密度为 0.62，最后一次记录的密度溢出指标为 0.0991。此时实例仍可相互重叠或偏离合法行。',
    'HPWL 把每个网络引脚包围盒的宽和高相加。它适合估算布局质量，不能表示实际绕行和过孔代价。动画从示意阵列开始，点击单元可读取 GPL 终点坐标。'],
  ['Place','布局合法化','1,562.4 µm · HPWL 增加 11%',
    '详细布局把标准单元移到合法行和 site，并消除重叠。当前设计占用 1,920 / 4,623 个 site。合法化期间最大位移 2.8 µm，check_placement 通过。',
    '拖动进度条，金色短线连接同一实例在 GPL 与 Place 的中心位置。连续坐标上的较短连线需要为离散网格和无重叠约束让步。'],
  ['CTS','时钟树综合','64 个时钟端 · 9 个时钟缓冲器',
    '一个根缓冲器驱动 8 个分支缓冲器。另有 7 个用于平衡负载的反相器。共 208 个实例。工具再次执行合法化，此次最大位移为 3.8 µm。',
    '金色直线按网表连接实例中心，表示逻辑拓扑。切到详细布线的时钟网络，对照金属实际走向。不要根据直线长度推断 skew。'],
  ['GRT','全局布线','219 个网络 · 分层布线导引',
    '全局布线为网络分配粗粒度网格和可用层。图中默认只绘制 q0_5 的导引矩形，上下层重叠区域表示可供换层的空间。导引不规定最终过孔的位置。',
    '切换网络，对比单个寄存器的输出与高扇出使能 en。再进入 Route，检查同一网络实际采用的层与过孔。'],
  ['Route','详细布线','2,007 µm · 1,277 个过孔（含时钟）',
    '详细路由器为每个网络选择引脚接入点、轨道和过孔。TritonRoute 报告的违规数从 15 降到 0。该结果只覆盖本次详细布线检查，未做代工厂签核。',
    '用下拉框追踪单个网络，或选择关键路径。全景中数据线按层着色，金色为时钟。切换 M2 和 M3，比较两层的主要走线方向。'],
  ['Filler','单元填充','389 个填充单元 · 补齐 2,642 个 site',
    '布局行共有 4,623 个 site。CTS 后功能单元与时钟相关单元占用 1,981 个。剩余空隙由不同宽度的 FILLCELL 填补，延续电源轨与地线轨。按型号筛选。注意 X2 在本版 LEF 中宽 0.19 µm，只占 1 个 site。',
    '切换填充前后，对比同一行的碎片。蓝色块只是物理占位。修复时序需要移动实例时，通常要先移除受影响的填充单元，再重新插入。'],
  ['Dummy','金属填充','M4 · 928 片浮空金属',
    'density_fill 只处理 M4。教学规则先尝试 0.6 µm 正方形，再尝试 0.3 µm。片间距为 0.4 µm，与已有金属间距为 0.5 µm。浮空金属也会影响寄生耦合。',
    '选择上方的局部窗口，比较填充前后。百分比根据 DEF 走线和填充矩形求并集，忽略过孔包围与端部延伸。该网格用于观察，不代表工艺签核窗口。'],
  ['STA','时序复核','OpenRCX · OpenSTA · 典型角',
    '这里回看金属填充前的提取结果。OpenRCX 生成 SPEF 后，OpenSTA 报告全设计最差 max / min 裕量为 +624.1 / +39.3 ps。图中高亮最紧的寄存器到寄存器 setup 路径。',
    '时序模型包含 50 ps 不确定度。高亮节奏不代表传播延时。沿高亮网络，从 reg_0_5 经 XOR 和 MUX 到 reg_1_3。源和目标时钟延迟约 80.0 与 80.1 ps。实际签核还需填充后重新提取、多模式多角检查。']
]
export const defaultMode=i=>['overview','cells','cells','clock','q0_5','overview','cells','metal4','path'][i]
export function choices(i,selected){
  const opts=modes.filter(([v])=>i===4?false:v==='clock'?i>=3:v==='path'?i>=5:v==='cells'?i>0:v.startsWith('metal')?i>=5:true)
  if(i>=4) for(const net of ['q0_5','x1_3','d1_3','en','clk','clknet_0_clk','clknet_3_1__leaf_clk'])opts.push([net,net])
  if(i===6)for(const w of [2,4,8,16,32])opts.push(['X'+w,'FILLCELL_X'+w])
  if(i===7)opts.push(['heat','密度窗口'])
  return opts.map(([v,title])=>`<option value="${v}" ${v===selected?'selected':''}>${title}</option>`).join('')
}
export function labDetails(i){
  if(i===6)return '<div class="fill-hist">'+[2,4,8,16,32].map(w=>{
    const count=Object.values(data.filler).filter(a=>a[0]==='FILLCELL_X'+w).length
    return `<button data-filter="X${w}"><strong>X${w}</strong><span>${count} 个</span><i style="width:${count/206*100}%"></i></button>`
  }).join('')+'</div>'
  if(i===7)return '<b>局部 M4 覆盖率 · 填充后</b><div class="windows">'+windows.map((win,j)=>
    `<button data-window="${j}" style="--level:${win.after*1.55}%">${win.after}%</button>`).join('')+'</div>'
  if(i===8)return '<div class="equation">数据到达 288.5 ps<br>要求到达 993.8 ps<br><strong>Setup 裕量 = 993.8 − 288.5 = +705.3 ps</strong></div>'
  return ''
}
