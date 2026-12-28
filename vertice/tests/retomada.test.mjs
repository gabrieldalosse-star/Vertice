import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const source=readFileSync(process.env.PLAYER_FILE || new URL('../public/web/player.js', import.meta.url),'utf8');

// Minimal node substitute for unit testing time and persisted exercise state only.
class Element {
  constructor(tag){
    this.tag=tag;this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attrs={};this.scrollTop=0;
    this.classList={toggle(){},add(){},remove(){}};
  }
  append(...elements){for(const el of elements)if(typeof el==='object'){this.children.push(el);el.parent=this}}
  get options(){return this.children}
  add(el){this.append(el)}
  addEventListener(event,fn){this['on'+event]=fn}
  closest(selector){return selector===this.tag?this:this.parent?.closest(selector)}
  appendChild(el){this.append(el);return el}
  replaceChildren(...els){this.children=[];this.append(...els)}
  setAttribute(k,v){this.attrs[k]=v}
  removeAttribute(k){delete this.attrs[k]}
  getAttribute(k){return this.attrs[k]}
  get firstChild(){return this.children[0]}
  all(){return [this,...this.children.flatMap(c=>c.all())]}
  querySelectorAll(sel){return this.all().filter(x=>sel.startsWith('.')?x.className?.split(' ').includes(sel.slice(1)):x.tag===sel)}
  querySelector(sel){return this.querySelectorAll(sel)[0]}
  getBoundingClientRect(){return {top:0,bottom:100}}
  setCustomValidity(msg){this.error=msg}
  checkValidity(){return !this.error && (!this.required || String(this.value??'')!=='')}
  reportValidity(){return this.checkValidity()}
  scrollIntoView(){} focus(){} showModal(){} remove(){}
  close(){this.onclose?.()}
  click(){return this.onclick?.({target:this,preventDefault(){},stopPropagation(){}})}
  typeValue(value){this.value=value;this.oninput?.({target:this})}
}
function workout(){
  const memory=new Map(),timers=new Set(),saved=[];
  let now=1234567890000,dlg;
  const events={addEventListener(){},removeEventListener(){}};
  const env={Option:class extends Element {constructor(label,value){super('option');this.textContent=label;this.value=value}},
    requestAnimationFrame:fn=>fn(),setTimeout:fn=>fn(),clearTimeout(){},window:{...events,matchMedia:()=>({matches:true})},document:{...events,body:new Element('body'),createElement:t=>new Element(t)},
    Date:class extends Date {static now(){return now}},setInterval:fn=>(timers.add(fn),fn),clearInterval:fn=>timers.delete(fn),
    localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)}};
  runInNewContext(source,env);
  const session={id:'session',athleteId:'a',date:'2026-12-28',name:'Força',minutes:45,items:['Supino','Remada'].map(name=>({name,kind:'força',group:'Força',sets:3,reps:8,kg:12,rest:60}))};
  const ctx={uid:'account',data:{exercises:[]},save:async (k,x)=>saved.push(x),refresh(){}};
  const open=()=>dlg=env.window.Player.open(ctx,session);
  const find=key=>dlg.all().find(x=>x.attrs['aria-label']===key||x.textContent===key);
  const click=key=>{const btn=find(key);assert.ok(btn,'Não encontrei '+key);return btn.click()};
  open();click('Iniciar treino');
  return {session,ctx,saved,open,find,click,memory,timers,active:()=>env.window.Player.active(ctx,session),
    advance:seconds=>{now+=seconds*1000;for(const tick of [...timers])tick()},
    close:()=>dlg.close(),all:()=>dlg.all(),elapsed:()=>dlg.querySelector('time')?.textContent};
}
test('Retomada conserva duração, descanso e edição de carga no mesmo aparelho',()=>{
  const w=workout();
  w.find('Carga em kg série 1').typeValue('20');
  w.click('Concluir Supino');
  w.click('Intervalo · 60 s');
  w.advance(15);w.close();
  assert.equal(w.timers.size,0);
  w.advance(25);w.open();
  assert.equal(w.elapsed(),'00:00:40');
  assert.ok(w.find('Pausa 00:20'));
  assert.ok(w.find('Desmarcar Supino'));
  assert.equal(Number(w.find('Carga em kg série 1').value),20);
  w.advance(20);
  assert.ok(w.find('Intervalo concluído'));
  w.close();
});
test('Rascunhos isolados por conta, prescrição e estado de conclusão',()=>{
  const w=workout();w.close();assert.ok(w.active());
  w.ctx.uid='outra';assert.equal(w.active(),0);w.ctx.uid='account';
  w.session.items[0].sets=4;assert.equal(w.active(),0);
  w.session.items[0].sets=3;w.session.done=true;assert.equal(w.active(),0);
});
test('Feedback em elaboração preserva o instante de finalizar e salva apenas exercícios concluídos',async()=>{
  const w=workout();
  w.find('Carga em kg série 1').typeValue('22');
  w.click('Concluir Supino');w.advance(300);w.click('Finalizar');
  w.find('PSE').typeValue('8');
  w.all().find(x=>x.tag==='textarea').typeValue('Boa sessão');
  w.close();w.advance(600);w.open();
  assert.equal(w.find('PSE').value,'8');
  assert.equal(w.all().find(x=>x.tag==='textarea').value,'Boa sessão');
  await w.click('Salvar treino');
  assert.equal(w.saved.length,1);assert.equal(w.saved[0].minutes,5);
  assert.equal(w.saved[0].actual.length,3);assert.equal(w.saved[0].actual[0].kg,22);
  assert.equal(w.saved[0].items[0].kg,12);assert.equal(w.active(),0);
});
test('Duração não preenchida usa tempo automático inclusive depois de reabrir',async()=>{
  const w=workout();
  w.click('Concluir Supino');w.advance(600);w.click('Finalizar');
  const minutes=w.find('Duração em minutos (opcional)') || w.find('Duração em minutos');
  assert.ok(minutes);assert.equal(minutes.required,false);
  minutes.typeValue('45');minutes.typeValue('');
  w.close();w.open();w.find('PSE').typeValue('0');
  w.all().find(x=>x.tag==='textarea').typeValue('Leve');
  await w.click('Salvar treino');
  assert.equal(w.saved.length,1);assert.equal(w.saved[0].minutes,10);
});
test('Tempo no formulário de feedback não é contado quando o aluno volta aos exercícios',()=>{
  const w=workout();
  w.click('Concluir Supino');w.advance(300);w.click('Finalizar');w.advance(120);
  w.close();w.advance(480);w.open();w.click('Voltar');w.advance(30);
  assert.equal(w.elapsed(),'00:05:30');
  w.close();w.open();assert.equal(w.elapsed(),'00:05:30');
  w.advance(3600);assert.equal(w.elapsed(),'01:05:30');w.close();
});
test('Um rascunho ilegível não impede abrir o treino',()=>{
  const w=workout();w.close();
  for(const k of w.memory.keys())w.memory.set(k,'{');
  assert.equal(w.active(),0);
  w.open();assert.ok(w.find('Iniciar treino'));w.close();
});
test('Correção manual é preservada após sair e continuar no feedback',async()=>{
  const w=workout();w.click('Concluir Supino');w.advance(600);w.click('Finalizar');
  w.find('Duração em minutos (opcional)').typeValue('42');
  w.close();w.advance(90);w.open();
  assert.equal(Number(w.find('Duração em minutos (opcional)').value),42);
  w.find('PSE').typeValue('7');w.all().find(x=>x.tag==='textarea').typeValue('Ok');
  await w.click('Salvar treino');
  assert.equal(w.saved[0].minutes,42);
});
