# Feito de Afeto — site (loja)

Loja de velas aromáticas artesanais (Santos e região): página inicial com a vitrine e uma página por produto em `/produtos/<produto>`. O pedido é montado na sacola e enviado pelo WhatsApp. Site estático em **Astro 7 + Tailwind 4**: todo o conteúdo sai pronto no HTML, com JavaScript pequeno só para os efeitos e para montar o pedido do WhatsApp.

> Projeto conceitual de portfólio: depoimentos e números de vendas são de exemplo. O site sai com `noindex` até `PUBLIC_INDEXABLE=true`.

## Começar

Requisitos: Node 22+ (no Windows, também o Microsoft Visual C++ Redistributable x64).

```bash
npm install
cp .env.example .env   # ajuste SITE_URL
npm run dev            # http://localhost:4321
```

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor local com recarga |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Serve o `dist/` localmente |
| `npm run verify` | Tipos (`astro check`) + build + validação de SEO + contraste — rodar antes de publicar |
| `npm run validate` | Confere title, description, canonical, robots, OG, h1, headings, alt, JSON-LD, robots.txt, sitemap e 404 |
| `npm run contrast` | Contraste WCAG AA de todos os pares de cor usados |
| `npm run format` | Formata o código (Prettier + Astro + ordem das classes Tailwind) |
| `npm run assets` | Regera logos/favicons/OG (`brand`), fotos (`images`) e hero (`hero`) a partir de `assets/` |

## Estrutura

```
src/
  config/site.ts        dados da marca, WhatsApp, Instagram, entrega, pagamento, indexação
  data/content.ts       aromas, modelos (preços, kit), passos, depoimentos, FAQ
  layouts/Base.astro    <head>, SEO, JSON-LD, efeitos ao rolar, métrica de cliques
  components/
    SEO.astro           title, description, canonical, robots, Open Graph, Twitter
    JsonLd.astro        Organization + WebSite + WebPage + Product/Offer + FAQPage
    sections/           uma seção do Figma por arquivo
    ui/Button.astro     botão (primary / secondary / ondark)
  pages/                index, 404, robots.txt
  styles/global.css     tokens do Figma (cores, tipografia, container)
scripts/                otimização de imagens e validações
assets/                 imagens-fonte (o site usa as versões de public/)
```

Estoque e pedidos ficam no banco da loja (Cloudflare D1) e são mexidos pelo **painel** em `/painel` (senha); veja "Estoque, pedidos e painel" abaixo. Conteúdo e preços mudam em `src/data/content.ts`; contatos em `src/config/site.ts`. Design: `DESIGN.md`. Requisitos técnicos: `docs/requisitos-tecnicos.md`.

## Conversão e métrica

- **Sacola:** `src/scripts/cart.ts` (itens, total, mensagem, dados salvos no localStorage) + `src/components/cart/CartDrawer.astro` (painel em 3 passos). O pedido sai como mensagem pronta no WhatsApp.
- **Pix:** com a chave preenchida em `site.pix` (`src/config/site.ts`), o último passo da sacola mostra o QR code e o "copia e cola" com o valor das velas (frete a combinar). Gerado no navegador por `src/scripts/pix.ts` (BR Code estático do Banco Central + `qrcode-generator`); sem servidor e sem taxa: o pagamento é conferido no app do banco. Chave vazia = bloco escondido.

- Todo CTA leva ao WhatsApp com mensagem pronta. Nos modelos, a escolha de aroma (e de tamanho no kit) entra na mensagem.
- No celular, uma barra fixa "A partir de R$ 20,00 · Ver modelos" aparece depois do hero e some perto dos pedidos, do CTA final e do rodapé.
- Cada clique em link do WhatsApp dispara `whatsapp_click` no `window.dataLayer` (`location`, `item`, `label`) e no Plausible, se instalado. Para medir: instalar o GTM/GA4 ou o Plausible e usar esse evento como conversão.

## Estoque, pedidos e painel

- **Banco:** D1 `feitodeafeto-loja` (estoque por vela e pedidos). Criado pelo próprio deploy na conta do projeto (o `wrangler.jsonc` não fixa o ID); as tabelas e o estoque inicial o Worker cria no primeiro acesso (`prepararBanco`, igual a `migrations/0001`).
- **API:** `worker/index.ts`, só em `/api/*`: `GET /api/estoque` (público), `POST /api/pedido` (a sacola reserva as velas ao enviar pelo WhatsApp; tudo ou nada, e reenviar o mesmo nº não baixa de novo) e `/api/painel/*` (com senha).
- **Painel:** `/painel` (noindex, fora do sitemap). Ajusta o estoque (salva na hora) e lista os pedidos: marcar pago → entregue, ou cancelar (devolve as velas). Pedido que chegou sem estoque aparece como "Sem estoque · combinar".
- **Senha:** secret `PAINEL_SENHA` (12+ caracteres) em Workers & Pages › `feitodeafeto-landingpage` › Settings › Variables and Secrets. Local: `.dev.vars` (fora do git).
- **Teste local da API:** `npm run build` e `npx wrangler dev` (o banco local se monta sozinho; não rodar `npm run build` com o `wrangler dev` aberto — reinicie depois). O `npm run dev` não tem API: usa os números de `src/data/estoque.ts`.
- O estoque não baixa em pedido feito direto pelo WhatsApp (sem a sacola): ajustar no painel.

## Publicar (Cloudflare Workers)

O site é estático (`dist/`) e sai do GitHub: cada push na `main` publica a produção; outras branches viram prévias com `noindex`.

- **Build:** `npm run build`, pasta `dist`, Node 22 (`.node-version`).
- **Headers** (segurança, CSP com hash dos scripts e cache): gerados no build em `dist/_headers` por `scripts/build-csp.mjs`.
- **Redirects** (`/loja` → `/`, `/loja/*` → `/produtos/*`): `public/_redirects`.
- **Projeto:** `feitodeafeto-landingpage` (Workers & Pages): arquivos estáticos + o Worker da API (`worker/index.ts`) e o banco D1. `wrangler.jsonc` liga tudo para o `npx wrangler deploy` do Cloudflare.
- **Indexação:** no Cloudflare, o build da `main` liga `PUBLIC_INDEXABLE=true` sozinho (`astro.config.mjs`, via `WORKERS_CI_BRANCH`). Não precisa de variável no painel. `SITE_URL` já cai em `https://feitodeafeto.com.br`.

Configurar pela primeira vez (painel do Cloudflare):

1. Workers & Pages → Create → importar o repositório `feitodeafeto_landingpage` (branch `main`). Build command `npm run build`; deploy command `npx wrangler deploy`.
2. Adicionar o domínio `feitodeafeto.com.br` ao Cloudflare (Add a domain, plano Free) e trocar os nameservers no Registro.br pelos que o Cloudflare indicar.
3. No projeto → Settings → Domains & Routes: `feitodeafeto.com.br` e `www.feitodeafeto.com.br` (redirecionar o `www` para o domínio sem `www`).
4. Depois de publicar: testar o JSON-LD no Rich Results Test e conferir o sitemap no Search Console.
