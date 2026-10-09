import { decide, JevError } from '@/lib/jev';
import { questionFor, type Row } from '@/lib/questions';
export const runtime = 'nodejs';
export const maxDuration = 300;
export async function POST(request: Request) {
  let input;
  try { input = await request.json(); } catch { return Response.json({ error: 'JSON inválido.' }, { status: 400 }); }
  const { title, type = 'auto', options, rows } = input;
  if (typeof title !== 'string' || !title.trim() || title.length > 300 || !['auto', 'noul', 'choice', 'score'].includes(type) || !Array.isArray(rows) || !rows.length || rows.length > 10000 || rows.some((r: unknown) => !r || typeof r !== 'object' || Array.isArray(r) || Object.values(r).some(v => v !== null && !['string', 'number', 'boolean'].includes(typeof v))) || (options !== undefined && (!Array.isArray(options) || options.some((o: unknown) => typeof o !== 'string')))) return Response.json({ error: 'Envie um título e de 1 a 10.000 linhas válidas.' }, { status: 400 });
  let question;
  try { question = questionFor(title.trim(), type, options); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
  if (!process.env.TYPESAFE_API_KEY) return Response.json({ error: 'Configure TYPESAFE_API_KEY no .env do servidor.' }, { status: 503 });
  const configured = Number(process.env.JEV_CONCURRENCY || 8);
  const concurrency = Math.min(rows.length, Math.max(1, Math.min(64, Number.isFinite(configured) ? Math.floor(configured) : 8)));
  const abort = new AbortController();
  const onAbort = () => abort.abort(); request.signal.addEventListener('abort', onAbort, { once: true });
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let cursor = 0, completed = 0, tokens = 0, cost = 0, estimates = 0, failures = 0, stopped = false;
      const start = performance.now();
      const emit = (event: unknown) => { if (!abort.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n')); };
      emit({ event: 'start', question, concurrency, total: rows.length });
      await Promise.all(Array.from({ length: concurrency }, async () => {
        while (!stopped && !abort.signal.aborted && cursor < rows.length) {
          const index = cursor++;
          try {
            const result = await decide(rows[index] as Row, question, abort.signal);
            completed++; tokens += result.inputTokens; cost += result.cost; if (result.estimated) estimates++;
            emit({ event: 'row', index, result });
          } catch (error) {
            if (abort.signal.aborted) return;
            const e = error instanceof JevError ? error : new JevError('Erro ao preencher esta linha.', 500);
            failures++; emit({ event: 'error', index, message: e.message, status: e.status });
            if ([401, 402, 403].includes(e.status)) { stopped = true; abort.abort(); }
          }
        }
      }));
      if (!request.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify({ event: 'done', completed, failures, inputTokens: tokens, cost, estimates, elapsedMs: Math.round(performance.now() - start), concurrency, stopped }) + '\n'));
      request.signal.removeEventListener('abort', onAbort); controller.close();
    },
    cancel() { abort.abort(); request.signal.removeEventListener('abort', onAbort); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' } });
}
