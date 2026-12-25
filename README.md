# Portfolio

A personal design portfolio built to stay quick to browse at 30+ projects.

- **Work index** (`/work/`): every project in one dense grid, discipline filter chips with counts, a "case studies only" switch (shown once some projects are quick views), and a count that updates as you filter. Filters live in the URL (`/work/?d=art-direction`), so a filtered view can be linked.
- **Two depths of project**: full case-study pages (`/work/<slug>/`) and quick-view projects that open in a lightbox from the grid, with previous/next inside the current filter.
- **Never lose your place**: the "All work" links return to the last filter and scroll position.
- **Find any project**: press ⌘K / Ctrl K (or `/`) and type a name, client, discipline or year.
- **UX laws** (`/ux-laws/`): 100 laws of design psychology in ten groups, filterable and searchable, each with a do and a don't drawn as live UI. Content is in `src/data/uxLaws.ts`; each law's example is `src/components/ux/examples/<slug>.astro`.
- **CV** (`/cv/`): one page built from `src/data/site.ts`, with a button to print it or save it as a PDF. It shows no phone number or location; the email is added only when the button is pressed.
- **In short**: under a case study's main picture, four lines on your part, the challenge, the decision and what changed (`brief` in `src/data/projects.ts`).
- **Link previews**: pictures in `public/og/`, 1200 × 630, one for home and one per case study, named by slug. A new case study needs its own.
- **Case studies** show "3 of 8", previous/next (← → keys work too) and three related projects.

## Make it yours

All the projects are real; the About text and career come from the CV.

1. `src/data/site.ts`: your name, headline, intro, the About paragraphs, where you've worked (with results and links to case studies), education and talks, email and socials.
2. `src/data/projects.ts`: your projects. For each, set `caseStudy` (full page or lightbox) and `featured` (homepage, keep it to 4–6). Put cover images in `public/covers/` and set `cover: '/covers/name.jpg'` plus `coverAlt`. While `cover` is empty, a generated placeholder poster is drawn.
3. `src/pages/work/[slug].astro`: the case-study text is a template; a per-project write-up is the next step once real content exists.
4. `src/pages/index.astro`: the homepage layout.

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

## Publish on GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds and deploys on every push to `main`. In the repository settings, open **Pages** and set **Source** to **GitHub Actions**. The site is at `https://<user>.github.io/portfolio/`. Every page carries `noindex`, so search engines are asked not to list it. With a custom domain, remove the `BASE_PATH` line from the workflow and set `SITE_URL` to the domain.
