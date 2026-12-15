// Confere o contraste WCAG de todos os pares texto/fundo usados na landing.
// Uso: npm run contrast  — falha se algum par ficar abaixo do mínimo.
// Cores: tokens de src/styles/global.css (manter em sincronia).
const c = {
  bordo: '#6b1e2e',
  'bordo-dark': '#4a121f',
  rosa: '#f6dde1',
  'rosa-soft': '#fbeef0',
  creme: '#fcf8f5',
  ink: '#2a1418',
  muted: '#7a6266',
  line: '#ead6d9',
  white: '#ffffff',
  natal: '#00250b',
  ambar: '#ffbf57',
  'tint-cereja': '#ebd6cf',
  erro: '#d50000',
  'wood-dark': '#8e6a4c',
  whatsapp: '#37ce65',
  // Hero (foto clara do Figma): pior ponto (5% mais escuro) da parede atrás de cada texto, medido no render
  // sem o texto (desktop: hero-banner.webp; celular: hero-natal-mobile.webp).
  // Desktop: edição de Natal (foto escura, texto claro); pontos mais claros atrás de cada texto em hero-banner.webp.
  'hero-n-label': '#490d0d',
  'hero-n-titulo': '#b3856b',
  'hero-n-texto': '#90613d',
  'hero-n-btn2': '#5a1717',
  // Celular (Natal): foto escura + degradê no topo; limites conservadores (medido em hero-natal-mobile.webp: título 6,4:1 e texto 13:1 no pior ponto, 360 a 430 px).
  'hero-m-titulo': '#9c3535',
  'hero-m-texto': '#7a1a1a',
};

