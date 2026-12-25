import { defineConfig } from 'astro/config';

// GitHub Pages serves the site from https://<user>.github.io/portfolio: the deploy workflow sets
// BASE_PATH=/portfolio. With a custom domain, leave BASE_PATH unset.
export default defineConfig({
  // The site's own address, for link previews. The deploy workflow sets it.
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
});
