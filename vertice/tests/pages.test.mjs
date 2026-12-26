import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const source = html.match(/<script>([\s\S]+?)<\/script>/)[1];
const base = 'https://vertice-treino-gde.gabrieleisinger.chatgpt.site/';
function redirect(search, hash) {
  let target;
  const location = {search, hash, replace(value) { target = value; }};
  runInNewContext(source, {URL, URLSearchParams, location});
  return target;
}
test('Pages encaminha à aplicação privada', () => assert.equal(redirect('', ''), base));
test('Convite e tela do treino chegam intactos', () => {
  assert.equal(redirect('?coach=c1&athlete=a2', '#agenda'), base+'?coach=c1&athlete=a2#agenda');
});
test('Destino externo e outros parâmetros são descartados', () => {
  assert.equal(redirect('?to=https://example.org&token=teste', '#outro'), base);
});
