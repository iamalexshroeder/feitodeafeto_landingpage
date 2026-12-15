// Servidor da loja (Cloudflare Worker): só responde em /api/*; o resto do site continua estático (dist/).
// - GET  /api/estoque                 estoque atual (público), usado pela vitrine e pela sacola
// - POST /api/pedido                  a sacola reserva as velas quando a cliente toca em "Enviar pelo WhatsApp"
// - GET  /api/painel                  estoque + últimos pedidos (painel, com senha)
// - PUT  /api/painel/estoque          { chave, qtd } muda o estoque de uma vela
// - POST /api/painel/pedido           { codigo, status } marca confirmado/pago/entregue/cancelado (cancelar devolve as velas)
// Reserva com prazo: pedido "reservado" que ninguém confirmou ou pagou em HORAS_RESERVA horas vira "expirado" e as
// velas voltam para o estoque (feito na hora, a cada chamada da API; não precisa de agendador).
// Senha do painel: secret PAINEL_SENHA no Cloudflare (Workers & Pages › projeto › Settings › Variables and Secrets).

interface D1Result<T> {
  results: T[];
  meta: { changes: number };
}
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<unknown>>;
}
interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result<unknown>[]>;
}
interface Env {
  DB: D1Database;
  ASSETS: { fetch(request: Request): Promise<Response> };
  PAINEL_SENHA?: string;
}

interface Linha {
  chave: string;
  qtd: number;
  atualizado: string;
}
interface Pedido {
  codigo: string;
  criado: string;
  status: string;
  itens: string;
  baixa: string;
  total: number;
  cliente: string;
}
type Baixa = { chave: string; qtd: number }[];

const CHAVE = /^(100g|40g|floral|natal)\|[\p{L} ]{2,40}$/u;
const CODIGO = /^[A-Z0-9]{6,12}$/;
const STATUS = ['confirmado', 'pago', 'entregue', 'cancelado'] as const;

// Prazo da reserva. Só pedidos criados a partir de EXPIRA_A_PARTIR_DE (UTC, hora da publicação desta regra)
// expiram sozinhos: os pedidos antigos continuam como estavam, até a dona marcar pago ou cancelar.
const HORAS_RESERVA = 24;
const EXPIRA_A_PARTIR_DE = '2026-12-11 20:00:00';
// Status em que o pedido está segurando velas do estoque.
const SEGURANDO = "('reservado','confirmado','pago','entregue')";

// Banco novo (o deploy cria vazio): tabelas e estoque inicial, uma vez por instância. Tudo "IF NOT EXISTS" /
// "OR IGNORE": rodar de novo não muda nada (nem apaga o estoque já mexido pelo painel). Igual a migrations/0001.
const ESTOQUE_INICIAL: [string, number][] = [
  ['100g|Pimenta Rosa', 4],
  ['100g|Baunilha', 1],
  ['100g|Morango com Champanhe', 1],
  ['100g|Perfume das Fadas', 10],
  ['100g|Cereja com Avelã', 3],
  ['40g|Pimenta Rosa', 4],
  ['40g|Baunilha', 0],
  ['40g|Morango com Champanhe', 0],
  ['40g|Perfume das Fadas', 1],
  ['40g|Cereja com Avelã', 1],
  ['floral|Pimenta Rosa', 0],
  ['floral|Baunilha', 0],
  ['floral|Morango com Champanhe', 0],
  ['floral|Perfume das Fadas', 0],
  ['floral|Cereja com Avelã', 0],
  // Edição especial de Natal: partida em 0 até a dona informar o estoque (ajuste no /painel).
  ['natal|Figo Caramelizado', 0],
  ['natal|Panetone', 0],
  ['natal|Maçã com Canela', 0],
  ['natal|Ginger Bread', 0],
];
let pronto: Promise<unknown> | null = null;
function prepararBanco(env: Env) {
  pronto ??= env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS estoque (chave TEXT PRIMARY KEY, qtd INTEGER NOT NULL CHECK (qtd >= 0), atualizado TEXT NOT NULL DEFAULT (datetime('now')))",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS pedidos (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT NOT NULL UNIQUE, criado TEXT NOT NULL DEFAULT (datetime('now')), status TEXT NOT NULL DEFAULT 'reservado', itens TEXT NOT NULL, baixa TEXT NOT NULL DEFAULT '[]', total REAL NOT NULL DEFAULT 0, cliente TEXT NOT NULL DEFAULT '')",
    ),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS pedidos_criado ON pedidos (criado DESC)'),
    ...ESTOQUE_INICIAL.map(([chave, qtd]) =>
      env.DB.prepare('INSERT OR IGNORE INTO estoque (chave, qtd) VALUES (?, ?)').bind(chave, qtd),
    ),
  ]).catch((e) => {
    pronto = null; // tenta de novo na próxima requisição
    throw e;
  });
  return pronto;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });

