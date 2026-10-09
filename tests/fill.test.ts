import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../src/app/api/fill/route';
import { decide } from '../src/lib/jev';
const request = (rows: unknown[]) => new Request('http://localhost/api/fill', { method: 'POST', body: JSON.stringify({ title: 'Quer comprar?', rows }) });
test('rota transmite decisões e limita concorrência; valida entrada; 402 para o pool', async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.TYPESAFE_API_KEY, originalPool = process.env.JEV_CONCURRENCY;
  process.env.TYPESAFE_API_KEY = 'test-only'; process.env.JEV_CONCURRENCY = '2';
  try {
    assert.equal((await POST(request([]))).status, 400);
    let active = 0, max = 0, calls = 0;
    globalThis.fetch = async () => { calls++; active++; max = Math.max(max, active); await new Promise(resolve => setTimeout(resolve, 5)); active--; return Response.json({ model: 'jev', answers: { column: { type: 'noul', noul: .85 } }, usage: { input_tokens: 100 } }); };
    const response = await POST(request(Array.from({ length: 5 }, (_, i) => ({ message: `Linha ${i}` }))));
    const events = (await response.text()).trim().split('\n').map(s => JSON.parse(s));
    assert.equal(max, 2); assert.equal(calls, 5); assert.equal(events.filter(e => e.event === 'row').length, 5);
    assert.equal(events.at(-1).completed, 5); assert.equal(events.at(-1).inputTokens, 500);
    calls = 0;
    globalThis.fetch = async () => { calls++; return Response.json({}, { status: 402 }); };
    const stopped = (await (await POST(request(Array.from({ length: 20 }, () => ({ message: 'Teste' }))))).text()).trim().split('\n').map(s => JSON.parse(s));
    assert.ok(calls <= 2); assert.equal(stopped.at(-1).stopped, true);
    assert.match(stopped.find(e => e.event === 'error').message, /Sem crédito/);
    calls = 0;
    globalThis.fetch = async () => { calls++; return calls < 3 ? Response.json({}, { status: calls === 1 ? 429 : 503 }) : Response.json({ model: 'jev', answers: { column: { type: 'noul', noul: .9 } }, usage: { input_tokens: 5 } }); };
    const result = await decide({ message: 'Teste' }, { type: 'noul', instructions: 'Quer comprar?' }, new AbortController().signal);
    assert.equal(calls, 3); assert.equal(result.value, .9);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.TYPESAFE_API_KEY; else process.env.TYPESAFE_API_KEY = originalKey;
    if (originalPool === undefined) delete process.env.JEV_CONCURRENCY; else process.env.JEV_CONCURRENCY = originalPool;
  }
});
