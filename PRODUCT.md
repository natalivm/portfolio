# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Astro (static output, no client framework). Chosen because the site is data-driven (one project list feeds the homepage, the work index, filters and case studies), ships as plain HTML/CSS with small vanilla scripts, and deploys to any static host (it is on GitHub Pages).

## Users

- Primary: people deciding whether to hire or commission the owner — recruiters, hiring managers, studio leads and prospective clients. They review many portfolios in a session, often for under a minute, and need to judge range, recency and fit for one discipline quickly.
- Inferred (not yet confirmed): a share of visits arrive on phones from a link in an application, message or social profile.

## Product Purpose

A personal design portfolio for one designer whose body of work will grow to many projects (the owner expects 20–40). Success: a visitor can see the whole range of work at a glance, narrow it to the discipline they care about, open any project in one step, and get back to where they were without losing their place.

## Positioning

The owner is Natalia Petrovska: her choice of spelling, over "Natali" on an earlier CV. She is looking for a new role, and the site now matches her CV (December 2026): a product designer for games with 11+ years, who designs reward mechanics, progression and LiveOps around retention and monetisation goals, prototypes in code, and builds AI production pipelines for artists and UI designers. Art direction and AI production stay as strengths, shown through her Bluetile event work. Her career, results, education and talk on the homepage are taken from the CV, in plain first-person sentences; nothing is added beyond it. Her earlier statement (art direction, full-scale art production and an AI gen pipeline on demand, with a four-item "I can help you with" list) is in the git history. The site shows no location, at her request. Her LinkedIn and email are real.

## Operating Context

- Visitors move between the index and individual projects repeatedly; returning to the same filter and scroll position matters.
- Projects come in two depths (owner's decision): 6–8 get full case-study pages; the rest open as a quick lightbox from the index.

## Capabilities and Constraints

- Work index with discipline filters and counts (owner's decision: filterable grid).
- Case studies show position in the set, previous/next, and related projects.
- All content lives in one data file so projects can be added without touching layout.
- Disciplines follow her CV's skills: Product design, Game UI, Art direction, AI production, Research, Prototyping.
- The site has its own CV page (`/cv/`), printable, built from the same data as the homepage, without her phone number or location. Undecided: whether to also offer her original CV file, which carries her phone number, so not without her say.

## Brand Commitments

- Owner's words: likes the style of designbymariam.com and chose "same calm base, own twist" — keep its calm grey/white base, generous spacing and restraint, but with the owner's own type and one signature detail so it does not read as a template. The reference site sets the craft bar and calm register; it is not to be copied.
- Owner's words: "I want the one from this website to match exactly" — typography must match designbymariam.com: the Apple system stack (SF Pro on Apple devices) with Inter as the fallback elsewhere, weights 400/500/600. SF Pro cannot be self-hosted under its licence, so Inter is the bundled fallback.

## Evidence on Hand

Six real projects: Sort Journey, River Race and Balloon Sprint (Bluetile events), BestPlay, Next Games and Beat Saber. Two are described here in detail. Sort Journey (2026): the Collections feature of Sort Journey, a travel puzzle game by Bluetile Games. Its case study shows the owner's key art and art board (screens, set covers, popups, UI assets); the structure and numbers on the page are read from her screens, and the art direction notes describe what the art shows, for her to confirm. It links to the game's Google Play listing. The case also describes her AI pipeline for the card art, in her words: a custom game style built in Layer AI; Claude, connected to Layer AI, writes the season's themes and a prompt for each card; Layer AI batch-renders them; the renders are saved to a folder and uploaded to the game. Around 20 sets of nine cards a season (about 180 cards); built around eight months before November 2026. Next Games (puzzle cards on the Home screen of a puzzle games app, 2023). Its case study uses only what the owner's design file contains: the feature overview, UX drivers, player stories, the navigation flow, the card states, and the rules of the Home list; its prototype is built to that file's measurements. The owner's direction is to present it as a shipped feature: no work-in-progress markers, and still no results or metrics, because none have been supplied. The live event is named "Royale" in place of the brand name used in the file. The sample projects (Lumen Clinic, Tidal Festival) are removed: every project on the site is real. The numbers on the site come from her CV: +15% gross bookings (King, Soda Saga home screen), art production from 2–3 months to 2 weeks with batch rendering (Bluetile), UI feature production from 1–2 weeks to 1–2 days (BestPlay, rollout in progress). The Beat Saber case says only what the CV says about her role, and presents the menu and the screens around it as her redesign of the old interface (her words, December 2026), without claiming that it shipped. Its Play button opens Crosslight, an original demo level (own look, targets and generated music) that stands in for the licensed songs; the page says so. The rival players, their scores and the leaderboards are made up for the prototype. Never add testimonials, client logos, awards or other numbers until the owner supplies them.

## Reference Content

The UX laws page (`/ux-laws/`) holds 100 laws of design psychology in ten groups, each with a Do and a Don't drawn as interface mockups. The list and its grouping follow the Ukrainian collection “100 законів психології дизайну”, which the owner supplied; the summaries, practice points, captions and mockups are original English work written for the site, not a translation of the collection's text. The source's illustrations are not used.

## Product Principles

1. The work leads; everything else is supporting.
2. The whole body of work is always one step away and scannable.
3. Never lose the visitor's place.
4. Scale is a feature: the 30th project is as findable as the first.
5. Honest content: no invented clients, quotes or results.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast ≥4.5:1 (the reference's grey secondary text fails this), full keyboard operation of filters, lightbox and quick-jump, visible focus, motion honouring reduced-motion, project links named by their title.
