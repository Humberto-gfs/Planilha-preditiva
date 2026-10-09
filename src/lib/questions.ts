export type Kind = 'noul' | 'choice' | 'score';
export type Row = Record<string, string | number | boolean | null>;
export type Question = { type: 'noul'; instructions: string } | { type: 'choice'; instructions: string; criteria: Record<string, string> } | { type: 'score'; instructions: string; criteria: string[] };
export type Result = { value: number; label: string; probabilities?: Record<string, number>; confidence?: number; inputTokens: number; estimated: boolean; cost: number; latencyMs: number };
export function questionFor(title: string, type: Kind | 'auto' = 'auto', options?: string[]): Question {
  const split = title.indexOf(':');
  const choices = (options?.length ? options : split >= 0 ? title.slice(split + 1).split(',') : []).map(s => s.trim()).filter(Boolean);
  const kind = type === 'auto' ? title.trim().endsWith('?') ? 'noul' : split >= 0 && choices.length > 1 ? 'choice' : 'score' : type;
  if (kind === 'choice') {
    const unique = [...new Set(choices)];
    if (unique.length < 2 || unique.length > 255) throw new Error('Categorias precisam de 2 a 255 opções separadas por vírgula.');
    return { type: kind, instructions: title, criteria: Object.fromEntries(unique.map(s => [s, s])) };
  }
  if (kind === 'noul') return { type: kind, instructions: title };
  return { type: kind, instructions: title, criteria: /sentimento/i.test(title) ? ['Muito negativo', 'Negativo', 'Neutro', 'Positivo', 'Muito positivo'] : ['Muito baixo', 'Baixo', 'Médio', 'Alto', 'Muito alto'] };
}
export function compactRow(row: Row): Row {
  let remaining = 16000;
  return Object.fromEntries(Object.entries(row).slice(0, 40).map(([key, value]) => {
    const name = key.slice(0, 120);
    remaining -= name.length + 20;
    const compact = typeof value === 'string' ? value.slice(0, Math.max(0, Math.min(1800, remaining))) : value;
    remaining -= typeof compact === 'string' ? compact.length : 20;
    return [name, compact];
  }));
}
export const typeLabel: Record<Kind, string> = { noul: 'Sim/não', choice: 'Categorias', score: 'Score' };
export function letter(index: number): string { return index < 26 ? String.fromCharCode(65 + index) : letter(Math.floor(index / 26) - 1) + letter(index % 26); }
