// Pix "copia e cola" (BR Code estático, padrão EMV do Banco Central) e o QR code dele em SVG.
// Sem empresa de pagamento: o valor cai direto na chave da loja e a confirmação é feita no app do banco.
import qrcode from 'qrcode-generator';

const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`;

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no campo 63 do BR Code. */
function crc16(payload: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Sem acentos e só caracteres aceitos pelos bancos, cortado no tamanho máximo do campo. */
const plain = (s: string, max: number) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .trim()
    .slice(0, max)
    .toUpperCase();

export interface PixInput {
  /** Chave Pix: CPF/CNPJ (só números), e-mail, celular (+55DDDnúmero) ou chave aleatória. */
  key: string;
  /** Nome de quem recebe (até 25 caracteres). */
  name: string;
  /** Cidade de quem recebe (até 15 caracteres). */
  city: string;
  /** Valor em reais. */
  amount: number;
}

export function pixPayload({ key, name, city, amount }: PixInput): string {
  const body =
    field('00', '01') +
    field('26', field('00', 'br.gov.bcb.pix') + field('01', key.trim())) +
    field('52', '0000') +
    field('53', '986') +
    (amount > 0 ? field('54', amount.toFixed(2)) : '') +
    field('58', 'BR') +
    field('59', plain(name, 25)) +
    field('60', plain(city, 15)) +
    field('62', field('05', '***')) +
    '6304';
  return body + crc16(body);
}

/** QR code do texto em SVG (módulos escuros em um único path, com a margem de 4 módulos do padrão). */
export function qrSvg(text: string, label: string): string {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const m = 4;
  let d = '';
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  const size = n + m * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#2a1418"/></svg>`;
}
