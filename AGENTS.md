# AGENTS.md

Read README.md and docs/architecture.md first. This is sanwenyukaochi's Astro 7 static blog. Preserve original posts, assets, public slugs, LICENSE and NOTICE. Never copy generated Hugo content into the site or add Hugo to the production build.

## Work safely

- Inspect the working tree. Preserve unrelated edits and running services. Reproduce the issue, fix its cause and add the smallest useful regression test. Follow docs/coding-standards.md.
- Keep English identifiers and Chinese user documentation. Update the owning document when behavior changes. Keep shared instructions here.
- Do not commit, push, deploy, change remote settings or call build hooks without explicit authorization. Never commit real integration IDs or secrets.
- Use Node 24 and npm 11 with package-lock.json. Install with npm ci in a fresh workspace. Keep .reference/ private. Avoid reading, copying or committing personal drafts in tests.

## Boundaries

- src/config.ts owns identity and navigation. src/lib/schema.ts validates blog, pages and trainings. Keep file IDs, public slugs and canonical URLs independent.
- Only src/content/blog/release/ can publish blog posts. Use a single UTC cutoff. Exclude drafts and future entries from public pages, recommendations, feeds, taxonomies, sitemaps and text outputs.
- Keep local drafts in src/content/blog/draft/ and raw-images/blog/draft/. Keep originals under raw-images/. public/images/ and public/preview-images/ are generated. Dedicated release assets follow their post.
- Keep domain rules in src/lib, I/O in scripts and Astro adapters, and presentation in components, layouts, pages and styles. Netlify publishes only dist/.

## Verification

Run npm run verify. For UI changes also run npm run test:e2e, npm run test:fixtures and npm run test:visual after building. Use npm run test:parity for theme changes per docs/visual-acceptance.md. Review differences before updating any baselines. Report results, unresolved risks and skipped checks.
