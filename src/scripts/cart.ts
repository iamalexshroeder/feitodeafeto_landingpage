// Sacola de compras (só no navegador): guarda os itens e os dados de entrega no próprio aparelho
// (localStorage) e monta a mensagem do pedido para o WhatsApp. Sem servidor: o Pix (QR code com o valor
// das velas, ver pix.ts) é conferido pela loja no app do banco, e o frete é combinado na conversa.

import { aplicarEstoque, emEstoque } from '../data/estoque';

export interface CartItem {
  /** Chave única da combinação (modelo + tamanho + aromas) — itens iguais somam quantidade. */
  key: string;
  /** Ex.: "Vela de 100g" ou "Kit com 3 velas de 40g". */
  title: string;
  /** Ex.: "Baunilha" ou "Morango com Champanhe, Cereja com Avelã e a escolher". */
  detail: string;
  /** Preço unitário em reais. */
  unit: number;
  qty: number;
  thumb: string;
  /** Velas do estoque que cada unidade usa (ex.: ["40g|Baunilha"]; kit: as 3). Sem isso, não há limite. */
  stock?: string[];
}

export interface Customer {
  name: string;
  cep: string;
  /** Rua (logradouro). */
  address: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  notes: string;
}

const ITEMS_KEY = 'fda-sacola';
const CUSTOMER_KEY = 'fda-sacola-dados';
const emptyCustomer: Customer = {
  name: '',
  cep: '',
  address: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  notes: '',
};

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* modo privado ou armazenamento bloqueado: a sacola vale só nesta visita */
  }
};

let items: CartItem[] = read<CartItem[]>(ITEMS_KEY, []);
let customer: Customer = { ...emptyCustomer, ...read<Partial<Customer>>(CUSTOMER_KEY, {}) };

const emit = () => {
  write(ITEMS_KEY, items);
  window.dispatchEvent(new CustomEvent('cart:change', { detail: { count: count(), total: total() } }));
};

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const getItems = () => items;
export const count = () => items.reduce((n, i) => n + i.qty, 0);
export const total = () => items.reduce((n, i) => n + i.unit * i.qty, 0);

/** Quantas velas desta chave de estoque já estão na sacola (avulsas e kits). */
const used = (chave: string) =>
  items.reduce((n, i) => n + i.qty * (i.stock ?? []).filter((k) => k === chave).length, 0);

/** Quantas ainda cabem na sacola (undefined = sem controle de estoque). */
export function left(chave: string): number | undefined {
  const total = emEstoque(chave);
  return total === undefined ? undefined : Math.max(0, total - used(chave));
}

/** Cabe mais `qty` unidades de um item que usa estas velas? */
export function canAdd(stock: string[] = [], qty = 1): boolean {
  return [...new Set(stock)].every((k) => {
    const l = left(k);
    return l === undefined || stock.filter((s) => s === k).length * qty <= l;
  });
}

/** Põe na sacola; devolve false (e não põe) se passar do estoque. */
export function add(item: Omit<CartItem, 'qty'>, qty = 1): boolean {
  if (!canAdd(item.stock, qty)) return false;
  const found = items.find((i) => i.key === item.key);
  if (found) found.qty += qty;
  else items = [...items, { ...item, qty }];
  track('add_to_cart', { item: item.title, detail: item.detail, value: item.unit });
  emit();
  window.dispatchEvent(
    new CustomEvent('cart:added', {
      detail: { title: item.title, detail: item.detail, thumb: item.thumb, count: count() },
    }),
  );
  return true;
}

export function setQty(key: string, qty: number) {
  const item = items.find((i) => i.key === key);
  if (item && qty > item.qty && !canAdd(item.stock, qty - item.qty)) return;
  items = qty <= 0 ? items.filter((i) => i.key !== key) : items.map((i) => (i.key === key ? { ...i, qty } : i));
  emit();
}

export function remove(key: string) {
  setQty(key, 0);
}

export function clear() {
  items = [];
  emit();
}

