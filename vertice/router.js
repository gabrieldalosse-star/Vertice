export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path.startsWith('/api/'))return api(request,{DB:env.DB,BUCKET:env.BUCKET,OWNER_EMAIL:env.OWNER_EMAIL});
  const key=path==='/'?'/index.html':path;
  if(!Object.hasOwn(files,key))return new Response('Página não encontrada',{status:404});
  const [type,body]=files[key];
  return new Response(Uint8Array.from(atob(body),c=>c.charCodeAt(0)),{headers:{'Content-Type':type,'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});
 }
}
