import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {api} from '../api.mjs';
import '../public/web/model.js';

const link='?coach=coach&athlete=ana';
const plan={_revision:0,name:'Treino A',date:'2026-12-28',minutes:45,athleteId:'ana',items:[
 {exerciseId:'squat',kind:'força',group:'Pernas',sets:2,kg:20,reps:10},
 {exerciseId:'row',kind:'força',group:'Costas',sets:3,kg:12,reps:8}
]};
const partial={_revision:1,athleteId:'ana',done:true,rpe:7.5,minutes:23,feedback:'Bom',
 actual:[{itemIndex:0,setNumber:1,kg:25,reps:8},{itemIndex:0,setNumber:2,kg:22,reps:7}]};

async function setup(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 function prepare(sql,args=[]){
   const stmt=()=>db.prepare(sql);
   return {bind:(...values)=>prepare(sql,values),run:()=>({meta:stmt().run(...args)}),
    first:()=>stmt().get(...args),all:()=>({results:stmt().all(...args)})};
 }
 const env={DB:{prepare,batch:queries=>queries.map(q=>q.run())},OWNER_EMAIL:'coach@example.org'};
 async function send(user,path,body,status=200){
   const req=new Request('https://test.example.org/api/'+path,{
     method:body?'PUT':'GET',body:JSON.stringify(body),headers:{'content-type':'application/json',
       'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.org'}
   });
   const response=await api(req,env);
   const data=await response.json();
   assert.equal(response.status,status,path+' '+JSON.stringify(data));
   return data;
 }
 await send('coach','athletes/ana',{_revision:0,name:'Ana',email:'ana@example.org'});
 await send('coach','sessions/s',plan);
 await send('ana','data'+link);
 return send;
}

test('Parcial usa as séries concluídas e o tempo efetivo, preservando a prescrição',async t=>{
 const send=await setup(t);
 const saved=await send('ana','sessions/s'+link,partial);
 assert.equal(saved.planned.minutes,45);
 assert.deepEqual(saved.items,plan.items);
 const totals=Model.totals((await send('coach','data')).sessions);
 assert.equal(totals.au,23*7.5);
 assert.equal(totals.kg,25*8+22*7);
 assert.equal(totals.sets,2);
 assert.deepEqual(totals.groups,{Pernas:2});
 await send('ana','sessions/s'+link,{...partial,_revision:saved._revision},409);
});

test('Duração e PSE nos limites, inclusive esforço zero',async t=>{
 const send=await setup(t);
 for(const [minutes,rpe] of [[1,0],[1440,10]]){
   const id='sessions/s'+minutes;
   await send('coach',id,plan);
   const result=await send('ana',id+link,{...partial,minutes,rpe});
   assert.equal(result.rpe,rpe);
   assert.equal(Model.totals([result]).au,minutes*rpe);
 }
});

test('O servidor recebe tempo calculado e recusa duração e esforço inválidos sem gravar',async t=>{
 const send=await setup(t);
 for(const [field,values] of [['minutes',[undefined,null,'',0,-1,1441]],['rpe',[undefined,null,'',-1,10.5]]]){
  for(const value of values)await send('ana','sessions/s'+link,{...partial,[field]:value},400);
 }
 const result=(await send('ana','data'+link)).sessions[0];
 assert.equal(result._revision,1);
 assert.equal(result.minutes,45);
 assert.ok(!result.done);
});

test('Treino incompleto não pode registrar séries duplicadas, inexistentes ou vazias',async t=>{
 const send=await setup(t);
 const row=partial.actual[0];
 for(const actual of [[],[row,row],[{...row,setNumber:3}],[{...row,itemIndex:2}],[{...row,kg:null}]]){
   await send('ana','sessions/s'+link,{...partial,actual},400);
 }
});

test('Visão do aluno separa exercícios, mensagens e sessões e exclui os dados administrativos',async t=>{
 const send=await setup(t);
 await send('coach','athletes/bia',{_revision:0,name:'Bia',email:'bia@example.org'});
 await send('coach','sessions/b',{...plan,athleteId:'bia',items:[{...plan.items[0],exerciseId:'jump'}]});
 await send('coach','messages/b',{_revision:0,athleteId:'bia',text:'Apenas Bia',createdAt:'2026-12-28'});
 for(const id of ['jump','squat']) await send('coach','exercises/'+id,{_revision:0,name:id});
 for(const kind of ['assessments','payments']) await send('coach',kind+'/a',{_revision:0,athleteId:'ana',date:plan.date,notes:'Privado'});
 const data=await send('ana','data'+link);
 assert.deepEqual(data.athletes.map(x=>x.id),['ana']);
 assert.deepEqual(data.sessions.map(x=>x.id),['s']);
 assert.deepEqual(data.exercises.map(x=>x.id),['squat']);
 for(const kind of ['assessments','payments','messages'])assert.deepEqual(data[kind],[]);
 await send('ana','sessions/b'+link,partial,403);
 await send('ana','sessions/b'+link,{...partial,athleteId:'bia'},403);
});
