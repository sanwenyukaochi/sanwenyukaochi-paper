# sanwenyukaochi Blog

This is the personal Hugo blog of sanwenyukaochi. It uses the local `sanwenyukaochi` theme.

## Local development

```shell
npm install
npm run dev
```

Production build:

```shell
npm run build
```

Add posts under `content/blog/<year>/` and source images under `static/raw-images/`. Running `npm run images:optimize` generates full WebP images in `static/images/` and thumbnails in `static/preview-images/`.

Before publishing for the first time, read [STATIC-ASSETS-MANUAL.md](./STATIC-ASSETS-MANUAL.md).
