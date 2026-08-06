# Static Asset Replacement Manual

## Assets that still need personal artwork

| File                                  | Purpose              | Recommended replacement    |
|---------------------------------------|----------------------|----------------------------|
| `public/favicon.svg`                  | Primary browser icon | Small square SVG           |
| `public/favicon.ico`                  | Legacy browser icon  | Multi-size 16/32/48 px ICO |
| `public/favicon-96x96.png`            | PNG favicon          | 96 x 96 PNG                |
| `public/apple-touch-icon.png`         | iOS home-screen icon | 180 x 180 PNG              |
| `public/web-app-manifest-192x192.png` | Small PWA icon       | 192 x 192 maskable PNG     |
| `public/web-app-manifest-512x512.png` | Large PWA icon       | 512 x 512 maskable PNG     |

`public/site.webmanifest` already uses the name `sanwenyukaochi`.

## Confirm before publishing

1. Replace the six icon files above with personal artwork.
2. Set the `SITE_URL` environment variable to the final public origin. Netlify's `URL` is used automatically when `SITE_URL` is absent.
3. For a custom domain, create `public/CNAME` containing only the domain if the hosting platform requires it.
4. Confirm the GitHub link in `src/config.ts` and add only social profiles owned by sanwenyukaochi.
5. Add personal analytics, comments, or advertising only when required. No previous-owner identifiers remain.
6. Keep the historical Apache 2.0 attribution in `LICENSE`; add a separate notice for substantial new original work
   rather than replacing history.

## Article image workflow

1. Put JPG, JPEG, or PNG originals in `public/raw-images/`.
2. Run `npm run images:optimize`.
3. Use `/images/<name>.webp` for full images and `/preview-images/<name>.webp` for cards.
