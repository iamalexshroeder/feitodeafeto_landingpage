-- Edição especial de Natal: estoque de partida em 0 (a dona ajusta no /painel). O Worker também faz este INSERT OR IGNORE.
INSERT OR IGNORE INTO estoque (chave, qtd) VALUES
  ('natal|Figo Caramelizado', 0),
  ('natal|Panetone', 0),
  ('natal|Maçã com Canela', 0),
  ('natal|Ginger Bread', 0);
