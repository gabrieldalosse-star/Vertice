function goHome(){if(location.hash||location.search)location.replace(location.pathname);else location.reload()}
const gate=$('gate'),choices=$('choices'),statusBox=$('connection');
async function enter(id,example=false){
 try{
   Cloud.select(id);
   configured=!example;
   await start(example?null:{uid:'pages-'+(id||'trainer'),displayName:'Neste dispositivo'});
   if(!ready)throw Error($('content').textContent);
   if(example){preview=true;render()}
   gate.hidden=true;
   document.body.classList.remove('locked');
   window.scrollTo(0,0);
 }catch(e){statusBox.textContent='Não foi possível abrir os registros locais. '+e.message}
}
function option(title,subtitle,symbol,fn){
 const b=document.createElement('button');
 b.className='entry';
 b.innerHTML=icon(symbol)+'<span><b>'+esc(title)+'</b><span>'+esc(subtitle)+'</span></span>';
 b.onclick=fn;
 choices.append(b);
}
$('who').textContent='Escolha como entrar neste aparelho.';
statusBox.textContent='Os dados ficam neste navegador. Use um aparelho pessoal. Quem usa este navegador também pode abrir os perfis.';
option('Área do treinador','Cadastre alunos e monte treinos.','alunos',()=>enter(''));
try {
 const athletes=Cloud.read().athletes;
 if(athletes.length){
   const picker=document.createElement('select');
   picker.setAttribute('aria-label','Perfil para treinar');
   athletes.forEach(a=>picker.add(new Option(a.name,a.id)));
   choices.append(picker);
   option('Área do aluno','Treine com o perfil selecionado.','biblioteca',()=>enter(picker.value));
 }
} catch(e){statusBox.textContent='Armazenamento indisponível. Verifique as permissões do navegador.'}
option('Experimentar um treino','Conheça a área do aluno com dados fictícios.','agenda',()=>enter('',true));
