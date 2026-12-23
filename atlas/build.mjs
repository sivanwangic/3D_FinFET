import {build} from 'esbuild'
import {readFileSync as read,writeFileSync} from 'node:fs'
import {lessons} from './src/lessons.js'
const models = Object.fromEntries(lessons.map(({id})=>[id,read('../modeling/output/'+id+'.glb').toString('base64')]))
const result = await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,define:{MODEL_DATA:JSON.stringify(models)}})
const page = read('src/page.html','utf8').replace('/*STYLE*/',()=>read('src/style.css','utf8'))
  .replace('/*JS*/',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script'))
writeFileSync('../index.html',page+'\n<!--\n'+read('node_modules/three/LICENSE','utf8')+'-->\n')
