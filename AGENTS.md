# AGENTS.md

## Project

Personal Astro 7 static blog for `sanwenyukaochi`, deployed to Netlify.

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

## Structure

```text
src/config.ts                 site identity, navigation, socials
src/content.config.ts         typed blog collection schema
src/content/blog/release/     published blog posts
src/content/blog/draft/       local-only draft posts
src/components/               reusable Astro components
src/layouts/                  page and post shells
src/pages/                    file-based routes
src/styles/global.css         global visual theme
public/raw-images/            source images
public/images/                generated full-size WebP images
public/preview-images/        generated 600 x 340 thumbnails
```

## Content rules

- Posts use the `blog` content collection.
- Required frontmatter: `title`, `description`, `date`.
- Optional frontmatter: `slug`, `author`, `updated`, `draft`, `image`, `toc`, `tags`, `categories`.
- Drafts remain excluded from all public routes and feeds.
- Use root-relative image paths such as `/images/example.webp`.

## Deployment

Netlify runs `npm run build` and publishes `dist/`. Astro output must remain static unless deployment configuration is deliberately changed.
