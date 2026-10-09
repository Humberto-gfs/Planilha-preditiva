import assert from 'node:assert/strict';
const response = await fetch('http://localhost:3000/api/fill', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: 'Quer comprar?', type: 'auto', rows: [{ Nome: 'Ana', Mensagem: 'Quero comprar duas peças. Me passa o pix?' }, { Nome: 'Bruno', Mensagem: 'Não quero comprar. Só queria saber se vocês têm vagas.' }] }),
});
assert.equal(response.status, 200);
const events = (await response.text()).trim().split('\n').map(JSON.parse);
const results = events.filter(e => e.event === 'row');
assert.equal(results.length, 2);
assert.equal(events.at(-1).completed, 2);
assert.ok(results.every(r => !r.result.estimated && r.result.inputTokens > 0));
console.log(JSON.stringify({ verification: 'API local + Jev real', results: results.map(e => ({ index: e.index, ...e.result })), summary: events.at(-1) }, null, 2));
