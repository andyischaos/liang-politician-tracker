# Media and asset attribution

## Jacky Jie Cai Liang portrait

- Local asset: `public/jacky-liang.png`
- Source supplied by the site owner for publication in this project: https://www.committee100.org/wp-content/uploads/2026/12/Screenshot-2026-12-05-at-4.19.38-PM-1.png
- Hosted source: Committee of 100.
- The source and provenance are preserved in this document and the About details. No supplied license or asset metadata requires a visible credit line. The visible caption is the owner's requested memorial. The original image is preserved locally; CSS supplies a respectful display crop.
- Copyright remains with the respective rights holder. No Creative Commons, public-domain or other general redistribution license is claimed, and the project's MIT code license does not relicense this photograph.

The separate Wikipedia image was not used.

## US map

The locally vendored, preprojected shapes are derived from **us-atlas 3.0.1**, `states-albers-10m.json`, based on U.S. Census geography. The upstream ISC license is retained at `src/assets/us-atlas-LICENSE`.

`node scripts/prepare-map.mjs` deliberately regenerates the local path asset and license. Neither builds nor visitors need to fetch a map service or provide an API token. Alaska and Hawaii are insets; the base asset contains 50 states and DC.

## Fonts and icons

DM Sans and Libre Caslon Display are bundled locally through Fontsource under their upstream SIL Open Font Licenses. Lucide icons are used under the Lucide ISC license. Their packages retain the corresponding license files.

The production build also copies font, icon, runtime-library and map notices into the website's `licenses/` directory.

No article photography, graphic incident material, generative portrait or private contact images are used.
