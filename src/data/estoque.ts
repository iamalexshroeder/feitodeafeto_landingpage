// Estoque de velas prontas, por tamanho e aroma (informado pela dona em 07/12/2026).
// Para atualizar: troque os números e publique. 0 = esgotada (badge "Esgotada" e fora da sacola).
// O site mostra quantas restam e a sacola não deixa passar disso (avulsas e kits somados).
// A vela floral não entra aqui: segue sob encomenda, sem limite.
// Arquivo separado de content.ts porque também vai para o navegador (sacola).

export type Tamanho = '100g' | '40g';

export const estoque: Record<Tamanho, Record<string, number>> = {
  '100g': {
    'Pimenta Rosa': 4,
    Baunilha: 1,
    'Morango com Champanhe': 1,
    'Perfume das Fadas': 10,
    'Cereja com Avelã': 4,
  },
  '40g': {
    'Pimenta Rosa': 4,
    Baunilha: 0,
    'Morango com Champanhe': 0,
    'Perfume das Fadas': 1,
    'Cereja com Avelã': 1,
  },
};

/** Chave de estoque de uma vela: "40g|Baunilha". */
export const chaveEstoque = (tamanho: string, aroma: string) => `${tamanho}|${aroma}`;

/** Quantidade em estoque (undefined = não controlado, ex.: vela floral). */
export function emEstoque(chave: string): number | undefined {
  const [tamanho, aroma] = chave.split('|');
  return estoque[tamanho as Tamanho]?.[aroma];
}

/** Aromas com estoque zerado no tamanho. */
export const esgotadosEm = (tamanho: Tamanho) =>
  Object.entries(estoque[tamanho])
    .filter(([, n]) => n <= 0)
    .map(([aroma]) => aroma);

/** Texto curto para a vitrine: "Última unidade", "4 em estoque". */
export const textoEstoque = (n: number) => (n <= 0 ? 'Esgotada' : n === 1 ? 'Última unidade' : `${n} em estoque`);
