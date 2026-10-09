# Planilha Preditiva

App em Next.js App Router, TypeScript e Tailwind. Digite um título no último cabeçalho e pressione Enter. O Jev avalia cada linha; resultados aparecem por streaming NDJSON conforme chegam. Não há resultados de IA simulados.

## Rodar

Requer Node.js 20.9 ou superior.

```sh
npm install
```

Copie `.env.example` para `.env`. Entre em https://console.typesafe.ai, crie uma chave no painel e adicione créditos. Configure:

```dotenv
TYPESAFE_API_KEY=sua_chave
JEV_MODEL=jev-latest
JEV_CONCURRENCY=8
```

A chave fornecida nesta sessão já foi configurada localmente. `.env` é ignorado pelo Git, não é enviado ao navegador e não é registrado em logs. Não use prefixo `NEXT_PUBLIC_` para a chave.

```sh
npm run test:jev
npm run dev
```

Abra http://localhost:3000. Para produção: `npm run build && npm start`.

## Formato confirmado com chamada real

O script `scripts/test-jev.ts` faz **uma** chamada com os três tipos e imprime o JSON bruto sem headers nem chave. Teste em 09/10/2026: HTTP 200, modelo `jev-1.13.0`, 418 tokens de entrada. Campos reais: `answers.compra.noul = 0.96`; `answers.tema.choice = "entrega"`, `probabilities.entrega = 0.74`, `confidence = 0.61`; `answers.urgencia.score = 1.85`, `confidence = 0.57`, escala 0–4 em `legend`; `usage.input_tokens = 418`. Score pode ser fracionário; a interface o divide pelo maior nível para normalizar a 0–1. Probabilidade e confiança são distintas.

Documentação: https://docs.typesafe.ai/introduction/quickstart.

## Dados e títulos

Os datasets sintéticos em português ficam em `src/lib/datasets.ts`: 124 leads, 150 avaliações e 80 candidatos, com ironia, ambiguidade e mensagens curtas. Altere `rows`, `name` e `suggestions` para usar dados reais. Importar CSV cria uma aba detectando cabeçalhos e delimitador; suporta campos entre aspas e quebras de linha. Limites: 10 MB, 10.000 linhas e 40 colunas. O CSV exportado inclui valor normalizado/probabilidade e confiança separadamente e neutraliza fórmulas de planilha.

- Título terminado em `?`: `noul`; ex.: `Quer comprar?`, `Está bravo?`, `Pode prejudicar a reputação?`, `Quais recomendam?`, `Tem experiência com IA?`.
- `Tema: preço, entrega, qualidade, atendimento`: `choice`, até 255 categorias.
- Outros títulos: `score` com cinco níveis; `Sentimento` usa níveis de muito negativo a muito positivo.

Chips apenas preenchem o título. Enter ou o botão verde executam. Clique no título de uma coluna de IA para ordenar; o menu permite renomear, mudar tipo, refazer e remover. Mudar tipo/refazer consome créditos. A busca só aplica o filtro após Enter; ignora espaços extras, maiúsculas e acentos e busca cada termo no texto da linha. Busca e exportação não fazem chamadas ao Jev. Os dados e resultados ficam em memória na aba do navegador e são perdidos ao recarregar; exporte para preservá-los. O modal “Ver o que o Jev vê” prepara no servidor o JSON exato da primeira linha com o mesmo construtor de request usado no preenchimento.

## Backend e cobrança

`POST /api/fill`: `{ title, type: "auto" | "noul" | "choice" | "score", options?: string[], rows: objetos[] }`. Eventos NDJSON: `start`, `row`, `error`, `done`. Cliente isolado em `src/lib/jev.ts`; regras de pergunta em `src/lib/questions.ts`. O construtor aceita múltiplas perguntas por linha para futuras extensões.

Uma chamada por linha, pool padrão 8 (configurável entre 1 e 64), até cinco tentativas com backoff exponencial e jitter para 429 e 5xx. Respeita `Retry-After` em segundos, com espera limitada a 30 s. Timeout por chamada: 30 s. HTTP 402 interrompe o pool e mostra “Sem crédito no Jev, adicione fundos no console”. 401/403 também interrompem. Falhas de uma linha preservam as outras decisões. Cancelar interrompe chamadas pendentes; chamadas já processadas pelo provedor podem ser cobradas. Estatísticas da execução incluem somente respostas recebidas com sucesso, portanto chamadas cobradas sem resposta não podem ser contabilizadas pelo app.

Custo = soma de `usage.input_tokens` × **US$ 0,042 / 1.000.000**. Saída grátis, créditos pré-pagos; sem créditos, erro 402. Se tokens não vierem, estimativa `JSON.stringify(request).length / 4`, sinalizada na interface. Extrapolação: custo médio das linhas concluídas × 10.000. Contadores acumulam durante a sessão, inclusive quando uma coluna é refeita ou removida. Latência e duração são medidas; não há garantia de preencher 150 linhas em menos de um segundo com uma chamada por linha e concorrência 8.

O state inclui apenas campos originais, limitado a 40 campos, nomes de até 120 caracteres e textos de até 1.800 caracteres por campo. Configure `JEV_MODEL=jev-1.13.0` para fixar a versão. Modelo padrão: `jev-latest`.

O texto combinado da linha também tem um orçamento de 16.000 caracteres. Campos posteriores podem ser truncados quando o orçamento acabar.

## Verificação

```sh
npm run typecheck
npm test
npm run build
```

Os testes do parser usam o formato confirmado na API e verificam score fracionário, confiança, custo, fallback de tokens e limites do state. Não consomem créditos. `test:jev` consome créditos.

`node scripts/verify-ui.mjs` testa os fluxos em Chrome headless instalado localmente (resultados simulados só no teste) e salva capturas em `artifacts/`. `node scripts/verify-live.mjs` testa `/api/fill` com duas linhas sintéticas e **consome créditos**. Verificação real: 2 decisões em 298 ms, 592 tokens, custo US$ 0,000024864. Os testes do backend também verificam streaming, concorrência, retry em 429/503 e parada em 402, sem chamadas externas.

O layout segue as três capturas fornecidas da demo: barra compacta, abas coloridas, margem dupla vermelha, cabeçalhos verdes e colunas de IA amarelas. Os dados continuam sintéticos, com as quantidades das capturas. Para disponibilizar publicamente, adicione autenticação e limites de uso por usuário antes de expor a rota que consome seus créditos. A versão atual é destinada ao uso local.
