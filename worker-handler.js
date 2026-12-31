function media(request,index){
 const src=cuts[index],size=(src.length/4)*3-(src.endsWith('==')?2:src.endsWith('=')?1:0)
 const range=request.headers.get('Range')
 let start=0,end=size-1
 if(range){
   const bounds=/^bytes=(\d+)-(\d*)$/.exec(range)
   if(!bounds)return new Response(null,{status:416})
   start=+bounds[1];if(bounds[2])end=Math.min(end,+bounds[2])
   if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
 }
 const headers={'Accept-Ranges':'bytes','Content-Type':'audio/mpeg','Content-Length':String(end-start+1),'Cache-Control':'public, max-age=86400'}
 if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size
 let out=null
 if(request.method!=='HEAD'){
   const b=atob(src.slice(Math.floor(start/3)*4,Math.ceil((end+1)/3)*4))
   out=new Uint8Array(end-start+1)
   for(let i=0,k=start%3;i<out.length;i++)out[i]=b.charCodeAt(i+k)
 }
 return new Response(out,{status:range?206:200,headers})
}
export default {
 async fetch(request,env){
   const path=new URL(request.url).pathname
   if(path.startsWith('/api/'))return roomAPI(request,env)
   if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
   const audio=/^\/radio\/([1-3])\.mp3$/.exec(path)
   if(audio)return media(request,+audio[1]-1)
   if(path==='/favicon.ico')return new Response(null,{status:204})
   if(path!=='/'&&path!=='/index.html')return new Response('Not found',{status:404})
   return new Response(request.method==='HEAD'?null:html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})
 }
}
