'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const number = n => Number(n||0).toLocaleString('pt-BR',{maximumFractionDigits:1});
const fmt = date => date ? date.slice(8,10)+'/'+date.slice(5,7) : '—';
const names={macro:'Macrociclo',meso:'Mesociclo',micro:'Microciclo'};
const tables=['athletes','cycles','sessions','exercises','assessments','payments','messages'];
const blank=()=>Object.fromEntries(tables.map(k=>[k,[]]));
let user=null,data=blank(),aid='',date=Model.today(),period='semana',page='painel',ready=false,epoch=0,noticeTimer,query='';
let configured=true;
function msg(text){$('notice').textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').textContent='',6000)}
const current=()=>data.athletes.find(x=>x.id===aid);
const mine=()=>data.sessions.filter(x=>x.athleteId===aid);
const storageKey='vertice-example-v3';
function localData(){const raw=localStorage.getItem(storageKey);return {...blank(),...(raw?JSON.parse(raw):Model.demo())}}
async function start(account){
 document.querySelectorAll("dialog[open]").forEach(d=>d.close());preview=false;const turn=++epoch;user=account;ready=false;data=blank();aid='';render();
 try{const next=account?await Cloud.read():localData();
 if(turn!==epoch)return;
 install(next);ready=Boolean(account)||!configured;render()}catch(e){if(turn===epoch){ready=false;render();$('content').textContent='Falha ao carregar: '+e.message}}
}
function install(next){
 if(!Cloud.student){
 const builtins=Model.demo().exercises;
 const groups={'Peitoral':['Flexão de braço','Supino reto com barra','Supino inclinado'],Costas:['Remada cavalinho','Barra fixa','Puxada frontal'],Ombros:['Desenvolvimento','Elevação lateral','Face pull'],Quadríceps:['Agachamento frontal','Avanço','Leg press','Agachamento búlgaro'],Glúteos:['Elevação pélvica'],Panturrilhas:['Panturrilha em pé'],Tronco:['Pallof press','Abdominal na máquina','Prancha com toque nos ombros'],Braços:['Rosca direta','Tríceps na polia'],Potência:['Hang power clean','Push press'],Saltos:['Salto no caixote','Salto de ataque','Salto vertical']};
 Object.entries(groups).forEach(([group,list])=>list.forEach((name,i)=>builtins.push({id:'vx-'+group.normalize('NFD').replace(/[^a-zA-Z]/g,'')+'-'+i,name,group,kind:group==='Saltos'?'salto':'força',description:'',video:''})));
 for(const item of builtins)if(!next.exercises.some(x=>x.id===item.id))next.exercises.push(item)
 }
 data=next;if(!current())aid=next.athletes[0]?.id||'';
}
async function save(table,obj){
 if(!ready||!tables.includes(table))throw Error('Faça login para salvar.');
 const turn=epoch;
 if(preview&&user)throw Error('Prévia do treinador. Nenhuma alteração foi registrada.');
 if(user)obj=await Cloud.put(table,obj);
 if(turn!==epoch)throw Error('A conta foi alterada.');
 const next={...data,[table]:[...data[table].filter(x=>x.id!==obj.id),obj]};
 if(!configured)localStorage.setItem(storageKey,JSON.stringify(next));
 data=next;if(table==='athletes')aid=obj.id;if(table==='sessions')date=obj.date;
}
async function mediaDb(){return new Promise((ok,fail)=>{let r=indexedDB.open('vertice-midia',1);r.onupgradeneeded=()=>r.result.createObjectStore('videos');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}
async function localFile(file,id){let db=await mediaDb();try{return await new Promise((ok,fail)=>{let tx=db.transaction('videos',file?'readwrite':'readonly');let req=file?tx.objectStore('videos').put(file,id):tx.objectStore('videos').get(id);tx.oncomplete=()=>ok(file?id:req.result);tx.onabort=()=>fail(tx.error||Error('Falha no vídeo'));tx.onerror=()=>fail(tx.error)})}finally{db.close()}}
function context(){return {data,uid:(user?.uid||'local')+(preview?'-preview':''),athlete:current(),date,save,refresh:()=>{render();msg('Alterações salvas')},upload:async f=>user?Cloud.upload(f):localFile(f,crypto.randomUUID()),video:async id=>user?Cloud.video(id):URL.createObjectURL(await localFile(null,id))}}
function openForm(type,extra){if(!ready)return msg(configured?'Entre com sua conta Google.':'Aguarde o carregamento.');if(!current()&&['session','cycle'].includes(type))return msg('Cadastre um atleta primeiro.');Forms[type](context(),extra)}
function nav(pageId){if(location.hash!=='#'+pageId){location.hash=pageId}else render()}
function toolbar(){return '<div class="tools"><div class="segments">'+['dia','semana','mês'].map(p=>'<button data-period="'+p+'" class="'+(period===p?'on':'')+'">'+p[0].toUpperCase()+p.slice(1)+'</button>').join('')+'</div><label>Referência <input id="date" type="date" value="'+date+'"></label></div>'}
function cycleCards(){let chain=Model.chain(data.cycles,aid,date);return '<div class="cycles">'+Object.entries(names).map(([lv,title])=>{let c=chain[lv];return '<button class="cycle" data-page="'+lv+'"><small>'+title+'</small><strong>'+esc(c?.name||'Sem ciclo')+'</strong><em>'+(c?fmt(c.start)+' – '+fmt(c.end):'Cadastrar')+'</em><span class="cycle-meter" title="Progresso do calendário"><b style="width:'+(c?Math.min(100,100*(Date.parse(date)-Date.parse(c.start)+86400000)/(Date.parse(c.end)-Date.parse(c.start)+86400000)):0)+'%"></b></span></button>'}).join('')+'</div>'}
function metrics(t,count){return '<div class="kpis">'+[['Volume de força',t.kg,'kg'],['Séries de força',t.sets,'séries'],['Carga realizada',t.au,'UA'],['Sessões',count,'']].map(([label,n,u])=>'<div class="kpi"><small>'+label+'</small><strong>'+number(n)+' <i>'+u+'</i></strong></div>').join('')+'</div>'}
function chart(sessions,r){let days=[];for(let d=r.start;d<=r.end;d=Model.shift(d,1))days.push({d,kg:Model.totals(sessions.filter(s=>s.date===d)).kg});const max=Math.max(1,...days.map(x=>x.kg));return '<section class="box"><h2>Volume por dia</h2><small>Carga externa · kg</small><div class="chart" role="img" aria-label="'+days.map(x=>fmt(x.d)+': '+number(x.kg)+' kg').join(', ')+'">'+days.map(x=>'<div class="column" title="'+fmt(x.d)+' · '+number(x.kg)+' kg"><div class="bar" style="height:'+100*x.kg/max+'%"></div></div>').join('')+'</div><div class="axis"><span>'+fmt(r.start)+'</span><span>Pico · '+number(max===1&&!days.some(x=>x.kg)?0:max)+' kg</span><span>'+fmt(r.end)+'</span></div></section>'}
function summaryGroups(t){let rows=Object.entries(t.groups).sort((a,b)=>b[1]-a[1]);return '<section class="box"><h2>Séries por grupamento</h2><p class="muted">Participação principal · força</p>'+rows.map(([g,n])=>'<div class="row"><span>'+esc(g)+'</span><b>'+number(n)+'</b></div><div class="track"><b style="width:'+100*n/Math.max(1,rows[0][1])+'%"></b></div>').join('')+(rows.length?'':'<p>Sem séries no período.</p>')+'</section>'}
function cycles(){let list=data.cycles.filter(c=>c.athleteId===aid&&c.level===page).sort((a,b)=>a.start.localeCompare(b.start));return cycleCards()+'<section class="box"><h2>Períodos cadastrados</h2>'+list.map(c=>{let s=mine().filter(x=>x[page+'Id']===c.id),t=Model.totals(s);return '<details><summary class="record"><span><strong>'+esc(c.name)+'</strong>'+esc(c.start)+' a '+esc(c.end)+'</span><span>'+s.length+' sessões · '+number(t.kg)+' kg</span></summary>'+metrics(t,s.length)+sessionList(s)+'</details>'}).join('')+(list.length?'':'<p>Cadastre o primeiro período.</p>')+'</section>'}
function library(){let ex=data.exercises.filter(x=>(x.name+' '+x.group).toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));return '<div class="tools"><label>Buscar exercício <input id="query" type="search" value="'+esc(query)+'"></label></div><div class="cards">'+ex.map(x=>'<article class="box exercise-card"><div role="presentation" class="motion '+({força:'plates',salto:'jump',corrida:'lanes',tempo:'dial'}[x.kind]||'lanes')+'"><i></i><i></i><i></i></div><small>'+esc(x.kind)+' · '+esc(x.group)+'</small><h2>'+esc(x.name)+'</h2><p>'+esc(x.description)+'</p><button data-exercise="'+esc(x.id)+'">'+(x.video?'Ver vídeo e editar':'Ver e editar')+'</button></article>').join('')+(ex.length?'':'<p>Nenhum exercício encontrado.</p>')+'</div>'}
const routes={
 painel:['Início','M3 10L12 3 21 10V21H15V14H9V21H3Z'],
 agenda:['Treinos','M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20M8 15H11'],
 alunos:['Alunos','M3 21V19Q3 14 9 14T15 19V21M9 4a4 4 0 1 0 .01 0M16 5Q22 8 16 12M18 15Q22 16 21 21'],
 biblioteca:['Exercícios','M2 10V14M5 6V18H8V6ZM8 12H16M16 6V18H19V6ZM22 10V14'],
 macro:['Periodização','M2 7L12 2 22 7 12 12ZM2 12L12 17 22 12M2 17L12 22 22 17'],
 evolucao:['Evolução','M4 20V13M12 20V4M20 20V9'],
 avaliacoes:['Avaliações','M8 5H4V21H20V5H16M8 3H16V7H8ZM8 13L11 16 16 11'],
 mensagens:['Mensagens','M3 4H21V18H9L3 22ZM8 9H16M8 13H13'],
 financeiro:['Financeiro','M3 5H21V19H3ZM3 10H21M7 15H11'],
 mais:['Mais','M4 6H20M4 12H20M4 18H20']
};
let preview=false;
const student=()=>preview||!!Cloud.student;
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+routes[k][1]+'"/></svg>';
const accessible=()=>student()?['painel','agenda','mensagens','evolucao','mais']:Object.keys(routes);
const ordered=xs=>[...xs].sort((a,b)=>a.date.localeCompare(b.date));
const own=k=>data[k].filter(x=>x.athleteId===aid);
const button=(attr,label,cls='')=>'<button class="'+cls+'" data-'+attr+'>'+label+'</button>';
const act=(key,id,label,cls)=>button(key+'="'+esc(id)+'"',label,cls);
const empty=t=>'<p class="muted">'+t+'</p>';
function sessionList(xs){
 return ordered(xs).map(s=>'<div class="record"><div class="stamp">'+fmt(s.date)+'</div><div class="grow"><strong>'+esc(s.name)+'</strong><span class="muted">'+s.minutes+' min · '+Model.exerciseCount(s)+(s.done?' · PSE '+number(s.rpe):'')+'</span></div>'+act('play',s.id,s.done?'✓ Concluído':Player.active(context(),s)?'Retomar':'Ver treino',s.done?'ok':'')+(!student()?act('detail',s.id,'•••','dots'):'')+'</div>').join('')||empty('Nenhum treino neste período.')
}
function panel(){
 const a=current(), w=Model.range(date,'semana'), xs=ordered(mine()), week=xs.filter(x=>x.date>=w.start&&x.date<=w.end), done=week.filter(x=>x.done), t=Model.totals(done);
 const s=xs.find(x=>!x.done&&x.date===date)||week.find(x=>!x.done&&x.date>date)||week.find(x=>!x.done);
 const hero='<section class="hero '+(s?.items.some(x=>x.kind==='corrida')?'':'strength')+'"><small>'+(s?(s.date===Model.today()?'Treino de hoje':'Próximo treino · '+fmt(s.date)):'Agenda livre')+'</small><h2>'+esc(s?.name||a.name)+'</h2><p>'+(s?Model.exerciseCount(s)+' &nbsp; / &nbsp; '+s.minutes+' min &nbsp; / &nbsp; '+esc(a.sport):'Sem treinos agendados a partir desta data.')+'</p>'+(s?act('play',s.id,'Ver treino'):button('page="agenda"','Ver treinos'))+'</section>';
 const days=Array.from({length:7},(_,i)=>{
 const d=Model.shift(w.start,i),list=week.filter(x=>x.date===d);
 return act('day',d,['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i]+'<b>'+d.slice(-2)+'</b><i class="'+(list.length?list.every(x=>x.done)?'green':'purple':'')+'"></i>',d===date?'chosen':'')
 }).join('');
 const progress=week.length?Math.round(100*done.length/week.length):0;
 return hero+'<div class="split"><section class="box"><div class="row"><h2>Semana de treinos</h2><div>'+button('shift="-7"','‹')+button('today',fmt(w.start)+' – '+fmt(w.end))+button('shift="7"','›')+'</div></div><div class="days">'+days+'</div>'+sessionList(week)+'</section><section class="box"><div class="row"><h2>Frequência</h2>'+button('page="evolucao"','Evolução')+'</div><div class="freq"><div class="ring" style="--pct:'+progress+'%"><strong>'+progress+'%</strong></div><div><b>'+done.length+' de '+week.length+'</b><br>treinos concluídos</div></div>'+[['Volume',number(t.kg)+' kg'],['Séries de força',t.sets+(a.target?' / '+a.target:'')],['Carga interna',number(t.au)+' UA'],['Saltos',t.jumps]].map(([k,v])=>'<div class="stat">'+k+'<b>'+v+'</b></div>').join('')+'</section></div>'+(!student()?coachFeedback()+cycleCards():'')
}
function evolution(xs,r){
 const done=xs.filter(x=>x.done),t=Model.totals(done);
 return toolbar()+metrics(t,done.length)+'<div class="split">'+chart(done,r)+summaryGroups(t)+'</div><section class="box"><h2>Treinos concluídos</h2><p>'+t.jumps+' saltos · '+t.meters+' m de corrida · '+t.seconds+' s por tempo</p>'+sessionList(done)+done.filter(s=>s.feedback).map(s=>'<p><b>'+fmt(s.date)+' · '+esc(s.name)+'</b> — '+esc(s.feedback)+'</p>').join('')+'</section>'
}
function roster(){
 return '<section class="box"><h2>Meus alunos · '+data.athletes.length+'</h2>'+data.athletes.map(a=>'<div class="record"><div class="avatar">'+esc(a.name.slice(0,1))+'</div><div class="grow"><strong>'+esc(a.name)+'</strong><span class="muted">'+esc(a.sport)+' · '+esc(a.team)+'</span></div>'+act('pick',a.id,'Abrir')+act('edit',a.id,'Editar')+'</div>').join('')+'</section><section class="box"><h2>'+esc(current().name)+'</h2><p>'+esc(current().email||(Cloud.local?'Aluno deste dispositivo':Cloud.firebase?'Informe o e-mail do aluno.':'Vincule o e-mail da conta ChatGPT do aluno.'))+'</p>'+button('preview','Visão do aluno')+(Cloud.firebase&&current().email?button('block',current().blocked?'Liberar acesso':'Bloquear acesso'):'')+(!Cloud.local&&user&&current().email&&!current().blocked?button('invite','Link do aluno','gold'):'')+'</section>'
}
function records(){
 const money=page==='financeiro', xs=ordered(own(money?'payments':'assessments')).reverse();
 const total=paid=>xs.filter(x=>x.paid===paid).reduce((n,x)=>n+Math.round(x.amount*100),0)/100;
 const brl=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 return '<section class="box"><h2>'+(money?'Recebido '+brl(total(true))+' · Em aberto '+brl(total(false)):'Histórico de avaliações')+'</h2>'+(xs.map(x=>'<div class="record"><div class="grow"><small>'+esc(x.date.split('-').reverse().join('/'))+'</small><strong>'+esc(x.name)+'</strong>'+(money?brl(x.amount)+' · '+(x.paid?'Pago':x.date<Model.today()?'Em atraso':'Pendente'):esc(x.weight||'—')+' kg · Salto '+esc(x.jump||'—')+' cm · '+esc(x.notes))+'</div>'+(!student()?(money?act('paid',x.id,x.paid?'Reabrir':'Dar baixa'):'')+act('change',x.id,'Editar'):'')+'</div>').join('')||empty('Nenhum registro para este aluno.'))+'</section>'
}
function messages(){
 const xs=own('messages').sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
 return '<section class="box"><div class="thread">'+(xs.map(x=>'<div class="bubble '+(x.author===(student()?'aluno':'treinador')?'me':'')+'"><small>'+esc(x.author)+' · '+new Date(x.createdAt).toLocaleString('pt-BR')+'</small>'+esc(x.text)+'</div>').join('')||empty('Sem mensagens.'))+'</div><form id="send"><input aria-label="Mensagem" name="text" placeholder="Escreva uma mensagem" required maxlength="1000"><button class="gold">Enviar</button></form></section>'
}
function more(){
 return '<section class="box menu">'+accessible().filter(k=>k!=='mais').map(k=>act('page',k,icon(k)+routes[k][0])).join('')+(!Cloud.student&&user&&current()?button('preview',preview?'Voltar ao treinador':'Visão do aluno'):'')+(Cloud.canLink?.()?button('addpassword','Criar senha do BEZERK'):'')+button('home','Trocar de perfil')+button('auth',$('auth').textContent)+'<p>'+esc($('mode').textContent)+'</p></section>'
}
function render(){
 document.body.classList.toggle('student',student());const keys=accessible(),hash=location.hash.slice(1);
 page=keys.includes(hash)||(!student()&&Object.hasOwn(names,hash))?hash:'painel';
 const active=Object.hasOwn(names,page)?'macro':page;
 $('nav').innerHTML=keys.map(k=>'<a class="'+(active===k?'active ':'')+([...keys.slice(0,3),'evolucao','mais'].includes(k)?'mobile':'')+'" href="#'+k+'">'+icon(k)+routes[k][0]+'</a>').join('')+(!Cloud.student&&user&&current()?button('preview',preview?'Voltar ao treinador':'Visão do aluno'):'');
 $('crumb').textContent=preview?(user?'Prévia do aluno · sem gravação':'Demonstração local'):student()?'Área do aluno':'Área do treinador';
 $('heading').textContent=page==='painel'&&current()?(student()?'Olá, ':'Painel de ')+current().name.split(' ')[0]:names[page]||routes[page][0];
 $('mode').textContent=user?user.displayName||user.email:configured?'Nuvem':'Demonstração local';
 $('auth').textContent=Cloud.local?'Voltar à entrada':user?'Sair da conta':configured?'Entrar':'Sair da demonstração';
 $('athlete').innerHTML=data.athletes.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('');
 $('athlete').value=aid;$('athlete').hidden=student()||!current();
 const primary=$('primary');
 primary.hidden=Cloud.student;primary.textContent=!ready?'Entrar':preview?(user?'Voltar ao treinador':'Sair do exemplo'):Cloud.student?'Meus treinos':page==='biblioteca'?'+ Novo exercício':!current()||page==='alunos'?'+ Novo aluno':names[page]?'+ Novo '+names[page].toLowerCase():page==='avaliacoes'?'+ Avaliação':page==='financeiro'?'+ Mensalidade':'+ Montar treino';
 const r=Model.range(date,period),xs=mine().filter(s=>s.date>=r.start&&s.date<=r.end);
 $('content').innerHTML=!ready?empty(configured&&!user?'Abrindo sua área…':'Carregando…'):page==='mais'?more():page==='biblioteca'?library():!current()?welcome():names[page]?cycles():student()&&page==='painel'?studentHome():page==='agenda'?toolbar()+'<section class="box"><h2>'+fmt(r.start)+' a '+fmt(r.end)+'</h2>'+sessionList(xs)+'</section>':page==='alunos'?roster():page==='evolucao'?evolution(xs,r):page==='mensagens'?messages():['avaliacoes','financeiro'].includes(page)?records():panel();
 if(ready&&current()&&['agenda','biblioteca','evolucao','alunos'].includes(page)){
 $('content').insertAdjacentHTML('afterbegin','<section class="strip '+(page==='biblioteca'||page==='agenda'?'strength':'')+'"><small>'+esc(({agenda:'Agenda',biblioteca:'Acervo',evolucao:'Desempenho',alunos:'Equipe'})[page])+'</small><h2>'+esc(page==='biblioteca'?data.exercises.length+' exercícios':page==='alunos'?data.athletes.length+' '+(data.athletes.length===1?'aluno':'alunos'):current().name)+'</h2></section>')
 }
 const thread=document.querySelector('.thread');if(thread)thread.scrollTop=thread.scrollHeight;
}
function modal(title,html,submit){
 const dlg=document.createElement('dialog');dlg.className='sheet';
 dlg.innerHTML='<div class="row"><h2>'+esc(title)+'</h2><button data-close aria-label="Fechar">×</button></div><form>'+html+(submit?'<button class="gold">Salvar</button>':'')+'<output></output></form>';
 document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();if(!submit)return;const b=e.submitter;b.disabled=true;try{await submit(Object.fromEntries(new FormData(e.target)));dlg.close();render()}catch(err){dlg.querySelector('output').textContent=err.message}finally{b.disabled=false}};
 dlg.showModal();return dlg
}
function inputField(k,title,v='',type='text',extra='required'){
 return '<label>'+title+'<input type="'+type+'" name="'+k+'" value="'+esc(v)+'" '+extra+'></label>'
}
function entry(x={}){
 const money=page==='financeiro',table=money?'payments':'assessments';
 modal(money?'Mensalidade':'Avaliação física',inputField('date',money?'Vencimento':'Data',x.date||date,'date')+inputField('name',money?'Plano':'Avaliação',x.name||(money?'Mensal':'Avaliação inicial'))+(money?inputField('amount','Valor (R$)',x.amount,'number','required min=".01" step=".01"'):inputField('weight','Peso (kg)',x.weight,'number','min="0" step=".01"')+inputField('jump','Salto vertical (cm)',x.jump,'number','min="0" step=".1"')+'<label>Objetivos, anamnese e observações<textarea name="notes">'+esc(x.notes)+'</textarea></label>'),v=>save(table,{...x,...v,id:x.id||crypto.randomUUID(),athleteId:aid,...(money?{paid:x.paid||false,amount:Number(v.amount)}:{})}))
}
function detail(s){
 const dlg=modal(s.name,'<p>'+fmt(s.date)+' · '+s.minutes+' min</p>'+s.items.map(i=>'<div class="stat">'+esc(i.name)+'<b>'+i.sets+' × '+i.reps+(i.kind==='tempo'?' s':i.kind==='corrida'?' m':i.kg?' · '+i.kg+' kg':'')+'</b></div>').join('')+(!s.done?button('modify','Editar treino'):'')+button('copy','Copiar para outra data ou aluno')+button('delete','Excluir treino','danger'));
 dlg.querySelectorAll('form button').forEach(b=>b.onclick=()=>{
 dlg.close();
 if(b.hasAttribute('data-modify'))return openForm('session',s);
 if(b.hasAttribute('data-delete'))return modal('Excluir este treino?','<p>Confirme a exclusão de '+esc(s.name)+' ao salvar.</p>',async()=>{
 const next={...data,sessions:data.sessions.filter(x=>x.id!==s.id)};
 if(user)await Cloud.remove('sessions',s.id,s._revision);else localStorage.setItem(storageKey,JSON.stringify(next));data=next
 });
 modal('Copiar treino','<label>Aluno<select name="athleteId">'+$('athlete').innerHTML+'</select></label>'+inputField('date','Data',Model.shift(s.date,7),'date')+inputField('name','Nome',s.name),async v=>{
 const c=Model.chain(data.cycles,v.athleteId,v.date);
 await save('sessions',{...v,id:crypto.randomUUID(),minutes:s.planned?.minutes??s.minutes,items:s.planned?.items||s.items,done:false,rpe:null,macroId:c.macro?.id||null,mesoId:c.meso?.id||null,microId:c.micro?.id||null});aid=v.athleteId;nav('agenda')
 }).querySelector('select').value=aid
 })
}
function swap(){if(!user)return goHome();if(!Cloud.student){preview=!preview;nav('painel');render()}}
window.onhashchange=()=>{render();window.scrollTo(0,0)};
$('athlete').onchange=e=>{aid=e.target.value;render()};
$('auth').onclick=()=>user?Cloud.logout():goHome();
$('primary').onclick=()=>!ready?$('auth').click():preview?swap():Cloud.student?nav('agenda'):page==='biblioteca'?openForm('exercise'):!current()||page==='alunos'?openForm('athlete'):names[page]?openForm('cycle',page):['financeiro','avaliacoes'].includes(page)?entry():openForm('session');
$('content').onchange=e=>{if(e.target.id==='date'&&e.target.value){date=e.target.value;render()}};
$('content').oninput=e=>{if(e.target.id==='query'){query=e.target.value;render();$('query').focus()}};
$('content').onsubmit=async e=>{
 e.preventDefault();if(preview&&user)return msg("A prévia não envia mensagens.");const text=e.target.elements.text.value.trim();if(!text)return;
 try{await save('messages',{id:crypto.randomUUID(),athleteId:aid,author:student()?'aluno':'treinador',text,createdAt:new Date().toISOString()});render()}catch(err){msg(err.message)}
};
$('nav').onclick=e=>{if(e.target.closest('[data-preview]'))swap()};
$('content').onclick=async e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 try{
 if(d.page)nav(d.page);
 else if('addpassword'in d&&Cloud.canLink?.())offerPassword();else if('home'in d)goHome();else if('auth'in d)$('auth').click();
 else if('preview'in d)swap();
 else if(d.period){period=d.period;render()}
 else if(d.day||d.shift||'today'in d){date=d.day||(d.shift?Model.shift(date,+d.shift):Model.today());render()}
 else if(d.play)Player.open({...context(),onClose:render},mine().find(s=>s.id===d.play));
 else if(!student()){
 if(d.exercise)openForm('exercise',data.exercises.find(x=>x.id===d.exercise));
 if(d.detail)detail(mine().find(s=>s.id===d.detail));
 if('new'in d)openForm('athlete');if(d.pick){aid=d.pick;nav('painel')}
 if(d.edit)openForm('athlete',data.athletes.find(a=>a.id===d.edit));
 if('invite'in d)inviteStudent();
 if('block'in d&&Cloud.firebase){await save('athletes',{...current(),blocked:!current().blocked});render()}
 if(d.change)entry(own(page==='financeiro'?'payments':'assessments').find(x=>x.id===d.change));
 if(d.paid){const x=own('payments').find(x=>x.id===d.paid);await save('payments',{...x,paid:!x.paid});render()}
 }
 }catch(err){msg(err.message)}
};
function welcome(){
 if(Cloud.firebase)return '<section class="hero strength"><small>BEZERK</small><h2>Seu primeiro aluno</h2><p>Cadastre o e-mail do aluno. Em Alunos, copie o link individual para ele entrar e confirmar a conta.</p>'+button('new','Cadastrar aluno')+'</section>';
 if(Cloud.local)return '<section class="hero strength"><small>BEZERK</small><h2>Seu primeiro aluno</h2><p>Adicione seu próprio perfil ou o de um aluno para montar treinos neste aparelho.</p>'+button('new','Cadastrar aluno')+'</section><section class="box"><h2>Treinar neste aparelho</h2><p>Após criar o treino, volte à entrada e selecione o perfil do aluno. Os registros ficam neste navegador.</p></section>';
 return '<section class="hero"><small>BEZERK</small><h2>Seu primeiro aluno</h2><p>Cadastre o aluno para começar a montar treinos.</p>'+button('new','Cadastrar aluno')+'</section><section class="box"><h2>Como liberar o acesso</h2><p>Use o e-mail da conta ChatGPT do aluno. Em Alunos, selecione o cadastro e copie o link individual. Libere o mesmo e-mail no compartilhamento do site privado.</p></section>'
}
function studentHome(){
 const xs=ordered(mine()),today=Model.today();
 const pending=xs.filter(x=>!x.done);
 const active=pending.map(x=>({x,time:Player.active(context(),x)})).filter(t=>t.time).sort((a,b)=>b.time-a.time)[0]?.x;
 const next=active||pending.find(x=>x.date>=today)||pending.at(-1);
 const past=xs.filter(x=>x.done).reverse().slice(0,3);
 return (next?'<section class="hero '+(next.items.some(x=>x.kind==='corrida')?'':'strength')+'"><small>'+(active?'Em andamento':next.date===today?'Treino de hoje':'Treino de '+fmt(next.date))+'</small><h2>'+esc(next.name)+'</h2><p>'+Model.exerciseCount(next)+' · '+next.minutes+' min</p>'+act('play',next.id,active?'Retomar treino':'Abrir treino')+'</section>':'<section class="box"><h2>Treinos em dia</h2><p>Quando o treinador liberar um treino, ele aparecerá aqui.</p></section>')+
 (pending.length>1?'<section class="box"><h2>Outros treinos</h2>'+sessionList(pending.filter(x=>x!==next).slice(0,4))+'</section>':'')+
 (past.length?'<section class="box"><h2>Últimos treinos</h2>'+sessionList(past)+'</section>':'')
}
function coachFeedback(){
 const list=mine().filter(s=>s.done&&s.feedback).sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt))).slice(0,2);
 return list.length?'<section class="box"><h2>Últimos feedbacks</h2>'+list.map(x=>'<div class="record"><div class="grow"><strong>'+esc(x.name)+' · PSE '+number(x.rpe)+'</strong>'+esc(x.feedback)+'</div>'+act('play',x.id,'Detalhes')+'</div>').join('')+'</section>':''
}
function inviteStudent(){
 const link=Cloud.invite(aid),dlg=modal('Acesso do aluno',(Cloud.firebase?'<p>Envie este link ao aluno. Ele deve entrar com <b>'+esc(current().email)+'</b> e confirmar o e-mail. Oriente-o a guardar o link.</p>':'<p>Autorize <b>'+esc(current().email)+'</b> no compartilhamento do site privado. Depois, envie o link abaixo. Só a conta vinculada a esse e-mail pode abrir a ficha.</p>')+inputField('url','Link individual',link,'text','readonly')+button('copylink','Copiar link','gold'));
 dlg.querySelector('[data-copylink]').onclick=async e=>{
 e.preventDefault();try{await navigator.clipboard.writeText(link);e.target.textContent='Link copiado'}catch{dlg.querySelector('input').select();e.target.textContent='Copie o texto selecionado'}
 }
}
