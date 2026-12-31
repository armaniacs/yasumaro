/**
 * Stable Gecko add-on ID (email-style, anchored to the org's GitHub Pages
 * domain) — required for profile-based installs and reliable extension
 * storage on Firefox.
 *
 * Single source for wxt.config.ts manifest generation and the AMO release
 * submission script. Kept dependency-free so scripts/publish/amo-submit.mjs
 * can import it directly under Node 26's TypeScript type stripping.
 */
export const GECKO_ADDON_ID = 'yasumaro@armaniacs.github.io';
