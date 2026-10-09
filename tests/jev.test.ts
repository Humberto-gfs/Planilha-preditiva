import test from 'node:test';
import assert from 'node:assert/strict';
import { questionFor, compactRow, letter } from '../src/lib/questions';
import { parseAnswer, INPUT_PRICE } from '../src/lib/jev';
test('tipos inferidos dos títulos e categorias deduplicadas', () => {
  assert.equal(questionFor('Quer comprar?').type, 'noul');
  assert.deepEqual(questionFor('Tema: preço, entrega, preço'), { type: 'choice', instructions: 'Tema: preço, entrega, preço', criteria: { preço: 'preço', entrega: 'entrega' } });
  assert.equal(questionFor('Urgência').type, 'score');
  assert.throws(() => questionFor('Tema', 'choice'));
  assert.equal(letter(26), 'AA');
});
test('parser usa campos reais, normaliza score fracionário e separa confiança', () => {
  const raw = { model: 'jev-1.13.0', answers: { column: { type: 'score', score: 1.85, confidence: .57, probabilities: { '0': .02, '1': .29, '2': .51, '3': .18, '4': 0 } } }, usage: { input_tokens: 418 } };
  const result = parseAnswer(raw, questionFor('Urgência'), {}, 82);
  assert.equal(result.value, 1.85 / 4); assert.equal(result.confidence, .57); assert.equal(result.cost, 418 * INPUT_PRICE); assert.equal(result.estimated, false);
});
test('noul incerto e fallback de tokens; respostas inválidas são rejeitadas', () => {
  const q = questionFor('Quer comprar?');
  const result = parseAnswer({ model: 'jev', answers: { column: { type: 'noul', noul: .5 } } }, q, { a: 'teste' }, 10);
  assert.equal(result.label, 'incerto'); assert.equal(result.estimated, true);
  assert.throws(() => parseAnswer({ model: 'jev', answers: { column: { type: 'noul', noul: 5 } } }, q, {}, 0));
});
test('probabilidade da categoria escolhida não é a confiança', () => {
  const result = parseAnswer({ model: 'jev', answers: { column: { type: 'choice', choice: 'entrega', confidence: .61, probabilities: { preço: .26, entrega: .74 } } } }, questionFor('Tema: preço, entrega'), {}, 10);
  assert.equal(result.value, .74); assert.equal(result.confidence, .61);
});
test('state é limitado para manter cada linha enxuta', () => { assert.equal(String(compactRow({ texto: 'a'.repeat(3000) }).texto).length, 1800); });
