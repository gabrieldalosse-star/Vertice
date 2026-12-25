fs.mkdirSync("worker",{recursive:true});
import fs from 'node:fs';
import path from 'node:path';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webmanifest':'application/manifest+json','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const files={};
for(const name of fs.readdirSync('public',{recursive:true})){
 const type=mime[path.extname(name)];
 if(type)files['/'+name]=[type,fs.readFileSync('public/'+name,'base64')]
}
fs.writeFileSync('worker/index.js',fs.readFileSync('api.mjs','utf8')+'\nconst files='+JSON.stringify(files)+';\n'+fs.readFileSync('router.js','utf8'));
