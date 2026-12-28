function goHome(){return Cloud.logout()}
(()=>{
 const form=$('choices'),status=$('connection');
 const busy=value=>form.querySelectorAll('button').forEach(b=>b.disabled=value);
 if(Cloud.student){
   $('role').textContent='BEZERK · ÁREA DO ALUNO';
   $('intro').textContent='Use o e-mail cadastrado pelo treinador. No primeiro acesso, crie sua conta e confirme o e-mail ou entre com Google.';
   $('localLink').hidden=true;
 }
 function failure(e){
   status.textContent=({
    'auth/invalid-credential':'Confira o e-mail e a senha.',
    'auth/invalid-email':'Informe um e-mail válido.',
    'auth/email-already-in-use':'Tente entrar ou recuperar a senha.',
    'auth/weak-password':'Escolha uma senha mais forte.',
    'auth/popup-closed-by-user':'Janela do Google fechada.',
    'auth/popup-blocked':'Permita janelas pop-up ou use e-mail e senha.',
    'auth/unauthorized-domain':'Este domínio ainda precisa ser autorizado no Firebase.',
    'auth/operation-not-allowed':'Este método de login ainda não está ativo no Firebase.',
    'auth/too-many-requests':'Muitas tentativas. Aguarde e tente novamente.',
    'permission-denied':Cloud.student?'Confira o e-mail do convite e peça ao treinador para verificar a liberação.':'Acesso de treinador não liberado. Se você é aluno, abra seu convite.',
   })[e.code]||'Não foi possível conectar. Confira a internet e a configuração do Firebase.';
 }
 async function enter(action){
   busy(true);status.textContent='Aguarde…';
   try{
     const result=await Cloud.login(action);
     $('password').value='';
     if(typeof result==='string'){status.textContent=result;return}
     await start(result);
     if(!ready){status.textContent=Cloud.student?'Convite indisponível. Confira o e-mail e a liberação com o treinador.':'Verifique a configuração do Firestore e a autorização da conta.';return}
     Cloud.watch();$('gate').hidden=true;document.body.classList.remove('locked');window.scrollTo(0,0);
   }catch(e){failure(e)}finally{busy(false)}
 }
 form.onsubmit=e=>{e.preventDefault();enter(e.submitter?.value||'login')};
 form.querySelector('[value=google]').onclick=()=>enter('google');
 form.querySelector('[value=reset]').onclick=()=>{if($('email').reportValidity())enter('reset')};
 busy(true);
 Cloud.init().then(()=>{busy(false);status.textContent=''}).catch(failure);
})();
