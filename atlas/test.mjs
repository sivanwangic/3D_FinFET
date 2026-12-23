import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'

const args = {}
if(process.env.BROWSER_PATH) {
  args.executablePath=process.env.BROWSER_PATH
  args.args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
}
const browser=await chromium.launch(args)
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.on('pageerror',error=>{errors.push(error);console.error(error)})
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());console.log(msg.text().slice(0,200))})
  const base=process.env.SITE_URL||new URL('../index.html',import.meta.url).href
  await page.goto(base)
  await page.waitForSelector('#tags button',{timeout:8000})
  async function capture(name){
    await page.waitForTimeout(400)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const boxes=await page.locator('#tags button:visible').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().toJSON()))
    for(const [i,a] of boxes.entries())for(const b of boxes.slice(i+1)){
      assert(a.right<=b.left||a.left>=b.right||a.top>=b.bottom||a.bottom<=b.top, 'overlapping annotations')
    }
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'})
  }
  assert.equal(await page.locator('#tags button').count(),7)
  await capture('home')
  const finMark=await page.locator('#leaders circle[fill="#0eb6c8"]').boundingBox()
  await page.mouse.click(finMark.x+finMark.width/2,finMark.y+finMark.height/2)
  assert.match(await page.innerText('.active'),/硅鳍/)
  await page.locator('#tags button').filter({hasText:'栅极'}).click()
  await page.locator('#tags button').filter({hasText:'硅鳍'}).click()
  assert.match(await page.innerText('.active'),/硅鳍/)
  await page.click('#explode')
  await page.waitForTimeout(700)
  await capture('exploded')
  await page.click('#reset')
  await page.click('#principle')
  await page.click('.lab button')
  assert.match(await page.innerText('.lab'),/反型沟道/)
  await capture('channel')
  await page.click('nav button:last-child')
  await page.waitForSelector('#tags button:nth-child(5):last-child')
  await capture('route')
  await page.click('#view')
  await page.click('#choices button:nth-child(2)')
  await page.click('#theme')
  await capture('dark')
  await page.click('#theme')
  const topic=title=>page.locator('#topics button').filter({hasText:title}).click()
  const tags=()=>page.locator('#tags button:visible').count()
  for(const [title,id,n] of [['标准单元','stdcell',6],['小型芯片','chip',5]]){
    await topic(title)
    await capture(id)
    assert.equal(await tags(),7)
    const markers=id==='stdcell'?[['#e6534b','电源轨'],['#2563cf','地线轨']]:[['#ef5955','电源网'],['#2876ef','地线网']]
    const centers=await page.evaluate(()=>Object.fromEntries(
      [...document.querySelectorAll('#leaders circle')].map(dot=>{
        const rect=dot.getBoundingClientRect()
        return [dot.getAttribute('fill'),[rect.x+rect.width/2,rect.y+rect.height/2]]
      })))
    for(const [color,part] of markers){
      await page.mouse.click(...centers[color])
      assert.ok((await page.innerText('.active')).includes(part),part)
    }
    await page.click('#principle')
    await page.click('.lab button')
    await capture(id+'-lab')
    assert.equal(await tags(),n)
    await page.click('.lab button')
    await page.click('#structure')
  }
  await topic('PR Flow')
  await capture('initial')
  assert.equal(await tags(),3)
  for(const [i,name,n] of [[1,'Place',3],[2,'CTS',5],[3,'Route',6],[4,'Filler',7],[5,'Dummy',8]]){
    await page.click('#next')
    await page.waitForFunction(n=>document.querySelectorAll('#tags button:not([hidden])').length===n,n)
    await page.waitForTimeout(1500)
    await capture(name)
    assert.match(await page.innerText('article h3'),new RegExp(name))
    if(i>=4){
      assert.ok(page.url().endsWith('#prflow/'+name.toLowerCase()))
      for(const count of [n-1,n]){
        await page.click('#compare')
        await page.waitForFunction(k=>document.querySelectorAll('#tags button:not([hidden])').length===k,count)
      }
    }
    await page.click('#structure')
    assert.equal(await page.locator('.part').count(),n)
    await page.click('#principle')
  }
  await page.click('#steps button:nth-child(5)')
  await page.click('#play')
  await page.waitForFunction(()=>document.querySelector('article h3').textContent.includes('Dummy'))
  assert.equal(await page.innerText('#play'),'重新播放')
  await page.click('#play')
  await page.waitForFunction(()=>document.querySelector('article h3').textContent.includes('Place'))
  await page.click('#play')
  assert.equal(await page.innerText('#play'),'自动播放')
  await page.setViewportSize({width:390,height:844})
  await page.click('#steps button:last-child')
  await page.waitForSelector('#tags button:last-child:visible')
  await capture('mobile-pr')
  await page.click('#library')
  await page.click('dialog section button')
  await page.setViewportSize({width:390,height:844})
  await capture('mobile')
  await page.click('#labels')
  assert.equal(await page.isVisible('#tags button'),false)
  await page.click('#reset')
  assert.equal(await page.isVisible('#tags button'),true)
  assert.deepEqual(errors,[])
  console.log('Tests passed',base)
} finally {await browser.close()}
