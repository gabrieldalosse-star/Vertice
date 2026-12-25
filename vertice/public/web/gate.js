const gate=$('gate'),choices=$('choices'),statusBox=$('connection');
function gateError(err){
 statusBox.textContent=err.message;
 choices.replaceChildren();
 const retry=document.createElement('button');
 retry.className='gold';retry.textContent='Tentar novamente';retry.onclick=identify;choices.append(retry);
}
async function enter(link,example=false){
 try{
 $('gate').querySelectorAll('button').forEach(b=>b.disabled=true);
 statusBox.textContent='Abrindo seu painel…';
 Cloud.choose(link);configured=!example;
 await start(example?null:Cloud.account);
 if(!ready)throw Error($('content').textContent);
 if(example){preview=true;render()}
 gate.hidden=true;document.body.classList.remove('locked');
 window.scrollTo(0,0);
 }catch(e){gateError(e)}finally{gate.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
async function identify(){
 gate.hidden=false;document.body.classList.add('locked');choices.replaceChildren();
 statusBox.textContent='Verificando sua conta…';
 try{
 const profile=await Cloud.identify();
 $('who').textContent=profile.email;
 const query=new URLSearchParams(location.search);
 const invited=query.has('athlete')||query.has('coach');
 const links=(profile.links||[]).filter(x=>!invited||x.coach===query.get('coach')&&x.athlete===query.get('athlete'));
 function option(title,subtitle,iconKey,fn){
 const b=document.createElement('button');b.className='entry';
 b.innerHTML=icon(iconKey)+'<span><b>'+esc(title)+'</b><span>'+esc(subtitle)+'</span></span>';
 b.onclick=fn;choices.append(b)
 }
 if(profile.isCoach&&!invited)option('Entrar como treinador','Gerencie alunos e prescreva treinos.','alunos',()=>enter(null));
 links.forEach(x=>option('Entrar como aluno',x.name||'Meus treinos','biblioteca',()=>enter(x)));
 if(profile.isCoach&&!invited)option('Conhecer a área do aluno','Exemplo com dados fictícios neste aparelho.','agenda',()=>enter(null,true));
 statusBox.textContent=choices.childElementCount?'':invited?'Este convite não está vinculado à sua conta. Confira o e-mail com o treinador.':'Seu treinador precisa vincular este e-mail ao cadastro de aluno.';
 if(invited){const a=document.createElement('a');a.href='/';a.textContent='Voltar à entrada';choices.append(a)}
 }catch(e){gateError(e)}
}
function goHome(){location.assign('/')}
let polling=false;
async function sync(){
 if(polling||!user||!ready||document.hidden||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select'))return;
 polling=true;
 const ref=data;
 try{
 const next=await Cloud.read();
 if(ref!==data||!ready||document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select'))return;
 const signature=arr=>arr.filter(x=>x._revision).map(x=>[x.id,x._revision]).sort().toString();
 if(tables.some(k=>signature(data[k])!==signature(next[k]))){
  install(next);render()
 }
 $('mode').textContent=user.displayName||user.email
 }catch(e){$('mode').textContent='Sem sincronização';if(/acesso|vínculo|permissão|autori|convite/i.test(e.message))goHome()}
 finally{polling=false}
}
setInterval(sync,15000);
window.addEventListener('focus',sync);
identify();
