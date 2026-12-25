import {api} from '../api.mjs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
function fixture(){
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
 return async(uid,path,body,status=200,email=uid+'@example.org',method=body?'PUT':'GET')=>{
  const headers={'Content-Type':'application/json'};
  if(uid) Object.assign(headers,{'oai-authenticated-user-id':uid,'oai-authenticated-user-email':email});
  if(status===206)headers.Range='bytes=0-1';
  if(method==='POST')Object.assign(headers,{'Content-Type':'video/mp4','Content-Length':String(body.length)});
  const req=new Request('https://example.org/api/'+path,{headers,method,body:method==='POST'?body:JSON.stringify(body)});
  const response=await api(req,env);
  const result=response.headers.get('Content-Type').includes('json')?await response.json():await response.text();
  assert.equal(response.status,status,path+' '+JSON.stringify(result));
  return result;
 };
}
const link='?coach=trainer&athlete=a';
const profile={name:'Aluno',email:'USER@example.org',_revision:0};
test('Identidade do proprietário, convite, isolamento, revisão e revogação',async()=>{
 const ask=fixture();
 await ask('','me',undefined,401);
 assert.equal((await ask('trainer','me')).isCoach,true);
 assert.equal((await ask('other','me',undefined,200,'trainer@example.org')).isCoach,false);
 await ask('user','data',undefined,403);
 await ask('trainer','athletes/a',profile);
 await ask('trainer','athletes/a',profile,409);
 await ask('trainer','athletes/b',{...profile,email:'b@example.org'});
 const me=await ask('user','me');
 assert.deepEqual(me.links,[{coach:'trainer',athlete:'a',name:'Aluno'}]);
 assert.equal(me.isCoach,false);
 assert.equal((await ask('user','data'+link)).athletes.length,1);
 await ask('other','data'+link,undefined,403,'user@example.org');
 await ask('user','data?coach=trainer&athlete=b',undefined,403);
 await ask('user','payments/p'+link,{_revision:0,athleteId:'a'},403);
 await ask('user','messages/m'+link,{_revision:0,athleteId:'a',author:'aluno',text:'Olá'});
 assert.equal((await ask('trainer','data')).messages[0].text,'Olá');
 await ask('trainer','athletes/a',{...profile,email:'',_revision:1});
 await ask('user','data'+link,undefined,403);
 await ask('trainer','messages/m',{_revision:1},200,undefined,'DELETE');
 assert.equal((await ask('trainer','data')).messages.length,0);
});
test('Treino, acesso restrito ao vídeo e execução sem modificar prescrição',async()=>{
 const ask=fixture();
 await ask('trainer','athletes/a',profile);
 const {path}=await ask('trainer','upload','clip',200,undefined,'POST');
 const video='video'+link+'&path='+path;
 await ask('user','data'+link);
 await ask('user',video,undefined,403);
 const s={_revision:0,athleteId:'a',name:'Força',date:'2026-12-25',minutes:30,items:[{sets:2,kg:10,reps:8,video:path}]};
 await ask('trainer','sessions/s',s);
 assert.equal(await ask('user',video),'clip');
 assert.equal(await ask('user',video,undefined,206),'cl');
 const submission={...s,_revision:1,done:true,minutes:22,rpe:5,feedback:'OK',name:'X',items:[],actual:[{itemIndex:0,setNumber:1,kg:11,reps:7}]};
 const saved=await ask('user','sessions/s'+link,submission);
 assert.equal(saved.name,s.name);
 assert.equal(saved.items[0].sets,2);
 assert.equal(saved.actual[0].kg,11);
 assert.equal(saved.planned.minutes,30);
 await ask('user','sessions/s'+link,{...submission,_revision:2},409);
});
