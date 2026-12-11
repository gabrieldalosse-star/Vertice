const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf'};
const port=Number(process.env.PORT||4173);
http.createServer((req,res)=>{
  let url;
  try { url = decodeURIComponent(new URL(req.url,'http://localhost').pathname) } catch { res.writeHead(400).end(); return }
  if(url==='/')url='/index.html';
  const file=path.resolve(root,'.'+url);
  if(!file.startsWith(root+path.sep)||!types[path.extname(file)]){res.writeHead(404).end();return}
  fs.readFile(file,(err,body)=>{if(err){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store'});res.end(body)});
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
