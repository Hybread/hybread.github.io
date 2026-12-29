# hybread.github.io

My site, built with [Astro](https://astro.build). Every push to `main` publishes it.

## Run it

```bash
npm install
npm run dev
```

## Add a write-up

Make a folder in `src/content/write-ups/`. The folder name becomes the address. Put `index.md` and its pictures inside:

```markdown
---
title: BOH Ransom
event: IBOH 2025
category: Reverse
description: One sentence for search results and link previews.
order: 7
draft: true
---

## Introduction

![What the picture shows](01.png)
```

- `category` is one of the names in `GLOW` in `src/site.ts`.
- `order` sets its place in the player. Lower numbers come first.
- `draft: true` keeps it off the site, but this repo is public, so anyone can still read the file here. Keep anything secret or under embargo out of this repo.

CVEs are listed in `src/site.ts`.
