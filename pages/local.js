// Armazenamento independente do GitHub Pages. Cada navegador tem seu próprio banco.
window.Cloud=(()=>{
 const key='bezerk-pages-v1';
 let studentId='';
 function load(){
   const raw=localStorage.getItem(key);
   return raw ? JSON.parse(raw) : blank();
 }
 function checkStorage(){
   localStorage.setItem(key+'-check','1');
   localStorage.removeItem(key+'-check');
 }
 function read(){
   const db=load();
   if(!studentId)return db;
   const scoped=blank();
   scoped.athletes=db.athletes.filter(a=>a.id===studentId);
   if(!scoped.athletes.length)throw Error('Cadastro indisponível neste navegador.');
   for(const k of ['sessions','messages'])scoped[k]=db[k].filter(row=>row.athleteId===studentId);
   const ids=new Set(scoped.sessions.flatMap(s=>(s.items||[]).map(i=>i.exerciseId)));
   scoped.exercises=db.exercises.filter(x=>ids.has(x.id));
   return scoped;
 }
 function change(table,id,revision,record){
   if(!tables.includes(table))throw Error('Cadastro inválido.');
   const db=load(),list=db[table],old=list.find(x=>x.id===id);
   if((old?._revision||0)!==(revision||0))throw Error('Registro atualizado em outra aba. Reabra o painel.');
   if(studentId && (!record || record.athleteId!==studentId ||
      !(table==='messages'&&!old || table==='sessions'&&old?.athleteId===studentId&&!old.done&&record.done)))
     throw Error('Operação indisponível no perfil de aluno.');
   const updated=record?{...record,_revision:(revision||0)+1}:null;
   db[table]=list.filter(row=>row.id!==id);
   if(updated)db[table].push(updated);
   localStorage.setItem(key,JSON.stringify(db));
   return updated;
 }
 return {
   local:true,get student(){return !!studentId},
   select(id){checkStorage();studentId=id||''},
   read, put:(table,record)=>change(table,record.id,record._revision,record),
   remove:(table,id,revision)=>change(table,id,revision,null),
   upload:file=>localFile(file,crypto.randomUUID()),
   video:async id=>URL.createObjectURL(await localFile(null,id)),
   logout:()=>goHome()
 };
})();
