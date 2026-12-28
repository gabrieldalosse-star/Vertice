window.Cloud=(()=>{
 const params=new URLSearchParams(location.search),coach=params.get('coach'),aidLink=params.get('athlete');
 const student=coach!==null||aidLink!==null;
 const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
 let db,auth,F,A,uid,stops=[];
 const email=()=>$('email').value.trim();
 const secret=()=>$('password').value;
 const stop=()=>{stops.forEach(f=>f());stops=[]};
 async function init(){
   if(student&&(!valid(coach)||!valid(aidLink)))throw Error('Convite incompleto. Solicite outro link.');
   const base='https://www.gstatic.com/firebasejs/13.5.1/';
   const [core,authLib,fire]=await Promise.all(['app','auth','firestore'].map(n=>import(base+'firebase-'+n+'.js')));
   A=authLib;F=fire;
   const app=core.initializeApp(window.firebaseConfig);
   auth=A.getAuth(app);auth.languageCode='pt-BR';
   await A.setPersistence(auth,A.inMemoryPersistence);
   db=F.getFirestore(app);
   A.onAuthStateChanged(auth,u=>{if(uid&&uid!==u?.uid){stop();location.reload()}});
 }
 async function login(action){
   if(action==='reset'){await A.sendPasswordResetEmail(auth,email());return 'Confira seu e-mail para redefinir a senha.'}
   let provider;
   if(action==='google'){
     provider=new A.GoogleAuthProvider();
     provider.setCustomParameters({prompt:'select_account'});
   }
   const result=provider?await A.signInWithPopup(auth,provider):
     await (action==='register'?A.createUserWithEmailAndPassword:A.signInWithEmailAndPassword)(auth,email(),secret());
   const u=result.user;
   if(!u.emailVerified){
     try{await A.sendEmailVerification(u)}finally{await A.signOut(auth)}
     return 'Enviamos a confirmação. Confirme o e-mail e volte a este link para entrar.';
   }
   if(!student)await F.getDocFromServer(F.doc(db,'bezerkConfig','access')).then(s=>{
     if(!s.exists()||s.data().email!==u.email.toLowerCase())throw Error('Conta de treinador não autorizada.');
   });
   uid=u.uid;
   return u;
 }
 function collection(k){
   if(!uid||uid!==auth.currentUser?.uid||!tables.includes(k))throw Error('Entre novamente.');
   return F.collection(db,'bezerk',student?coach:uid,k);
 }
 function source(k){
   const c=collection(k);
   if(!student)return c;
   if(k==='athletes')return F.doc(c,aidLink);
   if(['sessions','messages'].includes(k))return F.query(c,F.where('athleteId','==',aidLink));
   return null;
 }
 function unpack(k,snap){
   const docs=student&&k==='athletes'?(snap.exists()?[snap]:[]):snap.docs;
   if(student&&k==='athletes'&&!docs.length)throw Error('Convite indisponível.');
   return docs.map(d=>{
     const row={...d.data(),id:d.id};
     if(k==='sessions'&&Array.isArray(row.actual))row.actual=row.actual.flatMap(r=>
       Number.isInteger(r?.itemIndex)&&row.items[r.itemIndex]&&Number.isInteger(r.setNumber)&&r.setNumber>0&&
       Number.isFinite(r.kg)&&r.kg>=0&&Number.isFinite(r.reps)&&r.reps>=0?
       [{...row.items[r.itemIndex],sets:1,itemIndex:r.itemIndex,setNumber:r.setNumber,reps:r.reps,kg:r.kg}]:[]);
     return row;
   });
 }
 async function read(){
   const result=blank();
   await Promise.all(tables.map(async k=>{
     const ref=source(k);if(!ref)return;
     result[k]=unpack(k,await (student&&k==='athletes'?F.getDocFromServer:F.getDocsFromServer)(ref));
   }));
   return result;
 }
 function watch(){
   stop();
   for(const k of tables){
     const ref=source(k);if(!ref)continue;
     stops.push(F.onSnapshot(ref,s=>{
       if(s.metadata.hasPendingWrites||s.metadata.fromCache||!ready)return;
       try{install({...data,[k]:unpack(k,s)});if(!document.querySelector('dialog[open],#content input:focus,#content textarea:focus'))render()}
       catch{logout()}
     },e=>{if(e.code==='permission-denied')logout();else msg('Conexão interrompida. Reabra para atualizar.')}));
   }
 }
 async function write(k,id,rev=0,row){
   if(!valid(id)||student&&(!row||row.athleteId!==aidLink||!['sessions','messages'].includes(k)))throw Error('Operação não permitida.');
   const ref=F.doc(collection(k),id);
   const next=row?JSON.parse(JSON.stringify({...row,_revision:rev+1})):null;
   if(student&&k==='messages'){await F.setDoc(ref,next);return next}
   await F.runTransaction(db,async tx=>{
     const snap=await tx.get(ref);
     if((snap.exists()?snap.data()._revision:0)!==rev)throw Error('Registro alterado. Reabra e tente novamente.');
     if(next)tx.set(ref,next);else tx.delete(ref);
   });
   return next;
 }
 async function logout(){stop();ready=false;uid=null;await A.signOut(auth);location.reload()}
 function canLink(){
   const u=auth?.currentUser;
   return !!uid&&!student&&u?.uid===uid&&u.emailVerified&&u.providerData.some(p=>p.providerId==='google.com')&&!u.providerData.some(p=>p.providerId==='password');
 }
 async function linkPassword(password){
   if(!canLink())throw Error('Entre novamente com a conta Google do treinador.');
   const u=auth.currentUser;
   const credential=A.EmailAuthProvider.credential(u.email,password);
   try{await A.linkWithCredential(u,credential)}
   catch(err){
     throw Error(err.code==='auth/operation-not-allowed'?'Ative o login por e-mail e senha no Firebase.':'Não foi possível vincular a senha. Entre novamente com Google e tente outra vez.');
   }
 }
 return {canLink,linkPassword,firebase:true,student,init,login,logout,watch,read,put:(k,row)=>write(k,row.id,row._revision,row),remove:write,
   invite:id=>new URL('bezerk.html?'+new URLSearchParams({coach:uid,athlete:id}),location.href).href};
})();
