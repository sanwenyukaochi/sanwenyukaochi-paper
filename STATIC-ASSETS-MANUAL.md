# Static Asset Replacement Manual

## Current state

The original author's posts, pages, training content, archived posts, article images, and audio have been removed. The
old `CNAME` and `ads.txt` files were also removed so the site cannot accidentally use the former domain or advertising
account.

The files below remain because they are part of the browser icon and PWA shell. They may still contain the previous
site's visual identity and should be replaced before publishing.

| File                                  | Purpose              | Recommended replacement                        |
|---------------------------------------|----------------------|------------------------------------------------|
| `static/favicon.svg`                  | Primary browser icon | Square SVG with a small file size              |
| `static/favicon.ico`                  | Legacy browser icon  | Multi-size ICO with 16, 32, and 48 px variants |
| `static/favicon-96x96.png`            | PNG favicon          | 96 x 96 PNG                                    |
| `static/apple-touch-icon.png`         | iOS home-screen icon | 180 x 180 PNG                                  |
| `static/web-app-manifest-192x192.png` | Small PWA icon       | 192 x 192 maskable PNG                         |
| `static/web-app-manifest-512x512.png` | Large PWA icon       | 512 x 512 maskable PNG                         |

The site name in `static/site.webmanifest` is already `sanwenyukaochi`, so the filenames do not need to change when the
artwork is replaced.

## Confirm before publishing

1. `baseURL` in `hugo.toml` currently assumes `https://sanwenyukaochi.github.io/`. Change it if a custom domain will be
   used.
2. For a custom domain, create `static/CNAME` containing only that domain, for example `blog.example.com`.
3. Add personal Google Analytics, Disqus, or advertising settings only if needed. The previous owner's identifiers were
   removed.
4. `hugo.toml` currently contains only `https://github.com/sanwenyukaochi` as a social link. Confirm it and add any
   other profiles.
5. The root `LICENSE` retains the original project's Apache 2.0 copyright notice. Do not replace historical attribution.
   A separate copyright notice for substantial new work may be added while following the license.

## New post and image workflow

1. Create a post at `content/blog/<year>/<slug>.md`.
2. Put JPG, JPEG, or PNG source images in `static/raw-images/`.
3. Run `npm run images:optimize`.
4. Reference `/images/<name>.webp` in the post and `/preview-images/<name>.webp` for a thumbnail.

The cleared content and image directories do not currently exist. Create them when adding the first new post or image.
