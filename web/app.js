'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const number = n => Number(n||0).toLocaleString('pt-BR',{maximumFractionDigits:1});
const fmt = date => date ? date.slice(8,10)+'/'+date.slice(5,7) : '—';
const pages={painel:['◈','Painel do atleta'],macro:['◫','Macrociclo'],meso:['◧','Mesociclo'],micro:['▦','Microciclo'],agenda:['▤','Sessões'],biblioteca:['▥','Biblioteca']};
const names={macro:'Macrociclo',meso:'Mesociclo',micro:'Microciclo'};
const tables=['athletes','cycles','sessions','exercises'];
const blank=()=>Object.fromEntries(tables.map(k=>[k,[]]));
let user=null,data=blank(),aid='',date=Model.today(),period='semana',page='painel',ready=false,epoch=0,noticeTimer,query='';
const configured=Boolean(window.firebaseConfig?.projectId);
function msg(text){$('notice').textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',6000)}
const current=()=>data.athletes.find(x=>x.id===aid);
const mine=()=>data.sessions.filter(x=>x.athleteId===aid);
const storageKey='vertice-demo-v1';
function localData(){const raw=localStorage.getItem(storageKey);return raw?JSON.parse(raw):Model.demo()}
async function start(account){
 const turn=++epoch;user=account;ready=false;data=blank();aid='';render();
 try{let next=configured?blank():localData();if(account){const rows=await Promise.all(tables.map(k=>Cloud.list(k)));next=Object.fromEntries(tables.map((k,i)=>[k,rows[i]]))}
 if(turn!==epoch)return;data=next;aid=next.athletes[0]?.id||'';ready=Boolean(account)||!configured;render()}catch(e){if(turn===epoch){msg('Falha ao carregar: '+e.message);render()}}
}
async function save(table,obj){
 if(!ready||!tables.includes(table))throw Error('Faça login para salvar.');
 const turn=epoch;
 if(user)await Cloud.put(table,obj);
 if(turn!==epoch)throw Error('A conta foi alterada.');
 const next={...data,[table]:[...data[table].filter(x=>x.id!==obj.id),obj]};
 if(!configured)localStorage.setItem(storageKey,JSON.stringify(next));
 data=next;if(table==='athletes')aid=obj.id;if(table==='sessions')date=obj.date;
}
async function mediaDb(){return new Promise((ok,fail)=>{let r=indexedDB.open('vertice-midia',1);r.onupgradeneeded=()=>r.result.createObjectStore('videos');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}
async function localFile(file,id){let db=await mediaDb();try{return await new Promise((ok,fail)=>{let tx=db.transaction('videos',file?'readwrite':'readonly');let req=file?tx.objectStore('videos').put(file,id):tx.objectStore('videos').get(id);tx.oncomplete=()=>ok(file?id:req.result);tx.onabort=()=>fail(tx.error||Error('Falha no vídeo'));tx.onerror=()=>fail(tx.error)})}finally{db.close()}}
function context(){return {data,athlete:current(),date,save,refresh:()=>{render();msg('Alterações salvas')},upload:async f=>user?Cloud.upload(f):localFile(f,crypto.randomUUID()),video:async id=>user?Cloud.video(id):URL.createObjectURL(await localFile(null,id))}}
function openForm(type,extra){if(!ready)return msg(configured?'Entre com sua conta Google.':'Aguarde o carregamento.');if(!current()&&['session','cycle'].includes(type))return msg('Cadastre um atleta primeiro.');Forms[type](context(),extra)}
function nav(pageId){if(location.hash!=='#'+pageId){location.hash=pageId}else render()}
function toolbar(){return '<div class="tools"><div class="segments">'+['dia','semana','mês'].map(p=>'<button data-period="'+p+'" class="'+(period===p?'on':'')+'">'+p[0].toUpperCase()+p.slice(1)+'</button>').join('')+'</div><label>Referência <input id="date" type="date" value="'+date+'"></label></div>'}
function cycleCards(){let chain=Model.chain(data.cycles,aid,date);return '<div class="cycles">'+Object.entries(names).map(([lv,title])=>{let c=chain[lv];return '<button class="cycle" data-page="'+lv+'"><small>'+title+'</small><strong>'+esc(c?.name||'Sem ciclo')+'</strong><em>'+(c?fmt(c.start)+' – '+fmt(c.end):'Cadastrar')+'</em><span class="cycle-meter" title="Progresso do calendário"><b style="width:'+(c?Math.min(100,100*(Date.parse(date)-Date.parse(c.start)+86400000)/(Date.parse(c.end)-Date.parse(c.start)+86400000)):0)+'%"></b></span></button>'}).join('')+'</div>'}
function sessionList(sessions){return sessions.length?[...sessions].sort((a,b)=>a.date.localeCompare(b.date)).map(s=>'<div class="record"><div><small>'+fmt(s.date)+' · '+(s.done?'Realizado':'Planejado')+'</small><strong>'+esc(s.name)+'</strong><span class="muted">'+number(Model.totals([s]).kg)+' kg · '+number(s.minutes)+' min</span></div><button data-session="'+esc(s.id)+'">Abrir</button></div>').join(''):'<p class="muted">Nenhuma sessão neste período.</p>'}
function metrics(t,count){return '<div class="kpis">'+[['Volume de força',t.kg,'kg'],['Séries de força',t.sets,'séries'],['Carga realizada',t.au,'UA'],['Sessões',count,'']].map(([label,n,u])=>'<div class="kpi"><small>'+label+'</small><strong>'+number(n)+' <i>'+u+'</i></strong></div>').join('')+'</div>'}
function chart(sessions,r){let days=[];for(let d=r.start;d<=r.end;d=Model.shift(d,1))days.push({d,kg:Model.totals(sessions.filter(s=>s.date===d)).kg});const max=Math.max(1,...days.map(x=>x.kg));return '<section class="box"><h2>Volume por dia</h2><small>Carga externa · kg</small><div class="chart" role="img" aria-label="'+days.map(x=>fmt(x.d)+': '+number(x.kg)+' kg').join(', ')+'">'+days.map(x=>'<div class="column" title="'+fmt(x.d)+' · '+number(x.kg)+' kg"><div class="bar" style="height:'+100*x.kg/max+'%"></div></div>').join('')+'</div><div class="axis"><span>'+fmt(r.start)+'</span><span>Pico · '+number(max===1&&!days.some(x=>x.kg)?0:max)+' kg</span><span>'+fmt(r.end)+'</span></div></section>'}
function summaryGroups(t){let rows=Object.entries(t.groups).sort((a,b)=>b[1]-a[1]);return '<section class="box"><h2>Séries por grupamento</h2><p class="muted">Participação principal · força</p>'+rows.map(([g,n])=>'<div class="row"><span>'+esc(g)+'</span><b>'+number(n)+'</b></div><div class="track"><b style="width:'+100*n/Math.max(1,rows[0][1])+'%"></b></div>').join('')+(rows.length?'':'<p>Sem séries no período.</p>')+'</section>'}
function panel(){const a=current(),r=Model.range(date,period),sessions=mine().filter(s=>s.date>=r.start&&s.date<=r.end),t=Model.totals(sessions);const w=Model.range(date,'semana'),week=Model.totals(mine().filter(s=>s.date>=w.start&&s.date<=w.end));return '<section class="hero"><img alt="" src="web/quadra.jpg"><small>'+esc(a.sport)+'</small><h2>'+esc(a.name)+'</h2><p class="hero-team">'+esc(a.team)+'</p></section>'+cycleCards()+toolbar()+metrics(t,sessions.length)+'<div class="split">'+chart(sessions,r)+summaryGroups(t)+'</div><section class="box"><div class="row"><h2>Prescrição do período</h2><button data-profile>Editar atleta e meta</button></div><p>'+number(t.jumps)+' saltos · '+number(t.meters)+' m de corrida · '+number(t.seconds)+' s de exercícios por tempo</p><p class="muted">Meta semanal individual de força: '+number(week.sets)+' / '+number(a.target)+' séries. Volume inclui as sessões planejadas e realizadas, uma vez cada.</p></section><section class="box"><h2>Sessões no período</h2>'+sessionList(sessions)+'</section>'}
function cycles(){let list=data.cycles.filter(c=>c.athleteId===aid&&c.level===page).sort((a,b)=>a.start.localeCompare(b.start));return cycleCards()+'<section class="box"><h2>Períodos cadastrados</h2>'+list.map(c=>{let s=mine().filter(x=>x[page+'Id']===c.id),t=Model.totals(s);return '<details><summary class="record"><span><strong>'+esc(c.name)+'</strong>'+esc(c.start)+' a '+esc(c.end)+'</span><span>'+s.length+' sessões · '+number(t.kg)+' kg</span></summary>'+metrics(t,s.length)+sessionList(s)+'</details>'}).join('')+(list.length?'':'<p>Cadastre o primeiro período.</p>')+'</section>'}
function library(){let ex=data.exercises.filter(x=>(x.name+' '+x.group).toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));return '<div class="tools"><label>Buscar exercício <input id="query" type="search" value="'+esc(query)+'"></label></div><div class="cards">'+ex.map(x=>'<article class="box exercise-card"><div role="presentation" class="motion '+({força:'plates',salto:'jump',corrida:'lanes',tempo:'dial'}[x.kind]||'lanes')+'"><i></i><i></i><i></i></div><small>'+esc(x.kind)+' · '+esc(x.group)+'</small><h2>'+esc(x.name)+'</h2><p>'+esc(x.description)+'</p><button data-exercise="'+esc(x.id)+'">'+(x.video?'Ver vídeo e editar':'Ver e editar')+'</button></article>').join('')+(ex.length?'':'<p>Nenhum exercício encontrado.</p>')+'</div>'}
function render(){
 page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'painel';
 $('heading').textContent=pages[page][1];$('crumb').textContent=page==='biblioteca'?'Acervo do treinador':'Área do treinador';
 $('nav').innerHTML=Object.entries(pages).map(([k,[icon,label]])=>'<a class="navlink '+(page===k?'active':'')+'" href="#'+k+'"><span aria-hidden="true">'+icon+'</span>'+label+'</a>').join('');
 $('athlete').innerHTML=data.athletes.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')||'<option>Sem atletas</option>';$('athlete').value=aid;
 $('auth').textContent=user?'Sair da conta':'Conta Google';$('mode').textContent=user?'Conectado · '+(user.displayName||'Google'):(configured?'Firebase · desconectado':'Demonstração local');
 $('primary').textContent=page==='biblioteca'?'＋ Novo exercício':names[page]?'＋ Novo '+names[page].toLowerCase():'＋ Montar treino';
 const range=Model.range(date,period);
 $('content').innerHTML=!ready?'<section class="box">'+(configured&&!user?'Entre com Google para acessar seus atletas.':'Carregando dados…')+'</section>':page==='biblioteca'?library():!current()?'<section class="box"><h2>Seu elenco</h2><button data-athlete>Cadastre o primeiro atleta</button></section>':names[page]?cycles():page==='agenda'?toolbar()+'<section class="box"><h2>'+fmt(range.start)+' a '+fmt(range.end)+'</h2>'+sessionList(mine().filter(s=>s.date>=range.start&&s.date<=range.end))+'</section>':panel();
 if(window.drawArt&&$('art'))window.drawArt($('art'));
}
$('content').className='enter';
window.addEventListener('hashchange',()=>{if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(render);else render()});
$('athlete').onchange=e=>{aid=e.target.value;render()};
$('auth').onclick=async()=>{try{if(!configured)return msg('Prévia local. Para ativar o Google, siga o tutorial Firebase do projeto.');if(user)await Cloud.logout();else await Cloud.login()}catch(e){msg(e.message)}};
$('newAthlete').onclick=()=>openForm('athlete');
$('primary').onclick=()=>page==='biblioteca'?openForm('exercise'):names[page]?openForm('cycle',page):openForm('session');
$('content').onchange=e=>{if(e.target.id==='date'&&e.target.value){date=e.target.value;render()}};
$('content').oninput=e=>{if(e.target.id==='query'){query=e.target.value;render();$('query').focus()}};
$('content').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.page)nav(d.page);else if(d.period){period=d.period;render()}else if(d.exercise)openForm('exercise',data.exercises.find(x=>x.id===d.exercise));else if(d.session)openForm('session',mine().find(x=>x.id===d.session));else if('profile'in d)openForm('athlete',current());else if('athlete'in d)openForm('athlete')};
if(configured)Cloud.init(start).catch(e=>msg(e.message));else start(null);
