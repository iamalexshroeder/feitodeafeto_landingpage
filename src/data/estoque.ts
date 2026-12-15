// Estoque de velas prontas, por tamanho e aroma. Chave "<tamanho>|<aroma>", ex.: "40g|Baunilha".
// A fonte da verdade é o banco da loja (Cloudflare D1, editado pelo painel em /painel): a página pede
// /api/estoque ao abrir e troca estes números pelos de agora. Os números abaixo valem só no build (texto
// inicial da página) e quando a API não responde (ex.: npm run dev). Ao mudar o estoque pelo painel, não
// precisa mexer aqui; dá para atualizar de vez em quando para o HTML sair mais perto do real.
// 0 = esgotada (badge "Esgotada" e fora da sacola).

export type Tamanho = '100g' | '40g' | 'floral' | 'natal';

export const estoque: Record<Tamanho, Record<string, number>> = {
  '100g': {
    'Pimenta Rosa': 4,
    Baunilha: 1,
    'Morango com Champanhe': 1,
    'Perfume das Fadas': 10,
    'Cereja com Avelã': 3,
  },
  '40g': {
    'Pimenta Rosa': 4,
    Baunilha: 0,
    'Morango com Champanhe': 0,
    'Perfume das Fadas': 1,
    'Cereja com Avelã': 1,
  },
  floral: {
    'Pimenta Rosa': 0,
    Baunilha: 0,
    'Morango com Champanhe': 0,
    'Perfume das Fadas': 0,
    'Cereja com Avelã': 0,
  },
  // Edição especial de Natal (100g). ATENÇÃO: números de partida até a dona informar o estoque real (0 = esgotada).
  natal: {
    'Figo Caramelizado': 0,
    Panetone: 0,
    'Maçã com Canela': 0,
    'Ginger Bread': 0,
  },
};

/** Chave de estoque de uma vela: "40g|Baunilha". */
export const chaveEstoque = (tamanho: string, aroma: string) => `${tamanho}|${aroma}`;

/** Quantidade em estoque (undefined = não controlado). */
export function emEstoque(chave: string): number | undefined {
  const [tamanho, aroma] = chave.split('|');
  return estoque[tamanho as Tamanho]?.[aroma];
}

/** Troca os números pelos do banco (resposta de /api/estoque). */
export function aplicarEstoque(mapa: Record<string, number>) {
  for (const [chave, qtd] of Object.entries(mapa)) {
    const [tamanho, aroma] = chave.split('|');
    if (estoque[tamanho as Tamanho] && aroma) estoque[tamanho as Tamanho][aroma] = qtd;
  }
}

/** Aromas com estoque zerado no tamanho. */
export const esgotadosEm = (tamanho: Tamanho) =>
  Object.entries(estoque[tamanho])
    .filter(([, n]) => n <= 0)
    .map(([aroma]) => aroma);

/** Texto curto para a vitrine: "Última unidade", "4 em estoque". */
export const textoEstoque = (n: number) => (n <= 0 ? 'Esgotada' : n === 1 ? 'Última unidade' : `${n} em estoque`);
