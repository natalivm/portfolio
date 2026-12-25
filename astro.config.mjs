import { defineConfig } from 'astro/config';

// Netlify serves the site from the root of its own address: leave BASE_PATH unset.
// Only a host that serves it from a subfolder needs BASE_PATH set to that folder (e.g. /portfolio).
export default defineConfig({
  // The site's own address, for link previews. Netlify gives it to every build as URL.
  site: process.env.SITE_URL || (process.env.NETLIFY && process.env.URL) || undefined,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
});
