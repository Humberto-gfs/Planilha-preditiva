import { compactRow, type Question, type Result, type Row } from './questions';
export const INPUT_PRICE = 0.042 / 1_000_000;
export class JevError extends Error { constructor(message: string, public status: number) { super(message); } }
export type JevResponse = { model: string; answers: Record<string, { type: string; noul?: number; choice?: string; score?: number; confidence?: number; probabilities?: Record<string, number> }>; usage?: { input_tokens?: number; output_tokens?: number } };
export function makeRequest(row: Row, questions: Record<string, Question>) {
  return { state: compactRow(row), model: process.env.JEV_MODEL || 'jev-latest', questions };
}
export function parseAnswer(raw: JevResponse, question: Question, body: unknown, latencyMs: number, id = 'column'): Result {
  const answer = raw.answers?.[id];
  if (!answer || answer.type !== question.type) throw new JevError('Resposta inesperada do Jev.', 502);
  const value = question.type === 'noul' ? answer.noul : question.type === 'score' ? typeof answer.score === 'number' ? answer.score / (question.criteria.length - 1) : undefined : answer.probabilities?.[answer.choice || ''];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) throw new JevError('Resposta inválida do Jev.', 502);
  if (question.type === 'choice' && !Object.hasOwn(question.criteria, answer.choice || '')) throw new JevError('Categoria inválida do Jev.', 502);
  const actual = raw.usage?.input_tokens;
  const estimated = typeof actual !== 'number' || !Number.isFinite(actual) || actual < 0;
  const inputTokens = estimated ? Math.ceil(JSON.stringify(body).length / 4) : actual!;
  return { value, label: question.type === 'noul' ? value >= .7 ? 'sim' : value <= .3 ? 'não' : 'incerto' : question.type === 'choice' ? answer.choice! : value.toFixed(2), confidence: answer.confidence, probabilities: answer.probabilities, inputTokens, estimated, cost: inputTokens * INPUT_PRICE, latencyMs };
}
export async function decide(row: Row, question: Question, signal: AbortSignal): Promise<Result> {
  const body = makeRequest(row, { column: question });
  const key = process.env.TYPESAFE_API_KEY;
  if (!key) throw new JevError('Configure TYPESAFE_API_KEY no .env do servidor.', 503);
  for (let attempt = 0; attempt < 5; attempt++) {
    const start = performance.now();
    let response: Response;
    try {
      response = await fetch('https://api.typesafe.ai/v1/systemone', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) });
    } catch { throw new JevError(signal.aborted ? 'Execução cancelada.' : 'Não foi possível conectar ao Jev. Tente novamente.', 502); }
    if (response.status === 402) throw new JevError('Sem crédito no Jev, adicione fundos no console', 402);
    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      const retry = Number(response.headers.get('retry-after'));
      const delay = Math.min(30000, Math.max(350 * 2 ** attempt + Math.random() * 200, Number.isFinite(retry) ? retry * 1000 : 0));
      await new Promise<void>((resolve, reject) => { const cancel = () => { clearTimeout(timer); reject(new JevError('Execução cancelada.', 499)); }; const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve(); }, delay); signal.addEventListener('abort', cancel, { once: true }); if (signal.aborted) cancel(); });
      continue;
    }
    if (!response.ok) throw new JevError(response.status === 401 || response.status === 403 ? 'Chave do Jev inválida ou sem permissão.' : `Jev retornou HTTP ${response.status}. Tente novamente.`, response.status);
    let raw: JevResponse;
    try { raw = await response.json(); } catch { throw new JevError('Jev retornou JSON inválido.', 502); }
    return parseAnswer(raw, question, body, Math.round(performance.now() - start));
  }
  throw new JevError('Limite de tentativas atingido.', 429);
}
