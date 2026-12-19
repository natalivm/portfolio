import { defineConfig } from 'astro/config';

// Netlify serves the site from the root of its own address: leave BASE_PATH unset.
// Only a host that serves it from a subfolder needs BASE_PATH set to that folder (e.g. /portfolio).
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
});
