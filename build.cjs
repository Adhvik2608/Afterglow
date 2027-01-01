const fs=require('fs'),esbuild=require('esbuild')
const base=f=>fs.readFileSync(f).toString('base64')
let css='',license=''
for(let [font,name,styles] of [
 ['barlow','Barlow',['500','600','700']],['barlow-condensed','Barlow Condensed',['600','700','800','700i','800i']],['archivo-black','Archivo Black',['400']]
]){
 for(let st of styles){
  let w=parseInt(st),kind=st.endsWith('i')?'italic':'normal'
  css+='@font-face{font-family:"'+name+'";font-weight:'+w+';font-style:'+kind+';font-display:swap;src:url(data:font/woff2;base64,'+base('node_modules/@fontsource/'+font+'/files/'+font+'-latin-'+w+'-'+kind+'.woff2')+') format("woff2")}\n'
 }
 license+=fs.readFileSync('node_modules/@fontsource/'+font+'/LICENSE','utf8')+'\n'
}
license+=fs.readFileSync('node_modules/three/LICENSE','utf8')
license+=fs.readFileSync('fflate-LICENSE.txt','utf8')
let tracks=[1,2,3].map(i=>'data:audio/mpeg;base64,'+base('radio'+i+'.mp3'))
fs.writeFileSync('radio.js','export const tracks='+JSON.stringify(tracks))
let result=esbuild.buildSync({entryPoints:['main.js'],bundle:true,write:false,minify:true,target:['es2020'],legalComments:'inline'})
let html=fs.readFileSync('base.html','utf8').replace('/*SHELL*/',()=>fs.readFileSync('shell.css','utf8').replace('GRIDART',base('grid.webp'))+fs.readFileSync('pause-menu.css','utf8')).replace('/*FONTS*/',()=>css).replace('/*MAIN*/',()=>result.outputFiles[0].text.replace(/<\/script/ig,'<\\/script')).replace('</body>',()=>'<!--\n'+license.replaceAll('--','–')+'-->\n</body>')
fs.writeFileSync('Afterglow.html',html)
console.log(Math.round(html.length/1024)+' KiB')
