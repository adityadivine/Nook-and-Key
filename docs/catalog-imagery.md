# Catalog photo verification

The original seed catalog used Unsplash hotlinks. The running app allowed HTTPS images and served local assets over HTTP 200. All 28 old Unsplash URLs returned HTTP 200 to direct HEAD requests, so those checks did not reproduce the user’s browser failure or establish its exact cause. Inspection also found old published listing records with no photo, and the previous template had no explicit failed-image state.

The current seed uses same-origin WebP files in `public/images/stays/`. The images are illustrative lodging scenes, not evidence of the real properties or locations described by demo records. The UI labels the sample covers. Host photos still accept HTTPS and receive a same-size fallback in case of failure.

## Asset generation

OpenAI’s built-in ImageGen tool created two sets of original catalog imagery. The generated contact sheets were exported to individual 4:3 WebP files in seed order. The prompts specified sixteen independent photos in each equal 4 × 4 grid, natural daylight, centered property subjects, and no type, branding, or visible borders.

- The first sheet requested a coastal cottage, downtown loft, alpine cabin, Tuscan villa, treehouse, tropical resort, lake cabin, high-rise apartment, ski chalet, safari lodge, canal townhome, island bungalow, stone cottage, brownstone, tropical villa and Scottish castle. The first twelve cells were used.
- The second sheet requested a Cotswolds cottage, Boston brownstone, Bali bungalow, Banff cabin, Miami Art Deco apartment, Phuket villa, Scottish castle, Dubai desert villa, Mykonos villa, Costa Rica treehouse, Charleston cottage, Tokyo apartment, New Hampshire cabin, Maldives villa, Aspen chalet and Costa Rica beach house.

## Acceptance checks

Check that all 28 image endpoints return WebP, that the home, results and details pages have no horizontal overflow at 390 px or at the desktop viewport, and that the first desktop row shows four decoded cover images. Test the fallback by replacing a detail cover URL with a missing same-origin path, and verify that the picture area keeps its height.

## Coastal landing image

The built-in ImageGen tool produced the landing artwork, served as [desktop WebP](../public/images/coast-hero.webp) and [mobile WebP](../public/images/coast-hero-small.webp). This editorial image represents the travel theme and is separate from property inventory.

> Photorealistic natural editorial travel photography, ultra-wide landscape 3:2 or wider. A real-looking whitewashed cliffside hotel terrace on a quiet Mediterranean coast, architecture with curved white plaster, rich saturated cobalt blue sea, one small terracotta-orange parasol and lush coastal plants. Bright electric deep-blue late afternoon ocean on left, architecture and warm sun at right. Camera at terrace height, strong asymmetrical framing, dark unobstructed open sea and deep shadow on the left half for white heading overlay. Color grade crisp blue and white, natural film character. Premium independent travel magazine cover image. No people, letters, symbols, watermarks or branding.
