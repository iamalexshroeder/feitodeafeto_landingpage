// Otimiza as fotos do hero (Figma › Landing Page › Hero): desktop "image 13" e celular "Foto".
// Fontes: assets/hero/hero-desktop.png (1799 × 874, edição de Natal, original) e assets/hero/hero-mobile.png (1088 × 1446, Natal). Uso: npm run hero
import sharp from 'sharp';

const DESK = 'assets/hero/hero-desktop.png';
const MOB = 'assets/hero/hero-mobile.png';

// Desktop (edição de Natal): foto original 1799 × 874 (sem degradê) + escurecido à esquerda (0,85 até 700 px, some em 960 px),
// para o texto branco passar de 3:1 (título) e 4,5:1 (texto) mesmo sobre o laço e a pinha.
const SOBREPOSICAO = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1799" height="874"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="1799" y1="0" y2="0"><stop offset="0" stop-color="#3a0000" stop-opacity="0.85"/><stop offset="${700 / 1799}" stop-color="#3a0000" stop-opacity="0.85"/><stop offset="${960 / 1799}" stop-color="#3a0000" stop-opacity="0"/></linearGradient></defs><rect width="1799" height="874" fill="url(#g)"/></svg>`,
);
const desktop = await sharp(DESK)
  .composite([{ input: SOBREPOSICAO }])
  .png()
  .toBuffer();
await sharp(desktop).webp({ quality: 85 }).toFile('public/fotos/hero-banner.webp');
await sharp(desktop).resize(1440, 700, { fit: 'cover' }).webp({ quality: 82 }).toFile('public/fotos/hero-banner-1440.webp');
await sharp(desktop).resize(960, 466, { fit: 'cover' }).webp({ quality: 80 }).toFile('public/fotos/hero-banner-960.webp');

// Celular (Natal): foto retrato 1088 × 1446 + escurecido no topo (0,6 → 0 em 45% da altura) para o texto branco.
const SOBREPOSICAO_M = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1088" height="1446"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1446"><stop offset="0" stop-color="#2a0000" stop-opacity="0.6"/><stop offset="0.3" stop-color="#2a0000" stop-opacity="0.45"/><stop offset="0.45" stop-color="#2a0000" stop-opacity="0"/></linearGradient></defs><rect width="1088" height="1446" fill="url(#g)"/></svg>`,
);
const mobile = await sharp(MOB).composite([{ input: SOBREPOSICAO_M }]).png().toBuffer();
await sharp(mobile).resize(780, 1037).webp({ quality: 80 }).toFile('public/fotos/hero-banner-mobile.webp');
await sharp(mobile).resize(520, 691).webp({ quality: 78 }).toFile('public/fotos/hero-banner-mobile-520.webp');

console.log('Hero gerado em public/fotos/hero-banner*.webp.');
