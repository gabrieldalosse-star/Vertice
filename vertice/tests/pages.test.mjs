import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
test('Pages abre sem redirecionamento e inclui recursos locais',()=>{
 const html=read('index.html');
 assert.doesNotMatch(html,/http-equiv="refresh"|chatgpt|location\.replace|web\/access.js|web\/gate.js/i);
 for(const [,path] of html.matchAll(/(?:src|href)="([^"]+)"/g))if(!path.startsWith('#'))assert.ok(read(path.split("?")[0]).length);
 for(const icon of JSON.parse(read('manifest.webmanifest')).icons)assert.ok(read(icon.src).length);
});
const tables=['athletes','sessions','cycles','exercises','messages','payments','assessments'];
const store=new Map();
const sandbox={tables,blank:()=>Object.fromEntries(tables.map(t=>[t,[]])),window:{},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}};
function open(){runInNewContext(read('pages/local.js'),sandbox);return sandbox.window.Cloud}
test('Treinador cria, aluno conclui e treinador recupera o treino no mesmo navegador',()=>{
 let db=open();
 db.put('athletes',{id:'a',name:'A'});db.put('athletes',{id:'b',name:'B'});
 db.put('sessions',{id:'w',athleteId:'a',done:false,items:[{exerciseId:"squat"}]});
 db.put('sessions',{id:'x',athleteId:'b',done:false,items:[{exerciseId:"squat"}]});
 db=open();db.select('a');const s=db.read().sessions;
 assert.equal(s.length,1);assert.equal(s[0].id,'w');
 db.put('sessions',{...s[0],done:true});
 assert.throws(()=>db.put('payments',{id:'a',athleteId:'a'}));
 db=open();assert.ok(db.read().sessions.find(x=>x.id==='w').done);
 assert.throws(()=>db.put('sessions',s[0]));
});
test('Código da entrada local é válido e não usa API externa',()=>{
 for(const name of ['pages/start.js','pages/local.js']){
  const source=read(name);new Function(source);assert.doesNotMatch(source,/fetch\(|chatgpt|\/api\//i);
 }
});
