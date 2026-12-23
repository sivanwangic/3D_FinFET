import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import db from './src/pipeline.json' with {type:'json'}
import {windows} from './src/experiment.js'
const all={...db.cts,...db.filler},used=new Set()
for(const [,x,y,w] of Object.values(all)){
  assert.equal((x-3800)%380,0)
  assert.equal((y-2800)%2800,0)
  for(let i=x;i<x+w;i+=380){
    assert(i>=3800&&i<80180&&y>=2800&&y<67200)
    assert(!used.has(i+','+y))
    used.add(i+','+y)
  }
}
assert.equal(used.size,4623)
assert.equal(db.fill.length,928)
assert(windows.every(w=>Number(w.after)>Number(w.before)))
const args=process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}:{}
const browser=await chromium.launch(args)
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',err=>{errors.push(err);console.error(err)})
  const capture=async name=>{
    await page.waitForTimeout(350)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/lab-'+name+'.png'})
  }
  const url=process.env.SITE_URL||new URL('../index.html',import.meta.url).href
  await page.goto(url+'#openroad')
  await page.waitForSelector('#tags button',{state:'attached',timeout:5000})
  const scrub=async value=>page.locator('#seek').evaluate((slider,v)=>{
    slider.value=v
    slider.dispatchEvent(new Event('input'))
  },value)
  const progress=()=>page.locator('#seek').evaluate(el=>el.valueAsNumber)
  await page.waitForFunction(()=>document.querySelector('#seek').valueAsNumber>0)
  await page.click('#pause')
  const paused=await progress()
  await page.waitForTimeout(300)
  assert.equal(await progress(),paused)
  await page.selectOption('#speed','2')
  await scrub(930)
  await page.click('#play')
  await page.waitForSelector('#steps button:nth-child(2)[aria-pressed=true]',{timeout:15000})
  await page.click('#play')
  assert.equal(await page.innerText('#pause'),'播放')
  await page.selectOption('#speed','1')
  for(const step of ['Floorplan','GPL','Place','CTS','GRT','Route','Filler','Dummy','STA']){
    await page.locator('#steps button').filter({hasText:step}).click()
    assert.match(await page.innerText('article h3'),new RegExp(step))
    assert.equal(await page.innerText('#pause'),'暂停')
    await scrub(530)
    assert.equal(await page.innerText('#percent'),'53%')
    await page.click('#report')
    assert.ok((await page.textContent('dialog pre:last-child')).length>20)
    await page.click('#close')
    await capture(step)
    assert.equal(await progress(),530)
    await page.click('#finish')
    assert.equal(await progress(),1000)
    assert.equal(await page.innerText('#pause'),'重播')
    if(step==='Route'){
      await page.selectOption('#filter','overview')
      await scrub(500)
      await capture('wires')
    }
    if(step==='Filler'){
      assert.match(await page.innerText('[data-filter="X2"]'),/206/)
      await page.click('[data-filter="X16"]')
      await page.click('#compare')
      await page.click('#compare')
      await capture('filter')
    }
    if(step==='Dummy'){
      await page.click('[data-window="3"]')
      await capture('window')
      assert.match(await page.innerText('#reading'),/窗口 4/)
      await page.click('#compare')
      assert(await page.isHidden('#motion'))
      await capture('before')
      await page.click('#compare')
    }
  }
  await page.setViewportSize({width:390,height:844})
  await page.goto(url+'#openroad/dummy')
  await page.waitForSelector('#motion')
  await scrub(650)
  await capture('phone')
  await page.click('#pause')
  await page.waitForFunction(()=>document.querySelector('#seek').valueAsNumber>650)
  await page.click('#labels')
  await page.locator('#tags button:visible').first().click()
  await page.click('#principle')
  await page.locator('#topics button').filter({hasText:'PR Flow'}).click()
  assert(await page.isHidden('#motion'))
  await page.click('#steps button:last-child')
  await page.waitForSelector('#tags button:last-child:visible')
  assert.deepEqual(errors,[])
  console.log('Lab passed',url)
}finally{await browser.close()}
