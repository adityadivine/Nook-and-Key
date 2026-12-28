# Architecture

WanderLust uses a server-rendered Express monolith with an EJS view layer and a MongoDB persistence layer. `app.js` assembles HTTP configuration, health endpoints and routers. Account and catalog routers call the models through explicit query shapes and shared input validation. Both the development seed and HTTP entry point initialize indexes before use.

## Compatibility

Legacy listings without publication state remain visible and have no implicit owner. Old records retain their IDs and prices. New listings store integer minor units alongside the legacy INR price used by the search index. Host-created listings start as private drafts. Changes to publication are conditional, owner-scoped updates.

## Design decisions

- Server-rendered views reduce browser code and keep form navigation usable without scripts. Native CSS handles layout and color schemes.
- Database-backed session expiry and per-user revocation work across app processes. The current IP rate limiter is process-local and needs shared storage and validated proxy trust for a multi-instance deployment.
- MongoDB remains the canonical catalog. Booking will require replica-set transactions and a unique night allocation index. The current standalone Compose service supports the implemented catalog only.

## Editorial hero

The built-in ImageGen tool produced the original raster hero. The site serves [desktop](public/images/dolomites.webp) and [mobile](public/images/dolomites-small.webp) WebP sizes. The generation prompt was:

> Use case: photorealistic-natural. Asset: ultra-wide travel editorial website hero photo, no text. Early morning in the Italian Dolomites, a deep blue-green alpine lake with a weathered wooden boathouse on the right, evergreen slopes and jagged limestone mountains emerging from low clouds. Cinematic grounded travel photography, natural muted greens, rich water and warm golden sunlight reaching the upper-right shore. Left half shaded with darker trees and water for a white heading overlay. Wide landscape frame, human-free, no words, no logos.
