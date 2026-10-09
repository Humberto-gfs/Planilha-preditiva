import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());
async function main() {
  const key = process.env.TYPESAFE_API_KEY;
  if (!key) throw new Error('Configure TYPESAFE_API_KEY no .env');
  const response = await fetch('https://api.typesafe.ai/v1/systemone', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      state: { nome: 'Ana', mensagem: 'Quero comprar dois hoje. Quanto custa o frete para São Paulo?' },
      model: process.env.JEV_MODEL || 'jev-latest',
      questions: {
        compra: { type: 'noul', instructions: 'Quer comprar?' },
        tema: { type: 'choice', instructions: 'Qual é o tema da mensagem?', criteria: { preço: 'preço', entrega: 'entrega', qualidade: 'qualidade' } },
        urgencia: { type: 'score', instructions: 'Urgência', criteria: ['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'] },
      },
    }),
    signal: AbortSignal.timeout(30000),
  });
  console.log(`HTTP ${response.status}`);
  console.log(JSON.stringify(await response.json(), null, 2));
  if (!response.ok) process.exitCode = 1;
}
main().catch(() => { console.error('Falha no teste: verifique conexão, chave e créditos.'); process.exitCode = 1; });
