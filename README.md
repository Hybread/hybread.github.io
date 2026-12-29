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
category: CTF
topic: Reverse
date: 2025-09-22
description: One sentence for search results and link previews.
order: 7
draft: true
---

## Introduction

![What the picture shows](01.png)
```

- `category` picks the tab: `CTF`, `CVE` or `Talks`.
- `topic` sets the glow colour. It's one of the names in `GLOW` in `src/site.ts`, such as `Reverse` or `Research`.
- `event` is the line under the title: the CTF, the affected product, or where the talk was.
- `date` is the published date. The write-ups page shows the newest first.
- `order` sets its place in the player. Lower numbers come first.
- `draft: true` keeps it off the site, but this repo is public, so anyone can still read the file here. Keep anything secret or under embargo out of this repo.

CVEs are listed in `src/site.ts`.
