import { makeRequest } from '@/lib/jev';
import { questionFor } from '@/lib/questions';
export async function POST(request: Request) {
  try { const { title, type, options, row } = await request.json(); return Response.json(makeRequest(row, { column: questionFor(title, type, options) })); }
  catch { return Response.json({ error: 'Título, opções ou linha inválidos.' }, { status: 400 }); }
}
