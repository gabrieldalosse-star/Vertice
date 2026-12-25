const kinds=['athletes','sessions','cycles','exercises','messages','payments','assessments'];
const schema=`CREATE TABLE IF NOT EXISTS vertice_records (
 coach TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, aid TEXT NOT NULL,
 email TEXT NOT NULL, member TEXT, rev INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(coach,kind,id))`;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
function requireThat(ok,status=400,error='Dados inválidos.'){
 if(!ok) throw json({error},status);
}
const denied=ok=>requireThat(ok,403,'Acesso não autorizado. Verifique a conta e o convite.');
const conflict=ok=>requireThat(ok,409,'Registro alterado. Atualize a página antes de tentar novamente.');
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
const mail=x=>typeof x==='string'?x.trim().toLowerCase():'';
const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const ready=new WeakSet();
async function setup(db){
 if(ready.has(db)) return;
 await db.batch([schema,"CREATE TABLE IF NOT EXISTS vertice_owner (singleton INTEGER PRIMARY KEY CHECK(singleton=1),uid TEXT NOT NULL)",'CREATE INDEX IF NOT EXISTS vertice_email ON vertice_records(kind,email)',
 'CREATE INDEX IF NOT EXISTS vertice_aid ON vertice_records(coach,aid)'].map(sql=>db.prepare(sql)));
 ready.add(db);
}
function finish(session,record){
 const {actual,minutes,rpe,feedback}=record;
 conflict(!session.done);
 requireThat(Array.isArray(actual)&&actual.length>0&&actual.length<=1000&&record.done===true
  &&between(minutes,1,1440)&&between(rpe,0,10)&&typeof feedback==='string'&&feedback.trim()&&feedback.length<=1000);
 const seen=new Set();
 const results=actual.map(line=>{
  requireThat(line&&Number.isInteger(line.itemIndex)&&Number.isInteger(line.setNumber));
  const {itemIndex,setNumber,reps,kg}=line;
  const item=session.items[itemIndex],key=itemIndex+':'+setNumber;
  requireThat(item&&between(setNumber,1,item.sets)&&!seen.has(key)&&between(kg,0,100000)&&between(reps,0,1000000));
  seen.add(key);
  return {...item,sets:1,itemIndex,setNumber,reps,kg};
 });
 return {...session,planned:session.planned||{items:session.items,minutes:session.minutes},
  actual:results,minutes,rpe,feedback,done:true,completedAt:new Date().toISOString()};
}
async function readData(sql,coach,aid){
 const data=Object.fromEntries(kinds.map(k=>[k,[]]));
 const rows=aid?await sql("SELECT kind,payload,rev FROM vertice_records WHERE coach=? AND aid=? AND kind IN ('athletes','sessions','messages')",coach,aid).all()
               :await sql('SELECT kind,payload,rev FROM vertice_records WHERE coach=?',coach).all();
 for(const {kind,payload,rev} of rows.results) data[kind].push({...JSON.parse(payload),_revision:rev});
 if(aid){
  const items=data.sessions.flatMap(x=>x.items);
  const ids=new Set(items.map(i=>i.exerciseId));
  if(ids.size){
   const linked=await sql("SELECT payload,rev FROM vertice_records WHERE coach=? AND kind='exercises'",coach).all();
   for(const row of linked.results){
    const {id,name,kind,group,description,video,videoUrl}=JSON.parse(row.payload);
    if(ids.has(id)) data.exercises.push({id,name,kind,group,description,video,videoUrl,_revision:row.rev});
   }
  }
 }
 return data;
}
async function dispatch(request,env){
 const {method,headers}=request;
 const url=new URL(request.url),q=url.searchParams,p=url.pathname;
 const uid=headers.get('oai-authenticated-user-id'),email=mail(headers.get('oai-authenticated-user-email'));
 requireThat(uid,401,'Entre com sua conta ChatGPT.');
 if(method!=='GET'&&headers.get('Origin')) denied(headers.get('Origin')===url.origin);
 const db=env.DB;
 await setup(db);
 const sql=(s,...params)=>db.prepare(s).bind(...params);
 let isCoach=false;
 if(email&&email===mail(env.OWNER_EMAIL)){
  await sql("INSERT OR IGNORE INTO vertice_owner(singleton,uid) VALUES (1,?)",uid).run();
  isCoach=!!await sql('SELECT 1 FROM vertice_owner WHERE uid=?',uid).first();
 }
 if(p==='/api/me' &&method==='GET'){
  let displayName=headers.get('oai-authenticated-user-full-name')||email;
  if(headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){
   try{displayName=decodeURIComponent(displayName)}catch{displayName=email}
  }
  const links=email?(await sql(`SELECT coach,id AS athlete,json_extract(payload,'$.name') AS name
    FROM vertice_records WHERE kind='athletes' AND email=? AND (member IS NULL OR member=?)`,email,uid).all()).results:[];
  return json({uid,email,displayName,links,isCoach});
 }
 const student=q.has('coach')||q.has('athlete');
 denied(student||isCoach);
 const coach=student?q.get('coach'):uid,aid=student?q.get('athlete'):null;
 const membership="SELECT 1 FROM vertice_records WHERE coach=? AND kind='athletes' AND id=? AND email=? AND member=?";
 const binding=[coach,aid,email,uid];
 if(student){
  denied(coach&&validId(aid)&&email);
  if(method==='GET'&&p==='/api/data'){
   await sql("UPDATE vertice_records SET member=? WHERE coach=? AND kind='athletes' AND id=? AND email=? AND member IS NULL",uid,coach,aid,email).run();
  }
  denied(await sql(membership,...binding).first());
 }
 if(p==='/api/data'&&method==='GET') return json(await readData(sql,coach,aid));
 const prefix='coaches/'+encodeURIComponent(coach)+'/';
 const mime=headers.get('Content-Type')?.split(';')[0];
 if(method==='POST'&&p==='/api/upload'){
  denied(!student);
  const max=50*1024*1024;
  requireThat(['video/mp4','video/webm','video/quicktime'].includes(mime),415,'Formato de vídeo inválido.');
  requireThat(request.body&&between(Number(headers.get('Content-Length')),1,max),413,'Envie um vídeo de até 50 MiB com tamanho conhecido.');
  const path='videos/'+crypto.randomUUID();
  await env.BUCKET.put(prefix+path,request.body,{httpMetadata:{contentType:mime}});
  return json({path});
 }
 if(method==='GET'&&p==='/api/video'){
  const path=q.get('path');
  requireThat(/^videos\/[a-f0-9-]{36}$/.test(path));
  if(student){
   const data=await readData(sql,coach,aid);
   denied(data.sessions.some(s=>s.items.some(i=>i.video===path))||data.exercises.some(x=>x.video===path));
  }
  const key=prefix+path, range=headers.get('Range');
  const responseHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
  let options;
  if(range){
   const meta=await env.BUCKET.head(key);
   requireThat(meta,404,'Vídeo indisponível.');
   const match=/^bytes=(\d*)-(\d*)$/.exec(range);
   const start=match?.[1]?Number(match[1]):Math.max(0,meta.size-Number(match?.[2]));
   const end=match?.[1]&&match[2]?Math.min(meta.size-1,Number(match[2])):meta.size-1;
   if(!match||!between(start,0,end)) return new Response(null,{status:416,headers:{...responseHeaders,'Content-Range':'bytes */'+meta.size}});
   options={range:{offset:start,length:end-start+1}};
   responseHeaders['Content-Range']='bytes '+start+'-'+end+'/'+meta.size;
  }
  const file=await env.BUCKET.get(key,options);
  requireThat(file,404,'Vídeo indisponível.');
  return new Response(file.body,{status:options?206:200,headers:{...responseHeaders,
    'Content-Type':file.httpMetadata.contentType,'Content-Length':String(options?.range.length??file.size)}});
 }
 const route=p.match(/^\/api\/([a-z]+)\/([A-Za-z0-9_-]+)$/);
 requireThat(route&&kinds.includes(route[1])&&validId(route[2])&&['PUT','DELETE'].includes(method),404,'Rota inválida.');
 const [,kind,id]=route;
 denied(!student||(method==='PUT'&&['sessions','messages'].includes(kind)));
 requireThat(mime==='application/json',415);
 const raw=await request.text();
 requireThat(raw.length<=500000,413,'Registro muito grande.');
 let body;
 try{body=JSON.parse(raw)}catch{throw json({error:'JSON inválido.'},400)}
 requireThat(Number.isSafeInteger(body?._revision)&&body._revision>=0);
 const {_revision:rev,...input}=body;
 if(method==='DELETE'){
  const deleted=await sql('DELETE FROM vertice_records WHERE coach=? AND kind=? AND id=? AND rev=?',coach,kind,id,rev).run();
  conflict(deleted.meta.changes);
  return json({});
 }
 requireThat(!input.id||input.id===id);
 let record={...input,id};
 if(student){
  denied(input.athleteId===aid);
  if(kind==='messages'){
   denied(!rev&&input.author==='aluno');
   record={id,athleteId:aid,author:'aluno',text:input.text,createdAt:new Date().toISOString()};
  }else{
   const old=await sql("SELECT payload FROM vertice_records WHERE coach=? AND kind='sessions' AND id=? AND aid=? AND rev=?",coach,id,aid,rev).first();
   denied(old);
   record=finish(JSON.parse(old.payload),input);
  }
 }
 const ownerId=kind==='athletes'?id:kind==='exercises'?'':record.athleteId;
 requireThat(kind==='exercises'||validId(ownerId));
 if(kind==='messages') requireThat(typeof record.text==='string'&&record.text.trim()&&record.text.length<=1000&&typeof record.createdAt==='string');
 if(kind==='athletes') requireThat(typeof record.name==='string'&&record.name.trim()&&(!record.target||Number.isFinite(record.target)));
 if(['sessions','payments','assessments'].includes(kind)) requireThat(/^\d{4}-\d{2}-\d{2}$/.test(record.date));
 if(kind==='sessions') requireThat(between(record.minutes,1,1440)&&Array.isArray(record.items)&&record.items.length<=500&&record.items.every(i=>i&&Number.isInteger(i.sets)&&between(i.sets,1,1000)));
 const contact=kind==='athletes'?mail(record.email):'';
 const guard=student?' AND EXISTS ('+membership+')':'';
 const extra=student?binding:[];
 const payload=JSON.stringify(record);
 const result=rev?await sql(`UPDATE vertice_records SET payload=?,rev=rev+1,aid=?,member=CASE WHEN email=? THEN member ELSE NULL END,email=?
 WHERE coach=? AND kind=? AND id=? AND rev=?`+guard,payload,ownerId,contact,contact,coach,kind,id,rev,...extra).run():
 await sql(`INSERT OR IGNORE INTO vertice_records (coach,kind,id,aid,email,rev,payload) SELECT ?,?,?,?,?,1,? WHERE 1`+guard,
 coach,kind,id,ownerId,contact,payload,...extra).run();
 conflict(result.meta.changes);
 return json({...record,_revision:rev+1});
}
export async function api(request,env){
 try{return await dispatch(request,env)}
 catch(err){if(err instanceof Response)return err;return json({error:'Falha ao acessar o armazenamento.'},500)}
}
