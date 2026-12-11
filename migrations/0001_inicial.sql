-- Banco da loja (Cloudflare D1 "feitodeafeto-loja"): estoque de velas e pedidos enviados pela sacola.
-- Aplicar: npx wrangler d1 migrations apply feitodeafeto-loja --remote

-- Estoque por vela: chave "<tamanho>|<aroma>" (ex.: "40g|Baunilha"), igual a src/data/estoque.ts.
CREATE TABLE IF NOT EXISTS estoque (
  chave TEXT PRIMARY KEY,
  qtd INTEGER NOT NULL CHECK (qtd >= 0),
  atualizado TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Pedido enviado pelo WhatsApp. "baixa" guarda as velas que saíram do estoque (para devolver se cancelar).
-- status: reservado (baixou o estoque, falta pagar; solta as velas sozinho depois de 24h, ver worker/index.ts),
-- confirmado (dona segurou as velas, sem prazo), expirado (passou o prazo, velas devolvidas), pago, entregue,
-- cancelado (estoque devolvido),
-- sem_estoque (chegou quando já não havia vela: nada baixou, combinar com a cliente).
CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  criado TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'reservado',
  itens TEXT NOT NULL,
  baixa TEXT NOT NULL DEFAULT '[]',
  total REAL NOT NULL DEFAULT 0,
  cliente TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS pedidos_criado ON pedidos (criado DESC);

-- Estoque inicial (informado pela dona em 07/12/2026). A vela floral está esgotada.
INSERT OR IGNORE INTO estoque (chave, qtd) VALUES
  ('100g|Pimenta Rosa', 4),
  ('100g|Baunilha', 1),
  ('100g|Morango com Champanhe', 1),
  ('100g|Perfume das Fadas', 10),
  ('100g|Cereja com Avelã', 4),
  ('40g|Pimenta Rosa', 4),
  ('40g|Baunilha', 0),
  ('40g|Morango com Champanhe', 0),
  ('40g|Perfume das Fadas', 1),
  ('40g|Cereja com Avelã', 1),
  ('floral|Pimenta Rosa', 0),
  ('floral|Baunilha', 0),
  ('floral|Morango com Champanhe', 0),
  ('floral|Perfume das Fadas', 0),
  ('floral|Cereja com Avelã', 0);
