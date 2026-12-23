import {build} from 'esbuild'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {lessons} from './src/lessons.js'
const models = Object.fromEntries(lessons.filter(l=>l.id!=="openroad").map(({id})=>[id,read('../modeling/output/'+id+'.glb').toString('base64')]))
const commands=read('../modeling/openroad/run.tcl','utf8').split('\n')
const sections=[[1,26],[27,28],[29,31],[32,37],[38,40],[41,42],[43,45],[53,54],[46,52]]
const tcl=sections.map(([start,end])=>commands.slice(start-1,end).join('\n'))
tcl[7]+='\n\n'+JSON.stringify(JSON.parse(read('../modeling/openroad/fill.json','utf8')),null,2)
const result = await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,define:{LAB_TCL:JSON.stringify(tcl),MODEL_DATA:JSON.stringify(models)}})
const page = read('src/page.html','utf8').replace('/*STYLE*/',()=>read('src/style.css','utf8'))
  .replace('/*JS*/',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script'))
writeFileSync('../index.html',page+'\n<!--\n'+read('node_modules/three/LICENSE','utf8')+'-->\n')
