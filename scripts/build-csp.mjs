// Gera dist/_headers depois do build: headers de segurança, cache e a Content-Security-Policy.
// O formato _headers vale no Cloudflare Pages (hospedagem atual) e também no Netlify.
// O Astro embute alguns <script> pequenos direto no HTML; para não liberar 'unsafe-inline',
// cada um entra na política pelo hash SHA-256. Roda a cada build, então os hashes nunca ficam velhos.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath: funciona no Windows (pathname daria "C:\C:\…") e no Linux do servidor de build.
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
// Inclui as subpastas (ex.: dist/loja/<produto>.html), senão os scripts dessas páginas ficam fora da CSP.
const html = readdirSync(dist, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.html'));

const hashes = new Set();
for (const file of html) {
  const page = readFileSync(join(dist, file), 'utf8');
  for (const [, attrs, body] of page.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\ssrc=/.test(attrs) || /application\/ld\+json/.test(attrs) || !body.trim()) continue;
    hashes.add(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  }
}

// Serviços externos que a página chama do navegador: busca de CEP na sacola.
const connect = ['https://viacep.com.br', 'https://brasilapi.com.br'];

const csp = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].join(' ')}`.trim(),
  // style-src precisa de 'unsafe-inline': o CSS é embutido no HTML (build.inlineStylesheets) e há atributos style.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${connect.join(' ')}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

// Segurança para todas as páginas + cache: arquivos com hash do build (1 ano) e imagens/marca (30 dias;
// os nomes não têm hash, então ao trocar uma foto o cache expira sozinho).
const headers = `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Cross-Origin-Opener-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/img/*
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/brand/*
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400
`;
writeFileSync(join(dist, '_headers'), headers);
console.log(`CSP: ${hashes.size} script(s) inline com hash em ${html.length} página(s) → dist/_headers`);
