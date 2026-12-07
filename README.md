# SnowInfo

A static, frontend-only website for Japan's ski resorts: season dates, snow status, trail maps and a short intro. Built with Vite, TypeScript and Preact.

- Design: [doc/design-doc.en.md](doc/design-doc.en.md) · [繁體中文](doc/design-doc.zh-tw.md)
- Plan: [doc/plan.en.md](doc/plan.en.md) · [繁體中文](doc/plan.zh-tw.md)
- Resort data: [data/resort-list.csv](data/resort-list.csv) ([how to maintain it](data/README.md))

## Develop

```sh
npm install
npm run dev            # builds public/data/resorts.json from the CSV, then starts Vite
npm test               # unit tests (Vitest)
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm run validate-data  # checks data/resort-list.csv
npm run build          # production build in dist/
```

`public/data/resorts.json` is generated from `data/resort-list.csv` before every `dev` and `build`; do not edit it by hand.

CI runs data validation, typecheck, lint, tests and build on every pull request. Pushes to `main` deploy to GitHub Pages.
