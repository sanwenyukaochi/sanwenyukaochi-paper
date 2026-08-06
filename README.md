# sanwenyukaochi Blog

The personal blog of sanwenyukaochi, built with Astro and deployed as a static site.

## Requirements

- Node.js 24
- npm 11 or newer

Hugo is not required.

## Commands

```shell
npm install
npm run dev
npm run check
npm run build
npm run preview
npm run clean
npm run images:optimize
```

The production build is written to `dist/`.

## Create a post

Add Markdown files under `src/content/blog/`. Nested folders become nested post slugs.

```yaml
---
title: "Post title"
description: "A short summary for cards and SEO."
author: sanwenyukaochi
date: 2026-08-06
updated: 2026-08-07        # optional
draft: false
image: "/images/post.webp" # optional
toc: true
tags: [Astro, Web]
categories: [Tutorials]
---
```

Drafts are available in local development for preview and excluded from production builds, feeds, lists, and taxonomies. Public routes include `/blog/<slug>/`, `/tags/<tag>/`, and `/categories/<category>/`.

## Images

Put JPG, JPEG, or PNG source files in `public/raw-images/`, then run `npm run images:optimize`. Full WebP images are written to `public/images/` and 600 x 340 thumbnails to `public/preview-images/`.

See [STATIC-ASSETS-MANUAL.md](./STATIC-ASSETS-MANUAL.md) before the first deployment.

## Deployment

`netlify.toml` runs `npm run build` and publishes `dist/`. Astro uses `SITE_URL`, then Netlify's `URL`, for canonical URLs, RSS, sitemap, and robots output. When neither variable exists it falls back to `https://sanwenyukaochi.github.io/`.