function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(top, bottom, alpha) {
  const a = hex(top);
  const b = hex(bottom);
  return (
    '#' +
    a
      .map((v, i) =>
        Math.round(v * alpha + b[i] * (1 - alpha))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function lum(h) {
  const [r, g, b] = hex(h).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [texto, fundo, mínimo, onde]
const pairs = [
  ['ink', 'creme', 4.5, 'texto corrido'],
  ['ink', 'white', 4.5, 'notas, FAQ, cards'],
  ['ink', 'rosa', 4.5, 'CTA final'],
  ['creme', 'hero-n-label', 4.5, 'label do hero (desktop, Natal)'],
  ['white', 'hero-n-titulo', 3, 'título do hero (desktop, Natal, texto grande)'],
  ['creme', 'hero-n-texto', 4.5, 'texto do hero (desktop, Natal)'],
  ['ambar', 'hero-n-btn2', 4.5, 'botão "Ver a coleção" do hero (desktop, Natal): âmbar sobre a foto'],
  ['ambar', 'natal', 4.5, 'faixa de aviso: âmbar sobre verde'],
  ['natal', 'ambar', 4.5, 'botão "Ver a coleção" no hover: verde sobre âmbar'],
  ['bordo-dark', 'white', 4.5, 'botão "Fale com a gente" do hero (desktop, Natal)'],
  ['bordo-dark', 'rosa', 4.5, 'texto da faixa de ajuda (celular)'],
  ['bordo-dark', 'white', 4.5, 'título da faixa de ajuda (desktop)'],
  ['ink', 'rosa-soft', 4.5, 'texto do CTA final (celular)'],
  ['rosa', 'bordo-dark', 4.5, 'título e label de Como fazemos (desktop)'],
  ['bordo-dark', 'creme', 4.5, 'faixa de ajuda e textos escuros sobre o creme'],
  ['muted', 'creme', 4.5, 'textos de apoio'],
  ['muted', 'white', 4.5, 'notas (rótulos), FAQ'],
  ['muted', 'rosa-soft', 4.5, 'Como fazemos'],
  ['bordo', 'creme', 4.5, 'labels, links'],
  ['bordo', 'white', 4.5, 'botão sobre escuro'],
  ['bordo', 'rosa-soft', 4.5, 'chips'],
  ['bordo', 'rosa', 4.5, 'título do CTA final, legenda da fundadora'],
  ['white', 'bordo', 4.5, 'botão primário, faixa'],
  ['white', 'bordo-dark', 4.5, 'hover do botão'],
  ['rosa', 'bordo', 4.5, 'textos sobre bordô'],
  ['rosa', 'bordo-dark', 4.5, 'rodapé'],
  ['white', 'hero-m-titulo', 3, 'título do hero (celular, Natal, texto grande)'],
  ['creme', 'hero-m-texto', 4.5, 'texto do hero (celular, Natal)'],
  ['white', 'natal', 4.5, 'botão do hero (celular, Natal): branco sobre verde'],
  ['erro', 'white', 4.5, 'mensagens de erro nos campos da sacola'],
  ['erro', 'creme', 4.5, 'mensagens de erro sobre o creme'],
  ['white', 'ink', 4.5, 'badge "Esgotada" sobre a foto'],
  ['ink', 'line', 4.5, 'painel: etiqueta "Cancelado"'],
  ['white', 'muted', 4.5, 'Quem faz no celular (painel cinza): textos brancos'],
  ['bordo', 'tint-cereja', 4.5, 'texto da faixa de ajuda (desktop)'],
  ['bordo-dark', 'tint-cereja', 4.5, 'título da faixa de ajuda (desktop)'],
];
// Exceções aprovadas pela dona do projeto (aparecem como aviso, não reprovam).
const exceptions = [
  ['white', 'whatsapp', 4.5, 'botões do WhatsApp (verde do Figma, escolha de marca)'],
  ['creme', 'whatsapp', 4.5, 'botão "Tirar dúvida no WhatsApp" no celular (texto creme do Figma sobre o verde)'],
];
c['rosa/80 sobre bordo'] = mix(c.rosa, c.bordo, 0.8);
c['rosa/70 sobre bordo-dark'] = mix(c.rosa, c['bordo-dark'], 0.7);
pairs.push(['rosa/80 sobre bordo', 'bordo', 4.5, 'labels do verso do card de aroma']);
// Verso do card de aroma: cor própria por aroma (Figma › Card Aroma, estado Aberto).
const versos = {
  'verso-pimenta': '#390c11',
  'verso-baunilha': '#fcbd62',
  'verso-morango': '#861311',
  'verso-fadas': '#4c2a4f',
  'verso-cereja': '#530513',
};
Object.assign(c, versos);
for (const id of Object.keys(versos)) {
  if (id === 'verso-baunilha') {
    pairs.push(['ink', id, 4.5, 'verso do card de aroma: texto, rótulos e título (Baunilha, fundo claro)']);
  } else if (id === 'verso-pimenta') {
    pairs.push(['creme', id, 4.5, 'verso do card de aroma: todo o texto em creme (Pimenta Rosa)']);
  } else {
    pairs.push(['white', id, 4.5, `verso do card de aroma: título e notas (${id.slice(6)})`]);
    pairs.push(['rosa', id, 4.5, `verso do card de aroma: rótulos (${id.slice(6)})`]);
  }
}
pairs.push(['rosa/70 sobre bordo-dark', 'bordo-dark', 4.5, 'rodapé (opacidade 70%)']);

let fail = 0;
for (const [fg, bg, min, where] of pairs) {
  const r = ratio(c[fg], c[bg]);
  const ok = r >= min;
  if (!ok) fail++;
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${r.toFixed(2).padStart(5)}:1  ${fg} / ${bg}  — ${where}`);
}
for (const [fg, bg, min, where] of exceptions) {
  console.log(
    `  aviso ${ratio(c[fg], c[bg]).toFixed(2).padStart(5)}:1  ${fg} / ${bg}  — ${where} (exceção aprovada, mínimo ${min})`,
  );
}
console.log(
  fail
    ? `\n${fail} par(es) abaixo de AA.`
    : `\nTodos os pares passam em WCAG AA (fora ${exceptions.length} exceção aprovada, acima).`,
);
process.exit(fail ? 1 : 0);
