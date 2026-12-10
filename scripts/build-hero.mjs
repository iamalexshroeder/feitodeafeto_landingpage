// Otimiza as fotos do hero (Figma › Landing Page › Hero): desktop "image 13" e celular "Foto".
// Fontes: assets/hero/hero-desktop.png (1672 × 941) e assets/hero/hero-mobile.png (941 × 1671), vela
// Pimenta Rosa sendo acesa. Uso: npm run hero
import sharp from 'sharp';

const DESK = 'assets/hero/hero-desktop.png';
const MOB = 'assets/hero/hero-mobile.png';

await sharp(DESK).resize(1440, 810).webp({ quality: 80 }).toFile('public/fotos/hero-banner.webp');
await sharp(DESK).resize(960, 540).webp({ quality: 78 }).toFile('public/fotos/hero-banner-960.webp');

await sharp(MOB).resize(780, 1385).webp({ quality: 78 }).toFile('public/fotos/hero-banner-mobile.webp');
await sharp(MOB).resize(520, 923).webp({ quality: 76 }).toFile('public/fotos/hero-banner-mobile-520.webp');

console.log('Hero gerado em public/fotos/hero-banner*.webp.');
