# Tavern21 web app

The player-facing table: Vite + React + TypeScript, plain CSS (no framework),
Art Deco "Private Salon" look. The chain is the backend: reads go through
JSON-RPC (`vm/qeval`, no wallet, no gas), writes are signed with Adena.

```bash
npm install
```

```bash
npm run dev        # http://127.0.0.1:5174
```

```bash
npm test           # fairness (shared vectors) and roulette rules
```

```bash
npm run build      # static site in dist/
```

- `?replay` replays the latest spin on load (demos, video).
- `VITE_NETWORK=local` points the app at gnodev; `VITE_REALM` overrides the realm path.

| Path | What |
|---|---|
| `src/lib/fairness.ts` | WebCrypto port of the `fairness` package, checked against `testdata/fairness_vectors.json` |
| `src/lib/roulette.ts` | American roulette rules and payouts (mirror of `wagers.gno`) |
| `src/lib/rpc.ts`, `src/lib/adena.ts` | Chain reads and Adena signing |
| `src/hooks/` | Table and wallet polling |
| `src/components/` | Header, seal, wheel, round panel, board, rack |

## Publishing

`npm run build` produces a static site in `dist/` that any static host can serve.

- `VITE_SITE_URL` in `.env.production` is the public URL: canonical link, Open Graph/Twitter
  image URLs, `robots.txt` and `sitemap.xml` are built from it.
- `public/404.html` is the branded "off the wheel" page; configure the host to serve it for unknown paths.
- Recommended caching: `assets/` (hashed names) for a year, HTML never.
- `scripts/og.sh` re-renders `public/og.png` (1200×630) and the icons from `og/*.html` with headless Chromium.
