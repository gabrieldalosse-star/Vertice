const fs = require("node:fs"),vm = require("node:vm"),assert=require("node:assert/strict");
const source=fs.readFileSync(require("node:path").join(__dirname,"../public/web/player.js"),"utf8");
let focused,scrolled;
class E{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.style={};this.dataset={};this.textContent="";this.scrollTop=0;this.className="";this.classList={toggle:(key,set)=>{if(!set)this.classList.remove(key);else this.classList.add(key)},remove:key=>this.className=this.className.split(" ").filter(x=>x!==key).join(" "),add:key=>{if(!this.classList.contains(key))this.className+=" "+key},contains:key=>this.className.split(" ").includes(key)}}
 append(...kids){for(const x of kids){x.parentNode=this;this.children.push(x)}}
 replaceChildren(...kids){this.children=[];this.append(...kids)}
 get options(){return this.children}
 add(o){this.append(o)}
 get selectedIndex(){return this.children.findIndex(x=>String(x.value)===String(this.value))}
 set selectedIndex(i){this.value=this.children[i]?.value}
 addEventListener(k,f){this["on"+k]=f}
 get firstChild(){return this.children[0]}
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]}
 removeAttribute(k){delete this.attrs[k]}
 showModal(){this.open=true}
 close(){this.open=false;this.onclose?.()}
 remove(){this.parentNode.children=this.parentNode.children.filter(x=>x!==this)}
 matches(select){return select.split(/, */).some(s=>s.startsWith(".")?this.classList.contains(s.slice(1)):s.toUpperCase()===this.tagName)}
 querySelectorAll(sel){return this.children.flatMap(c=>[...(c.matches(sel)?[c]:[]),...c.querySelectorAll(sel)])}
 querySelector(sel){return this.querySelectorAll(sel)[0]}
 closest(sel){return this.matches(sel)?this:this.parentNode?.closest(sel)}
 getBoundingClientRect(){return {top:0,bottom:200,height:200}}
 scrollIntoView(){scrolled=this}
 focus(){focused=this}
 click(){if(!this.disabled)this.onclick?.({target:this,currentTarget:this,preventDefault(){},stopPropagation(){}})}
 checkValidity(){return !this.required||String(this.value??'').length>0}
 reportValidity(){return this.checkValidity()}
 setCustomValidity(){}
}
let now=1000000000;const map = new Map();
const window={matchMedia:()=>({matches:true}),addEventListener(){},removeEventListener(){}},document={...window,body:new E("body"),createElement:tag=>new E(tag)},localStorage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
vm.runInNewContext(source,{Option: class extends E{constructor(label,value){super("option");this.textContent=label;this.value=value}},window,document,localStorage,Date:class extends Date{static now(){return now}},URL,console,requestAnimationFrame:fn=>fn(),setInterval(){},clearInterval(){},setTimeout:fn=>fn(),clearTimeout(){}});
const session={id:"foo",athleteId:"a",name:"Test",date:"2026-12-28",minutes:45,items:[1,2,3,4].map(i=>({name:"Ex"+i,group:"Pernas",kind:"força",sets:3,reps:8,kg:12}))},ctx={uid:"user",data:{exercises:[]}};
const state=()=>JSON.parse(Array.from(map.values())[0]);
const buttons=()=>document.body.querySelectorAll("button");
const find=reg=>buttons().find(b=>reg.test((b.attrs["aria-label"]||"")+" "+b.textContent));
function hit(reg){const b=find(reg);if(!b)throw Error("Ausente "+reg+" em "+buttons().map(b=>b.attrs['aria-label']||b.textContent));b.click()}
function check(i,done=[]){const s=state();assert.equal(s.index,i,'exercício atual');assert.equal(s.startedAt,1000000000,'cronômetro');assert.deepEqual(s.rows.map(rows=>rows.map(r=>r.checked)),session.items.map((x,j)=>Array(3).fill(done.includes(j))),'não alterar marcações');}
const test=require("node:test");
// Mini DOM local. Não mede layout, animação ou tamanho de toque.
test("Anterior, Próximo e lista preservam as séries, a posição e o cronômetro",()=>{
  let dlg=window.Player.open(ctx,session);
  hit(/Iniciar treino/i); check(0);
  now+=12000;
  hit(/Concluir Ex1/i); check(1,[0]);
  hit(/Anterior/i); check(0,[0]);
  assert.equal(find(/Anterior/i).disabled,true);
  hit(/Anterior/i); check(0,[0]);
  hit(/Próximo/i); check(1,[0]);
  hit(/Próximo/i); check(2,[0]);
  hit(/Próximo/i); check(3,[0]);
  assert.equal(find(/Próximo/i).disabled,true);
  hit(/Próximo/i); check(3,[0]);
  hit(/Anterior/i); check(2,[0]);
  dlg.close();
  now+=60000;
  dlg=window.Player.open(ctx,session); check(2,[0]);
  assert.equal(dlg.querySelector("time").textContent,"00:01:12");
  hit(/Anterior/i); check(1,[0]);
  hit(/Concluir Ex2/i); check(2,[0,1]);
  hit(/Finalizar/i);
  const minutes=dlg.querySelectorAll("input").find(i=>i.attrs["aria-label"]?.includes("Duração"));
  assert.equal(minutes.required,false);
  now+=30000;
  hit(/Voltar/i); check(2,[0,1]);
  assert.equal(dlg.querySelector("time").textContent,"00:01:12");
  const select=dlg.querySelector("select");
  select.value="3";select.onchange({target:select});check(3,[0,1]);
  select.value="0";select.onchange({target:select});check(0,[0,1]);
  hit(/Desmarcar Ex1/i);check(0,[1]);
  dlg.close();
});
test("Retomada do intervalo após marcação fora de ordem",()=>{
  map.clear();now=1000000000;
  let dlg=window.Player.open(ctx,session);
  hit(/Iniciar treino/i);check(0);
  now+=12000;
  hit(/Concluir Ex1/i);check(1,[0]);
  hit(/Concluir Ex3/i);check(3,[0,2]);
  hit(/Concluir Ex4/i);check(1,[0,2,3]);
  buttons().filter(x=>x.className==="vp-interval")[1].click();
  const end=state().until;
  dlg.close();now+=30000;
  dlg=window.Player.open(ctx,session);check(1,[0,2,3]);
  assert.equal(state().until,end);
  assert.equal(dlg.querySelector("time").textContent,"00:00:42");
  hit(/Finalizar/i);hit(/Voltar/i);check(1,[0,2,3]);
  hit(/Desmarcar Ex1/i);check(0,[2,3]);
  dlg.close();
});
