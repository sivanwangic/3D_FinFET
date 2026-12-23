import {lessons} from './lessons.js'
import {icon} from './icons.js'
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
const lastStep=()=>lesson?.steps?.length-1
function stopTour(){
  clearInterval(timer)
  timer=0
  $('#play').textContent=step===lastStep()?'重新播放':'自动播放'
}
function showStep(index){
  step=index
  stage?.setStep(step)
  const [name,title,count,body,tip,link,source]=lesson.steps[index]
  const hash='#prflow'+(index?'/'+name.toLowerCase():'')
  if(location.hash!==hash)history.replaceState(null,'',hash)
  Array.from($('#steps').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
  $('#play').textContent=timer?'暂停播放':index===lastStep()?'重新播放':'自动播放'
  active=lesson.parts.filter(p=>(p.from||0)<=step).at(-1).id
  tab(false)
  stage?.setSelected(null)
  $('article').innerHTML=`<h3>${name===title?'':name+' · '}${title}</h3><div class="stage-count">${count}</div>
    <p>${body}</p><div class="lab"><div class="hint">${icon('bulb')}观察要点</div><p>${tip}</p>
    ${index>=4?'<button id="compare" aria-pressed="false">对比填充前</button>':''}
    <button id="next">${index===lastStep()?'回到起点':'下一步 · '+lesson.steps[index+1][0]}</button></div>
    <p>本演示采用预设坐标和代表性连接，未运行真实布局布线或时序分析。</p>
    <a href="${link||lesson.ref}" target="_blank" rel="noopener noreferrer">${source||lesson.source}</a>`
  if($('#compare'))$('#compare').onclick=e=>{
    stopTour()
    const before=e.currentTarget.getAttribute('aria-pressed')==='false'
    e.currentTarget.setAttribute('aria-pressed',before)
    e.currentTarget.textContent=before?'恢复填充后':'对比填充前'
    stage?.setStep(before?step-1:step,true)
  }
  $('#next').onclick=()=>{stopTour();showStep((index+1)%lesson.steps.length)}
}
$('#play').onclick=()=>{
  if(timer){stopTour();return}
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
function select(id){
  stopTour()
  if(lesson.steps&&id&&lesson.parts.find(p=>p.id===id).from>step)return
  if($('#compare')?.getAttribute('aria-pressed')==='true')$('#compare').click()
  tab(true)
  active=id
  stage?.setSelected(id)
  $('#parts').replaceChildren()
  lesson.parts.filter(p=>(p.from||0)<=step).forEach(p=>{
    const el=document.createElement('div'),chosen=id===p.id
    el.className='part'+(chosen?' active':'')
    el.innerHTML=`<button aria-expanded="${chosen}"><span class="dot" style="--color:${p.color}"></span>${p.title}<small>${p.en}</small>${icon('down')}</button>`
    if(chosen)el.insertAdjacentHTML('beforeend',`<div class="copy"><p>${p.text}</p><div class="hint">${icon('bulb')}${p.hint}</div></div>`)
    el.firstChild.onclick=e=>{
      select(chosen?null:p.id)
      if(e.detail===0)$('#parts').children[lesson.parts.indexOf(p)].firstChild.focus()
    }
    $('#parts').append(el)
  })
}
$('#principle').onclick=()=>{tab(false);stage?.setSelected(null)}
$('#structure').onclick=()=>select(active||lesson.parts[0].id)
function popup(title,html){
  $('dialog h2').textContent=title
  $('dialog section').innerHTML=html
  dialog.showModal()
}
$('#help').onclick=()=>popup('操作指南',`<p>拖动模型改变视角，使用滚轮或双指捏合缩放。点击左上角的视图菜单，可以切换到正视、俯视或侧视。</p><p>点击模型部件、标注或结构列表查看解释。旋转时标注会跟随模型，锚点始终可见，包括被遮挡的部件。</p><p>用分解视图查看内部结构。切到工作原理可运行动画演示，点击复位图标回到初始视角。</p><p>在模型库切换课程。PR Flow 可点选阶段或自动播放，点击部件时会停止自动切换阶段。所有模型均为教学示意，颜色用于区分部件。</p>`)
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
  if(lesson!==next||next.steps&&next.steps[step][0].toLowerCase()!==(location.hash.split('/')[1]||'起点'))openLesson(next)
}
openLesson(current())
setup(select).then(controller=>{
  stage=controller
  stage.setLesson(lesson)
  if(lesson.steps)stage.setStep(step)
  stage.setSelected($('article').hidden?active:null)
  stage.setDemo(demo)
}).catch(error=>{console.error(error);$('#error').hidden=false})
