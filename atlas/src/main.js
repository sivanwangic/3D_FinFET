import reports from './reports.json' with {type:'json'}
import {lessons} from './lessons.js'
import {icon} from './icons.js'
import {defaultMode,choices,labDetails,windows,netStats} from './experiment.js'
import {setup} from './scene.js'

const $=s=>document.querySelector(s)
const viewer=$('#viewer'),dialog=$('dialog')
let lesson,stage,active,demo=false,step=0,timer=0
document.querySelectorAll('[data-i]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.i)))
const categories=[...new Set(lessons.map(l=>l.category))]
for(const c of categories){
  const b=document.createElement('button')
  const item=lessons.find(l=>l.category===c)
  b.innerHTML=icon(item.icon)+c
  b.onclick=()=>openLesson(item)
  $('nav').append(b)
}
let windowId=0
const physicalLab=()=>lesson?.id==='openroad'
const motion=$('#motion'),seek=$('#seek'),pause=$('#pause'),speed=$('#speed')
const seconds=[5,5,4,6,4,7,6,6,6]
let touring=false,running=false,position=1,hold=0
function playStage(value){
  running=value
  pause.textContent=value?'暂停':position===1?'重播':'播放'
}
function seekStage(t){
  position=t
  stage?.seekLab(t)
  seek.value=Math.round(t*1000)
  const percent=Math.floor(t*100)+'%'
  if($('#percent').textContent!==percent){
    $('#percent').textContent=percent
    seek.setAttribute('aria-valuetext',percent)
  }
  if(t===1)playStage(false)
}
function advanceLab(elapsed){
  if(document.hidden)return
  const dt=elapsed*Number(speed.value)
  if(running)seekStage(Math.min(1,position+dt/seconds[step]))
  else if(touring){
    hold+=dt
    if(step===lastStep())stopTour()
    else if(hold>=2)showStep(step+1)
  }
}
pause.onclick=()=>{
  const resume=!running
  stopTour()
  if(resume&&position===1)seekStage(0)
  playStage(resume)
}
seek.oninput=()=>{
  const t=seek.valueAsNumber/1000
  stopTour()
  seekStage(t)
  playStage(false)
}
$('#finish').onclick=()=>{stopTour();seekStage(1)}
function refreshLab(snapshot=false){
  if(!physicalLab())return
  const mode=$('#filter').value,before=$('#compare')?.getAttribute('aria-pressed')==='true'
  const animated=stage?.setLab(step,mode,windowId,before)
  motion.hidden=!animated
  hold=0
  const start=animated&&!snapshot&&(touring||!matchMedia('(prefers-reduced-motion: reduce)').matches)
  seekStage(start?0:1)
  playStage(start)
  readLab(mode,before)
}
function readLab(mode,before){
  const win=windows[windowId]
  const stats=netStats(mode)
  let detail='点击几何读取坐标 · XY 按 DEF 比例，层高与线端简化'
  if(mode==='heat')detail='窗口 '+(windowId+1)+' · M4 覆盖率 '+win.before+'% → '+win.after+'%'
  else if(stats.length)detail=step===4?'全局布线导引 · 分解视图查看层间关系':
    '线段总长 '+stats.length.toFixed(2)+' µm · '+stats.vias+' 个过孔'
  else if(mode==='path')detail='reg_0_5 → xor_1_3 → mux_1_3 → reg_1_3 · 含扇出支路'
  else if(mode==='clock'&&step===3)detail='网表拓扑 · 非物理走线'
  $('#reading').textContent=detail
  document.querySelectorAll('button[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===mode))
  document.querySelectorAll('button[data-window]').forEach((b,j)=>{
    b.setAttribute('aria-pressed',mode==='heat'&&j===windowId)
    b.textContent=windows[j][before?'before':'after']+'%'
  })
  if($('.windows'))$('.windows').previousElementSibling.textContent='局部 M4 覆盖率 · 填充'+(before?'前':'后')
}
$('#filter').onchange=()=>{stopTour();refreshLab()}
const lastStep=()=>lesson?.steps?.length-1
function stopTour(){
  clearInterval(timer)
  timer=0
  touring=false
  playStage(false)
  $('#play').textContent=step===lastStep()?'重新播放':'自动播放'
}
function showStep(index){
  step=index
  const real=physicalLab()
  if(!real)stage?.setStep(step)
  const [name,title,count,body,tip,link,source]=lesson.steps[index]
  const hash='#'+lesson.id+(index?'/'+name.toLowerCase():'')
  if(location.hash!==hash)history.replaceState(null,'',hash)
  Array.from($('#steps').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
  $('#play').textContent=timer||touring?'暂停播放':index===lastStep()?'重新播放':'自动播放'
  active=lesson.parts.filter(p=>(p.from||0)<=step&&step<=(p.until??Infinity)).at(-1).id
  tab(false)
  stage?.setSelected(null)
  const compare=real?[6,7].includes(index):index>=4
  $('article').innerHTML=`<h3>${name===title?'':name+' · '}${title}</h3><div class="stage-count">${count}</div>
    <p>${body}</p>${real?labDetails(index):''}<div class="lab"><div class="hint">${icon('bulb')}观察要点</div><p>${tip}</p>
    ${compare?'<button id="compare" aria-pressed="false">对比填充前</button>':''}
    <button id="next">${index===lastStep()?'回到起点':'下一步 · '+lesson.steps[index+1][0]}</button></div>
    <p class="disclaimer">${real?'OpenROAD v2.0-17598 · Nangate45 典型角。终态取自工具输出。GPL 起点为示意阵列，移动轨迹与显示顺序用于教学，未记录求解器迭代。':'本演示采用预设坐标和代表性连接，未运行真实布局布线或时序分析。'}</p>
    <a href="${link||lesson.ref}" target="_blank" rel="noopener noreferrer">${source||lesson.source}</a>`
  if(real){
    const report=document.createElement('button')
    report.className='border'
    report.id='report'
    report.textContent='查看 Tcl 与工具报告'
    report.onclick=()=>{
      stopTour()
      popup(name+' · 命令与输出','<h3>OpenROAD Tcl</h3><pre></pre><h3>运行结果节选</h3><pre></pre>')
      const [script,output]=dialog.querySelectorAll('pre')
      script.textContent=LAB_TCL[index]
      output.textContent=reports[index]
    }
    $('.stage-count').after(report)
    const prev=$('#filter').value
    $('#filter').innerHTML=choices(index,index===5&&netStats(prev).length?prev:defaultMode(index))
    document.querySelectorAll('button[data-filter],button[data-window]').forEach(b=>b.onclick=()=>{
      stopTour()
      if(b.dataset.window!=null)windowId=Number(b.dataset.window)
      $('#filter').value=b.dataset.filter||'heat'
      refreshLab()
    })
    refreshLab()
  }
  if($('#compare'))$('#compare').onclick=e=>{
    stopTour()
    const before=e.currentTarget.getAttribute('aria-pressed')==='false'
    e.currentTarget.setAttribute('aria-pressed',before)
    e.currentTarget.textContent=before?'恢复填充后':'对比填充前'
    if(real)refreshLab(true)
    else stage?.setStep(before?step-1:step,true)
  }
  if(!real){
    const link=document.createElement('a')
    link.href='#openroad/'+['floorplan','place','cts','route','filler','dummy'][index]
    link.className='lab-link'
    link.textContent='对照 OpenROAD 实验数据'
    $('.lab').after(link)
  }
  $('#next').onclick=()=>{stopTour();showStep((index+1)%lesson.steps.length)}
}
$('#play').onclick=()=>{
  if(timer||touring){stopTour();return}
  if(physicalLab()){
    touring=true
    hold=0
    if(step===lastStep())showStep(0)
    else if(motion.hidden)showStep(step)
    else{
      if(position===1)seekStage(0)
      playStage(true)
    }
    $('#play').textContent='暂停播放'
    return
  }
  if(step===lastStep())showStep(0)
  else if($('#compare')?.getAttribute('aria-pressed')==='true')showStep(step)
  $('#play').textContent='暂停播放'
  timer=setInterval(()=>{
    showStep(step+1)
    if(step===lastStep())stopTour()
  },4300)
}
function openLesson(item){
  stopTour()
  step=0
  lesson=item
  document.title=item.name+' '+item.title+' · 芯图谱'
  if(current()!==item||!location.hash)location.hash=item.id
  Array.from($('nav').children).forEach((el,i)=>el.setAttribute('aria-pressed',categories[i]===item.category))
  $('h1').innerHTML='<strong>'+item.name+'</strong>'+item.title
  const siblings=lessons.filter(l=>l.category===item.category)
  $('#topics').replaceChildren()
  if(siblings.length>1)for(const l of siblings){
    const b=document.createElement('button')
    b.textContent=l.short||'金属互连'
    b.setAttribute('aria-pressed',l===item)
    b.onclick=()=>openLesson(l)
    $('#topics').append(b)
  }
  stage?.setLesson(item)
  $('#timeline').hidden=!item.steps
  $('#labbar').hidden=!physicalLab()
  motion.hidden=true
  $('#viewer small').textContent=physicalLab()?'教学插值 · 层高放大':'示意模型 · 非等比例'
  $('#timeline').classList.toggle('experiment',physicalLab())
  $('#filter').replaceChildren()
  $('#principle').lastChild.textContent=item.steps?'阶段讲解':'工作原理'
  if(item.steps){
    $('#steps').innerHTML=item.steps.map(([name,title])=>`<button><span>${name}</span><small>${title}</small></button>`).join('')
    Array.from($('#steps').children).forEach((b,i)=>b.onclick=()=>{stopTour();showStep(i)})
    showStep(Math.max(0,item.steps.findIndex(([name])=>name.toLowerCase()===location.hash.split('/')[1])))
    return
  }
  $('article').innerHTML=`<h3>${item.intro}</h3><p>${item.body}</p><div class="lab"><p></p><button></button></div><h3>${item.more}</h3><p>${item.detail}</p><p>${item.note}</p><a target="_blank" rel="noopener noreferrer" href="${item.ref}">${item.source}</a>`
  $('.lab button').onclick=()=>setDemo(!demo)
  select(item.parts[0].id)
}
function setDemo(value){
  demo=value
  stage?.setDemo(value)
  $('.lab p').textContent=demo?lesson.on:lesson.off
  $('.lab button').textContent=demo?lesson.disable:lesson.enable
}
function tab(isParts){
  $('#structure').setAttribute('aria-pressed',isParts)
  $('#principle').setAttribute('aria-pressed',!isParts)
  $('#parts').hidden=!isParts
  $('article').hidden=isParts
  if(!lesson.steps)setDemo(false)

}
function select(id,reading){
  stopTour()
  if(lesson.steps&&id&&lesson.parts.find(p=>p.id===id).from>step)return
  if($('#compare')?.getAttribute('aria-pressed')==='true')$('#compare').click()
  if(physicalLab()&&reading)$('#reading').textContent=(position<1?'阶段终态 · ':'')+reading
  tab(true)
  active=id
  stage?.setSelected(id)
  $('#parts').replaceChildren()
  lesson.parts.filter(p=>(p.from||0)<=step&&step<=(p.until??Infinity)).forEach(p=>{
    const el=document.createElement('div'),chosen=id===p.id
    el.className='part'+(chosen?' active':'')
    el.innerHTML=`<button aria-expanded="${chosen}"><span class="dot" style="--color:${p.color}"></span>${p.title}<small>${p.en}</small>${icon('down')}</button>`
    if(chosen)el.insertAdjacentHTML('beforeend',`<div class="copy"><p>${p.text}</p><div class="hint">${icon('bulb')}${p.hint}</div></div>`)
    el.firstChild.onclick=e=>{
      select(chosen?null:p.id)
      if(e.detail===0)Array.from($('#parts').children).find(x=>x.textContent.includes(p.title))?.firstChild.focus()
    }
    $('#parts').append(el)
  })
}
$('#principle').onclick=()=>{tab(false);stage?.setSelected(null);if(physicalLab())readLab($('#filter').value,$('#compare')?.getAttribute('aria-pressed')==='true')}
$('#structure').onclick=()=>select(active||lesson.parts[0].id)
function popup(title,html){
  if(physicalLab())stopTour()
  $('dialog h2').textContent=title
  $('dialog section').innerHTML=html
  dialog.showModal()
  dialog.scrollTop=0
}
$('#help').onclick=()=>popup('操作指南',`<p>拖动模型改变视角，使用滚轮或双指捏合缩放。点击左上角的视图菜单，可以切换到正视、俯视或侧视。</p><p>点击模型部件、标注或结构列表查看解释。旋转时标注会跟随模型，锚点始终可见，包括被遮挡的部件。</p><p>用分解视图查看内部结构。切到工作原理可运行动画演示，点击复位图标回到初始视角。</p><p>在模型库切换课程。后端实验可拖动进度条、调速或跳到终态。自动播放会在每段结束后继续下一步。点选实例或走线可暂停并读取阶段终态的位置与网络。点击「查看 Tcl 与工具报告」可核对各阶段数据。PR Flow 可点选阶段或自动播放，点击部件时会停止自动切换阶段。所有模型均为教学示意，颜色用于区分部件。</p>`)
$('#library').onclick=()=>{
  popup('模型库',lessons.map(l=>`<button aria-pressed="${lesson===l}"><small>${l.category}</small>${l.name} · ${l.title}</button>`).join(''))
  Array.from($('dialog section').children).forEach((b,i)=>b.onclick=()=>{dialog.close();openLesson(lessons[i])})
}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
$('#theme').onclick=()=>{
  const dark=document.body.classList.toggle('dark')
  $('#theme').innerHTML=icon(dark?'sun':'moon')
  $('#theme').setAttribute('aria-label',dark?'切换浅色模式':'切换深色模式')
}
document.addEventListener('click',e=>{
  const show=$('#view').contains(e.target)&&$('#choices').hidden
  $('#choices').hidden=!show
  $('#view').setAttribute('aria-expanded',show)
})
$('#full').onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen()
  if(document.fullscreenEnabled){
    try{await viewer.requestFullscreen();return}catch{}
  }
  viewer.classList.toggle('expanded')
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    viewer.classList.remove('expanded')
    $('#choices').hidden=true
    $('#view').setAttribute('aria-expanded',false)
  }
})
const current=()=>lessons.find(l=>'#'+l.id===location.hash.split('/')[0])||lessons[0]
window.onhashchange=()=>{
  const next=current()
  if(lesson!==next||next.steps&&next.steps[step][0].toLowerCase()!==(location.hash.split('/')[1]||next.steps[0][0].toLowerCase()))openLesson(next)
}
openLesson(current())
setup(select,advanceLab).then(controller=>{
  stage=controller
  stage.setLesson(lesson)
  if(physicalLab())refreshLab()
  else if(lesson.steps)stage.setStep(step)
  stage.setSelected($('article').hidden?active:null)
  stage.setDemo(demo)
}).catch(error=>{console.error(error);$('#error').hidden=false})