async function lerEstoque(env: Env) {
  const { results } = await env.DB.prepare('SELECT chave, qtd, atualizado FROM estoque ORDER BY chave').all<Linha>();
  return results;
}
const mapa = (linhas: Linha[]) => Object.fromEntries(linhas.map((l) => [l.chave, l.qtd]));

async function corpo<T>(request: Request): Promise<T | null> {
  const texto = await request.text();
  if (texto.length > 20_000) return null;
  try {
    return JSON.parse(texto) as T;
  } catch {
    return null;
  }
}

/** Compara a senha sem vazar o tempo de comparação. */
async function senhaOk(request: Request, env: Env) {
  const esperada = env.PAINEL_SENHA ?? '';
  const enviada = (request.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  if (esperada.length < 12 || !enviada) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(esperada)),
    crypto.subtle.digest('SHA-256', enc.encode(enviada)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Devolve as velas ao estoque e muda o status, tudo ou nada. Só vale se o pedido ainda estiver nos status `de`
 *  (a conferência fica dentro do próprio lote, então duas chamadas ao mesmo tempo não devolvem em dobro). */
function devolver(env: Env, codigo: string, baixa: Baixa, para: string, de: string) {
  return env.DB.batch([
    ...baixa.map((b) =>
      env.DB.prepare(
        `UPDATE estoque SET qtd = qtd + ?, atualizado = datetime('now') WHERE chave = ? AND EXISTS (SELECT 1 FROM pedidos WHERE codigo = ? AND status IN ${de})`,
      ).bind(b.qtd, b.chave, codigo),
    ),
    env.DB.prepare(`UPDATE pedidos SET status = ? WHERE codigo = ? AND status IN ${de}`).bind(para, codigo),
  ]);
}

/** Pedidos reservados há mais de HORAS_RESERVA horas, sem confirmação nem pagamento, soltam as velas. */
async function expirarReservas(env: Env) {
  const { results } = await env.DB.prepare(
    "SELECT codigo, baixa FROM pedidos WHERE status = 'reservado' AND criado >= ? AND criado < datetime('now', ?) LIMIT 50",
  )
    .bind(EXPIRA_A_PARTIR_DE, `-${HORAS_RESERVA} hours`)
    .all<Pedido>();
  for (const p of results) await devolver(env, p.codigo, JSON.parse(p.baixa) as Baixa, 'expirado', "('reservado')");
}

// Pedido vindo da sacola: baixa as velas de uma vez só (transação). Se alguma faltar, nada baixa e o pedido
// fica como "sem_estoque" para a dona combinar com a cliente.
async function novoPedido(request: Request, env: Env) {
  const body = await corpo<{
    codigo?: string;
    itens?: { title?: string; detail?: string; qty?: number; unit?: number; stock?: string[] }[];
    total?: number;
    cliente?: string;
  }>(request);
  if (!body || !CODIGO.test(body.codigo ?? '') || !Array.isArray(body.itens) || body.itens.length === 0)
    return json({ erro: 'pedido inválido' }, 400);

  const existente = await env.DB.prepare('SELECT status FROM pedidos WHERE codigo = ?').bind(body.codigo).first<{ status: string }>();
  if (existente) return json({ ok: true, status: existente.status, estoque: mapa(await lerEstoque(env)) });

  const itens = body.itens.slice(0, 30).map((i) => ({
    title: String(i.title ?? '').slice(0, 80),
    detail: String(i.detail ?? '').slice(0, 160),
    qty: Math.max(1, Math.min(30, Math.floor(Number(i.qty) || 1))),
    unit: Math.max(0, Number(i.unit) || 0),
    stock: (Array.isArray(i.stock) ? i.stock : []).filter((k) => typeof k === 'string' && CHAVE.test(k)).slice(0, 3),
  }));
  const precisa = new Map<string, number>();
  for (const i of itens) for (const k of i.stock) precisa.set(k, (precisa.get(k) ?? 0) + i.qty);
  const baixa = [...precisa].map(([chave, qtd]) => ({ chave, qtd }));
  if (baixa.reduce((n, b) => n + b.qtd, 0) > 60) return json({ erro: 'quantidade acima do permitido' }, 400);

  const total = itens.reduce((n, i) => n + i.unit * i.qty, 0);
  const cliente = String(body.cliente ?? '').slice(0, 300);
  const inserir = (status: string, b: typeof baixa) =>
    env.DB.prepare('INSERT INTO pedidos (codigo, status, itens, baixa, total, cliente) VALUES (?, ?, ?, ?, ?, ?)').bind(
      body.codigo,
      status,
      JSON.stringify(itens),
      JSON.stringify(b),
      total,
      cliente,
    );

  try {
    // qtd tem CHECK (qtd >= 0): se alguma vela faltar, o lote inteiro falha e nada baixa.
    await env.DB.batch([
      ...baixa.map((b) =>
        env.DB.prepare("UPDATE estoque SET qtd = qtd - ?, atualizado = datetime('now') WHERE chave = ?").bind(b.qtd, b.chave),
      ),
      inserir('reservado', baixa),
    ]);
    return json({ ok: true, status: 'reservado', estoque: mapa(await lerEstoque(env)) });
  } catch {
    await inserir('sem_estoque', []).run().catch(() => undefined);
    return json({ ok: false, status: 'sem_estoque', estoque: mapa(await lerEstoque(env)) }, 409);
  }
}

async function painel(request: Request, env: Env, rota: string) {
  if (!env.PAINEL_SENHA || env.PAINEL_SENHA.length < 12)
    return json({ erro: 'Senha do painel não configurada no Cloudflare (PAINEL_SENHA, 12+ caracteres).' }, 503);
  if (!(await senhaOk(request, env))) return json({ erro: 'Senha incorreta.' }, 401);

  if (rota === '/api/painel' && request.method === 'GET') {
    await expirarReservas(env).catch((e) => console.error('expirarReservas', e));
    const { results } = await env.DB.prepare(
      'SELECT codigo, criado, status, itens, baixa, total, cliente FROM pedidos ORDER BY id DESC LIMIT 60',
    ).all<Pedido>();
    return json({
      estoque: await lerEstoque(env),
      horasReserva: HORAS_RESERVA,
      pedidos: results.map((p) => ({
        ...p,
        itens: JSON.parse(p.itens),
        baixa: JSON.parse(p.baixa),
        // Quando a reserva solta as velas sozinha (só enquanto estiver "reservado").
        expira:
          p.status === 'reservado' && p.criado >= EXPIRA_A_PARTIR_DE
            ? new Date(Date.parse(p.criado.replace(' ', 'T') + 'Z') + HORAS_RESERVA * 3_600_000).toISOString()
            : null,
      })),
    });
  }

  if (rota === '/api/painel/estoque' && request.method === 'PUT') {
    const body = await corpo<{ chave?: string; qtd?: number }>(request);
    const qtd = Math.floor(Number(body?.qtd));
    if (!body || !CHAVE.test(body.chave ?? '') || !(qtd >= 0 && qtd <= 999)) return json({ erro: 'valor inválido' }, 400);
    await env.DB.prepare(
      "INSERT INTO estoque (chave, qtd) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET qtd = excluded.qtd, atualizado = datetime('now')",
    )
      .bind(body.chave, qtd)
      .run();
    return json({ ok: true, estoque: await lerEstoque(env) });
  }

  if (rota === '/api/painel/pedido' && request.method === 'POST') {
    const body = await corpo<{ codigo?: string; status?: string }>(request);
    if (!body || !CODIGO.test(body.codigo ?? '') || !STATUS.includes(body.status as (typeof STATUS)[number]))
      return json({ erro: 'valor inválido' }, 400);
    const p = await env.DB.prepare('SELECT status, baixa FROM pedidos WHERE codigo = ?').bind(body.codigo).first<Pedido>();
    if (!p) return json({ erro: 'pedido não encontrado' }, 404);
    if (p.status === 'cancelado') return json({ erro: 'pedido já cancelado' }, 409);
    const baixa = JSON.parse(p.baixa) as Baixa;

    if (body.status === 'cancelado') {
      // Segurando velas: devolve ao estoque. Expirado ou sem estoque: não há nada a devolver, só arquiva.
      if (p.status === 'expirado' || p.status === 'sem_estoque')
        await env.DB.prepare('UPDATE pedidos SET status = ? WHERE codigo = ?').bind('cancelado', body.codigo).run();
      else await devolver(env, body.codigo!, baixa, 'cancelado', SEGURANDO);
      return json({ ok: true });
    }

    if (p.status === 'expirado') {
      // Reativar um pedido expirado: pega as velas de volta; se já não houver, nada muda.
      try {
        await env.DB.batch([
          ...baixa.map((b) =>
            env.DB.prepare(
              "UPDATE estoque SET qtd = qtd - ?, atualizado = datetime('now') WHERE chave = ? AND EXISTS (SELECT 1 FROM pedidos WHERE codigo = ? AND status = 'expirado')",
            ).bind(b.qtd, b.chave, body.codigo),
          ),
          env.DB.prepare("UPDATE pedidos SET status = ? WHERE codigo = ? AND status = 'expirado'").bind(body.status, body.codigo),
        ]);
      } catch {
        return json({ erro: 'Não há velas suficientes no estoque para reativar este pedido.' }, 409);
      }
      return json({ ok: true });
    }

    await env.DB.prepare('UPDATE pedidos SET status = ? WHERE codigo = ?').bind(body.status, body.codigo).run();
    return json({ ok: true });
  }

  return json({ erro: 'não encontrado' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const rota = new URL(request.url).pathname.replace(/\/$/, '');
    try {
      if (rota.startsWith('/api/')) await prepararBanco(env);
      if (rota === '/api/estoque' && request.method === 'GET') {
        await expirarReservas(env).catch((e) => console.error('expirarReservas', e));
        return json({ estoque: mapa(await lerEstoque(env)) });
      }
      if (rota === '/api/pedido' && request.method === 'POST') {
        await expirarReservas(env).catch((e) => console.error('expirarReservas', e));
        return await novoPedido(request, env);
      }
      if (rota.startsWith('/api/painel')) return await painel(request, env, rota);
      if (rota.startsWith('/api/')) return json({ erro: 'não encontrado' }, 404);
      return env.ASSETS.fetch(request);
    } catch (e) {
      // Fica nos logs do Cloudflare (Workers & Pages › projeto › Logs).
      console.error('erro na API', request.method, rota, e instanceof Error ? e.message : e);
      return json({ erro: 'erro no servidor' }, 500);
    }
  },
};