export const getCustomer = () => customer;
export function setCustomer(data: Partial<Customer>) {
  customer = { ...customer, ...data };
  write(CUSTOMER_KEY, customer);
}

/** Velas da sacola que passam do estoque de agora (ex.: outra cliente levou a última). */
export function excedentes(): { chave: string; resta: number }[] {
  const chaves = new Set(items.flatMap((i) => i.stock ?? []));
  return [...chaves]
    .map((chave) => ({ chave, resta: emEstoque(chave) ?? Infinity, usa: used(chave) }))
    .filter((c) => c.usa > c.resta)
    .map(({ chave, resta }) => ({ chave, resta }));
}

// Estoque ao vivo: a página pede o estoque do banco ao abrir (e antes de revisar o pedido) e avisa os
// componentes com "estoque:change". Sem resposta (ex.: npm run dev), valem os números do build.
let pedindo: Promise<void> | null = null;
export function atualizarEstoque(): Promise<void> {
  pedindo ??= fetch('/api/estoque', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { estoque?: Record<string, number> } | null) => {
      if (!data?.estoque) return;
      aplicarEstoque(data.estoque);
      window.dispatchEvent(new CustomEvent('estoque:change'));
    })
    .catch(() => undefined)
    .finally(() => (pedindo = null));
  return pedindo;
}
if (typeof window !== 'undefined') void atualizarEstoque();

/** Código curto do pedido (vai na mensagem e no painel): 8 letras/números sem os que confundem. */
export function novoCodigo(): string {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => letras[b % letras.length]).join('');
}

/** Reserva as velas no estoque (o banco baixa) quando a cliente envia o pedido; depois esvazia a sacola. */
export function enviarPedido(codigo: string) {
  const c = customer;
  const cliente = [c.name, c.district, c.city].map((v) => v.trim()).filter(Boolean).join(' · ');
  return fetch('/api/pedido', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo, itens: items, total: total(), cliente }),
    keepalive: true,
  })
    .then(async (r) => {
      const data = (await r.json().catch(() => null)) as { estoque?: Record<string, number> } | null;
      if (data?.estoque) {
        aplicarEstoque(data.estoque);
        window.dispatchEvent(new CustomEvent('estoque:change'));
      }
      if (r.ok || r.status === 409) clear();
    })
    .catch(() => undefined);
}

/** Mensagem do pedido para o WhatsApp. `pix`: a sacola mostrou o QR code do Pix com o valor das velas. */
export function orderMessage(pix = false, codigo = ''): string {
  const lines = items.map((i) => `• ${i.qty}× ${i.title}${i.detail ? ` — ${i.detail}` : ''} (${brl(i.unit * i.qty)})`);
  const c = customer;
  const street = [c.address.trim(), c.number.trim()].filter(Boolean).join(', ');
  const where = [street, c.complement.trim(), c.district.trim(), c.city.trim()].filter(Boolean).join(', ');
  // Blocos separados por linha em branco; *texto* vira negrito no WhatsApp.
  const entrega = [
    c.name.trim() && `Nome: ${c.name.trim()}`,
    where && `Endereço: ${where}`,
    c.cep.trim() && `CEP: ${c.cep.trim()}`,
    c.notes.trim() && `Observações: ${c.notes.trim()}`,
  ].filter(Boolean);
  const blocos = [
    codigo ? `Olá! Quero fazer este pedido (nº ${codigo}).` : 'Olá! Quero fazer este pedido.',
    ['*Itens*', ...lines].join('\n'),
    `*Total:* ${brl(total())} (frete a combinar)`,
    entrega.length ? ['*Entrega*', ...entrega].join('\n') : '',
    pix ? '*Pagamento*\nPix pelo QR code do site. Envio o comprovante aqui.' : '*Pagamento*\nPix.',
  ];
  return blocos.filter(Boolean).join('\n\n');
}

export function track(event: string, data: Record<string, unknown> = {}) {
  const w = window as unknown as { dataLayer?: unknown[]; plausible?: (e: string, o: unknown) => void };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, ...data });
  if (typeof w.plausible === 'function') w.plausible(event, { props: data });
}
