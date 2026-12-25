import {DatabaseSync} from 'node:sqlite';
import http from 'node:http';
import worker from './worker/index.js';
 const db=new DatabaseSync(':memory:');
 function stmt(sql,params=[]){
  const v=()=>db.prepare(sql);
  return {bind:(...args)=>stmt(sql,args),run:()=>({meta:v().run(...params)}),all:()=>({results:v().all(...params)}),first:()=>v().get(...params)};
 }
 const bucket=new Map();
 const env={OWNER_EMAIL:'trainer@example.org',DB:{prepare:stmt,batch:xs=>xs.map(x=>x.run())},
 BUCKET:{put:async(k,v,opts)=>bucket.set(k,{body:await new Response(v).arrayBuffer(),...opts}),head:k=>({size:bucket.get(k).body.byteLength}),get:(k,opt)=>{
   const v=bucket.get(k),r=opt?.range;
   return {...v,size:v.body.byteLength,body:r?v.body.slice(r.offset,r.offset+r.length):v.body}
  }}};
http.createServer(async(req,res)=>{
 const body=[];for await(const chunk of req)body.push(chunk);
 const headers=new Headers(req.headers);
 headers.set('oai-authenticated-user-id','local-trainer');
 headers.set('oai-authenticated-user-email',env.OWNER_EMAIL);
 headers.delete('origin');
 const r=await worker.fetch(new Request('http://localhost'+req.url,{headers,method:req.method,body:body.length?Buffer.concat(body):undefined}),env);
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
}).listen(Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:3000),'127.0.0.1')
