// Loja — Figma "E-commerce — nova versão" (página 215:112, frame 215:113). É a página inicial do site (/).
// Cada produto da vitrine aponta para um modelo de `models` (preço, fotos e pedido vêm de lá) e tem a
// sua página em /produtos/<slug>. Os textos curtos dos cards são os do Figma.
import { models, type Model } from './content';

export interface LojaProduto {
  slug: string;
  modelId: string;
  /** Nome no card e na página (aroma da vela de Natal). */
  nome: string;
  /** Vela de aroma único (edição de Natal): o card não tem escolha de aroma, só este. */
  aroma?: string;
  /** Etiqueta sobre a foto do card (Figma "Etiqueta"). */
  etiqueta: string;
  /** Descrição curta do card. */
  resumo: string;
  /** Texto pequeno ao lado do preço ("100g", "A partir de"). */
  detalhe: string;
  /** Preço exibido no card (o kit mostra o menor). */
  preco: string;
  /** Pasta das fotos por aroma (troca ao escolher o aroma no card); o kit não tem. */
  pasta?: 'floral' | '100g' | '40g' | 'natal';
  /** Foto do card (versão de 640px). */
  foto: string;
  alt: string;
  /** Pirâmide olfativa (aparece na página do produto quando existe; a dona envia aroma por aroma). */
  notas?: { cabeca: string; corpo: string; fundo: string };
  /** SEO da página do produto: título (50–60) e descrição (140–160 caracteres). */
  seoTitle: string;
  seoDescription: string;
}

/**
 * Vitrine da loja: por enquanto só a edição especial de Natal (100g, R$ 50,00), uma vela por aroma.
 * As velas de sempre (100g, 40g, kit e floral) saíram do site; os dados delas ficam em `modelosArquivados` (content.ts)
 * e as páginas antigas redirecionam para a loja (public/_redirects).
 */
const natal = (
  slug: string,
  id: string,
  nome: string,
  rotulo: string,
  seoDescription: string,
  notas?: LojaProduto['notas'],
): LojaProduto => ({
  slug,
  modelId: 'modelo-natal',
  nome,
  aroma: nome,
  etiqueta: 'Novidade',
  resumo: `Vela de Natal de 100g, feita à mão, com o rótulo ${rotulo}.`,
  detalhe: '100g',
  preco: 'R$ 50,00',
  pasta: 'natal',
  foto: `/fotos/natal/${id}-640.webp`,
  alt: `Vela de Natal de 100g ${nome}, em pote de vidro com tampa de madeira e rótulo ${rotulo}`,
  // Título de 50–60 caracteres (validate): a primeira variação que couber.
  seoTitle:
    [
      `Vela de Natal ${nome} 100g | Feito de Afeto`,
      `Vela de Natal ${nome} 100g em cera de coco | Feito de Afeto`,
      `Vela de Natal ${nome}, edição especial | Feito de Afeto`,
    ].find((t) => t.length >= 50 && t.length <= 60) ?? `Vela de Natal ${nome} | Feito de Afeto`,
  seoDescription,
  notas,
});

export const lojaProdutos: LojaProduto[] = [
  natal(
    'vela-natal-figo-caramelizado',
    'figo-caramelizado',
    'Figo Caramelizado',
    'roxo',
    'Vela de Natal Figo Caramelizado de 100g, edição especial feita à mão em Santos, com cera de coco, pote de vidro e tampa de madeira. R$ 50,00. Peça já.',
    { cabeca: 'Cassis, Toranja e Acorde Verde', corpo: 'Maçã e Folha de Figo', fundo: 'Sândalo, Baunilha e Caramelo' },
  ),
  natal(
    'vela-natal-panetone',
    'panetone',
    'Panetone',
    'verde',
    'Vela de Natal Panetone de 100g, edição especial feita à mão em Santos, com cera de coco, pote de vidro e tampa de madeira. R$ 50,00. Peça pelo WhatsApp.',
    { cabeca: 'Frutas cristalizadas e Limão Siciliano', corpo: 'Chocolate ao leite e Leite de Aveia', fundo: 'Baunilha e Cedro' },
  ),
  natal(
    'vela-natal-maca-com-canela',
    'maca-com-canela',
    'Maçã com Canela',
    'vermelho',
    'Vela de Natal Maçã com Canela de 100g, edição especial feita à mão em Santos, com cera de coco, pote de vidro e tampa de madeira. R$ 50,00. Peça já.',
    { cabeca: 'Maçã, Abacaxi e Pera', corpo: 'Ameixa, Ylang-Ylang, Framboesa, Pêssego e Cravo', fundo: 'Açúcar, Baunilha e Canela' },
  ),
  natal(
    'vela-natal-ginger-bread',
    'ginger-bread',
    'Ginger Bread',
    'marrom',
    'Vela de Natal Ginger Bread de 100g, edição especial feita à mão em Santos, com cera de coco, pote de vidro e tampa de madeira. R$ 50,00. Peça pelo WhatsApp.',
    { cabeca: 'Laranja e Gengibre', corpo: 'Cravo e Canela', fundo: 'Musk, Baunilha, Cumarina e Caramelo' },
  ),
];

/** Endereço da página do produto. */
export const urlDo = (p: LojaProduto) => `/produtos/${p.slug}`;

export const modeloDo = (p: LojaProduto): Model => {
  const m = models.find((x) => x.id === p.modelId);
  if (!m) throw new Error(`Modelo ${p.modelId} não existe em content.ts`);
  return m;
};
