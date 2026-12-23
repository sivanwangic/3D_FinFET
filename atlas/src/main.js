import {lessons} from './lessons.js'
import {icon} from './icons.js'
import {setup} from './scene.js'

const $=s=>document.querySelector(s)
const viewer=$('#viewer'),dialog=$('dialog')
let lesson,stage,active,demo=false
document.querySelectorAll('[data-i]').forEach(e=>e.insertAdjacentHTML('afterbegin',icon(e.dataset.i)))
const categories=[...new Set(lessons.map(l=>l.category))]
for(const c of categories){
  const b=document.createElement('button')
  const item=lessons.find(l=>l.category===c)
  b.innerHTML=icon(item.icon)+c
  b.onclick=()=>openLesson(item)
  $('nav').append(b)
}
function openLesson(item){
  lesson=item
  document.title=item.name+' '+item.title+' · 芯图谱'
  if(location.hash!=='#'+item.id)location.hash=item.id
  Array.from($('nav').children).forEach((el,i)=>el.setAttribute('aria-pressed',categories[i]===item.category))
  $('h1').innerHTML='<strong>'+item.name+'</strong>'+item.title
  stage?.setLesson(item)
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
  setDemo(false)
}
function select(id){
  tab(true)
  active=id
  stage?.setSelected(id)
  $('#parts').replaceChildren()
  lesson.parts.forEach(p=>{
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
$('#help').onclick=()=>popup('操作指南',`<p>拖动模型改变视角，使用滚轮或双指捏合缩放。点击左上角的视图菜单，可以切换到正视、俯视或侧视。</p><p>点击模型部件、标注或结构列表查看解释。旋转时标注会跟随模型，锚点始终可见，包括被遮挡的部件。</p><p>用分解视图查看内部结构。切到工作原理可运行动画演示，点击复位图标回到初始视角。</p><p>在模型库切换课程。所有模型均为教学示意，颜色用于区分部件。</p>`)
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
const current=()=>lessons.find(l=>'#'+l.id===location.hash)||lessons[0]
window.onhashchange=()=>{if(lesson!==current())openLesson(current())}
openLesson(current())
setup(select).then(controller=>{
  stage=controller
  stage.setLesson(lesson)
  stage.setSelected($('article').hidden?active:null)
  stage.setDemo(demo)
}).catch(error=>{console.error(error);$('#error').hidden=false})
