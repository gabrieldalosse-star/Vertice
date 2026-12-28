import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = (name) => readFileSync(new URL('../public/'+name,import.meta.url));
test('BEZERK na página de entrada e no aplicativo instalado',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest'));
 assert.equal(manifest.short_name,'BEZERK');
 assert.equal(manifest.name,'BEZERK');
 assert.match(String(read('index.html')),/<title>BEZERK/);
 assert.match(String(read('web/vertice.svg')), /aria-label="BEZERK"/);
 for(const icon of manifest.icons){
  const png=read(icon.src);
  assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20));
 }
 assert.equal(read('web/bezerk-touch.png').readUInt32BE(16),180);
});
