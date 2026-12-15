// Otimiza as fotos do hero (Figma › Landing Page › Hero): desktop "image 13" e celular "Foto".
// Fontes: assets/hero/hero-desktop.png (1440 × 701, edição de Natal, renderizada do Figma 338:322 com o degradê) e assets/hero/hero-mobile.png (941 × 1671), vela
// Pimenta Rosa sendo acesa. Uso: npm run hero
import sharp from 'sharp';

const DESK = 'assets/hero/hero-desktop.png';
const MOB = 'assets/hero/hero-mobile.png';

// Desktop (edição de Natal): foto do Figma + um escurecido suave à esquerda (0,75 até 560 px, some em 760 px),
// para o texto branco passar de 3:1 (título) e 4,5:1 (texto) mesmo sobre o laço e a pinha.
const SOBREPOSICAO = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="701"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="1440" y1="0" y2="0"><stop offset="${560 / 1440}" stop-color="#3a0000" stop-opacity="0.75"/><stop offset="${760 / 1440}" stop-color="#3a0000" stop-opacity="0"/></linearGradient></defs><rect width="1440" height="701" fill="url(#g)"/></svg>`,
);
const desktop = await sharp(DESK)
  .resize(1440, 701, { fit: 'cover' })
  .composite([{ input: SOBREPOSICAO }])
  .png()
  .toBuffer();
await sharp(desktop).webp({ quality: 82 }).toFile('public/fotos/hero-banner.webp');
await sharp(desktop).resize(960, 467, { fit: 'cover' }).webp({ quality: 80 }).toFile('public/fotos/hero-banner-960.webp');

await sharp(MOB).resize(780, 1385).webp({ quality: 78 }).toFile('public/fotos/hero-banner-mobile.webp');
await sharp(MOB).resize(520, 923).webp({ quality: 76 }).toFile('public/fotos/hero-banner-mobile-520.webp');

console.log('Hero gerado em public/fotos/hero-banner*.webp.');
