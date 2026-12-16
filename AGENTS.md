# AGENTS.md

## Project

Personal Astro 7 static blog for sanwenyukaochi. Read README.md and docs/architecture.md first. Preserve original posts, assets, public slugs, LICENSE and NOTICE. Do not reintroduce generated Hugo content or a Hugo build dependency.

## Commands

Use Node 24 and npm 11. Install with npm ci. Run npm run dev, npm run post:new -- "Title", npm run images:optimize, npm run format, npm run check, npm test, npm run build, npm run preview and npm run clean. After building, use npm run test:e2e and npm run test:visual for interface changes. See docs/visual-acceptance.md for the separate npm run test:parity comparison. Do not blindly replace screenshot baselines.

## Structure

- src/config.ts defines site identity, navigation and social links.
- src/content.config.ts defines blog, pages and trainings. Keep file IDs independent of public slugs.
- src/lib holds publication, URL, listing and output rules. Keep responsibilities separate per docs/coding-standards.md.
- src/components/{common,blog,content}, src/layouts, src/pages and src/styles/global.css handle presentation and static routes.
- raw-images/ stores original assets. public/images/ and public/preview-images/ are generated. Never store originals under public/.
- scripts/ and tests/ cover writing, build checks and regression tests. .reference/ is a private ignored comparison cache.

## Content

Posts use title, description and date. Optional slug, author, updated, draft, image, toc, tags, categories and lang. Use UTC and root-relative paths such as /images/example.webp.
Only src/content/blog/release/ can publish. src/content/blog/draft/ and raw-images/blog/draft/ are local-only. Exclude drafts and future entries from public URLs, feeds, taxonomies, recommendations, sitemaps and machine-readable outputs.

## Deployment

Netlify runs npm run build and publishes dist/. Keep output static unless explicitly changing deployment. See docs/deployment.md. Never commit real integration IDs or build hooks.
