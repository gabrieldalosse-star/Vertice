window.Cloud=(()=>{
 let link=null,account=null;
 function url(path){
  const u=new URL('/api/'+path,location.origin);
  if(link){u.searchParams.set('coach',link.coach);u.searchParams.set('athlete',link.athlete)}
  return u
 }
 async function request(path,method='GET',obj){
  const options={method,cache:'no-store'};
  if(obj instanceof Blob){options.body=obj;options.headers={'Content-Type':obj.type}}
  else if(obj){options.body=JSON.stringify(obj);options.headers={'Content-Type':'application/json'}}
  const res=await fetch(url(path),options);
  const result=await res.json().catch(()=>null);
  if(!res.ok||!result)throw Error(result?.error||'Não foi possível conectar ao Vértice. Tente novamente.');
  return result
 }
 return {
  get student(){return Boolean(link)},
  get account(){return account},
  async identify(){link=null;account=await request('me');return account},
  choose(row){link=row},
  read:()=>request('data'),
  put:(k,obj)=>request(k+'/'+encodeURIComponent(obj.id),'PUT',{...obj,_revision:obj._revision||0}),
  remove:(k,id,rev)=>request(k+'/'+encodeURIComponent(id),'DELETE',{_revision:rev}),
  upload:async f=>(await request('upload','POST',f)).path,
  video:async path=>url('video?path='+encodeURIComponent(path)).href,
  invite:id=>location.origin+'/?'+new URLSearchParams({coach:account.uid,athlete:id}),
  logout(){window.open('/signout-with-chatgpt?return_to=%2F','_top')}
 };
})();
