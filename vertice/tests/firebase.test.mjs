import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../../pages/firebase.js',import.meta.url),'utf8');
function open(search='',verified=true){
 const user={providerData:[{providerId:'google.com'}],uid:'trainer',email:'test@example.org',emailVerified:verified};
 const requests=[],writes=[];
 const db={
  getFirestore:()=>({}),collection:(_, ...p)=>p.join('/'),doc:(c,...p)=>[typeof c==='string'?c:'',...p].join('/'),
  getDocFromServer:async p=>{requests.push(p);return {exists:()=>true,data:()=>({email:user.email}),id:'a'}},
  getDocsFromServer:async p=>{requests.push(p);return {docs:[]}},
  where:(...p)=>p.join(' '),query:(c,w)=>c+' '+w,
  runTransaction:(_,fn)=>fn({get:()=>({exists:()=>true,data:()=>({_revision:1})}),set:(p,r)=>writes.push([p,r])})
 };
 const auth={GoogleAuthProvider:class{setCustomParameters(){}},signInWithPopup:async()=>({user}),
 EmailAuthProvider:{credential:(email,p)=>({email,p})},linkWithCredential:async(u,cred)=>{assert.equal(u.email,cred.email);u.providerData.push({providerId:'password'})},getAuth:()=>({currentUser:user}),setPersistence:async()=>{},onAuthStateChanged:()=>{},signInWithEmailAndPassword:async()=>({user}),sendEmailVerification:async()=>{},signOut:async()=>{}};
 const tables=['athletes','cycles','exercises','sessions','messages','assessments','payments'];
 const ctx={window:{},URL,URLSearchParams,location:{search,href:'https://example.org/Vertice/bezerk.html'},tables,blank:()=>Object.fromEntries(tables.map(t=>[t,[]])),$:()=>({value:'test'}),modules:[{initializeApp:()=>({})},auth,db]};
 runInNewContext(source.replace(/await Promise.all\(\['app'.*;/,'modules;'),ctx);
 return {api:ctx.window.Cloud,requests,writes}
}
test('Firebase simulado • convite só consulta perfil, treinos e mensagens do aluno',async()=>{
 const {api,requests,writes}=open('?coach=c&athlete=a');
 await api.init();await api.login('login');await api.read();
 assert.deepEqual(requests,['bezerk/c/athletes/a','bezerk/c/sessions athleteId == a','bezerk/c/messages athleteId == a']);
 await assert.rejects(api.put('sessions',{id:'s',athleteId:'b'}));
 await assert.rejects(api.put('athletes',{id:'a'}));
 await assert.rejects(api.remove('sessions','s',1));
 await api.put('sessions',{id:'s',athleteId:'a',_revision:1,done:true});
 assert.equal(writes[0][1]._revision,2)
});
test('Firebase simulado • e-mail não confirmado não abre o painel',async()=>{
 const {api,requests}=open('',false);await api.init();
 assert.match(await api.login('login'),/confirmação/);await assert.rejects(api.read());assert.equal(requests.length,0)
});
test('Firebase simulado • convite inválido não vira treinador',async()=>{
 await assert.rejects(open('?coach=c').api.init(),/incompleto/)
});
test('Firebase simulado • treinador verifica autorização e gera convite sem e-mail',async()=>{
 const {api,requests}=open();await api.init();await api.login('login');
 assert.deepEqual(requests,['/bezerkConfig/access']);
 assert.equal(api.invite('a'),'https://example.org/Vertice/bezerk.html?coach=trainer&athlete=a');
 await assert.rejects(api.put('sessions',{id:'s',_revision:3}),/alterado/)
});
test('Senha sugerida usa aleatoriedade do navegador e as quatro classes de caracteres',()=>{
 const js=readFileSync(new URL('../../pages/login.js',import.meta.url),'utf8');
 const generator=runInNewContext(js.slice(js.indexOf('function generatePassword'))+';generatePassword',{crypto});
 const samples=new Set(Array.from({length:100},generator));
 assert.equal(samples.size,100);
 for(const p of samples){
  assert.equal(p.length,22);
  for(const re of [/[A-Z]/,/[a-z]/,/[0-9]/,/[^a-zA-Z0-9]/])assert.match(p,re);
 }
});
test('Google simulado • só treinador pode adicionar senha e a ação não substitui a existente',async()=>{
 const {api}=open();await api.init();await api.login('google');assert.equal(api.canLink(),true);
 await api.linkPassword('fixture');assert.equal(api.canLink(),false);
 await assert.rejects(api.linkPassword('fixture'));
 const student=open('?coach=c&athlete=a').api;await student.init();await student.login('google');
 await assert.rejects(student.linkPassword('fixture'));
});
