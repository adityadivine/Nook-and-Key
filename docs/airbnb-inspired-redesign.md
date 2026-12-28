# Nook & Key discovery redesign

## Reference and product decisions

The [Airbnb India homepage](https://www.airbnb.co.in/) puts navigation and destination search before editorial content. It groups search around destination, dates and party size, separates hosting from guest discovery, and offers topic-based browsing near the foot of the page. The [Goa destination page](https://www.airbnb.com/goa-india/stays) pairs recognizable stay types and locations with compact listing information. The [property view](https://www.airbnb.com/rooms/1026034201964829613) separates the property facts, accommodation details, and amenities.

Nook & Key currently uses a tall editorial heading and one four-property row followed by a country index, making the first screen feel sparse. Search looks like a generic form detached from the inventory. Deep green brand and action tokens also tint controls and dark-mode surfaces.

## Implementation sequence

1. **Foundation.** Move to white and neutral-grey surfaces with charcoal type and a restrained terracotta action color. Use the existing skill kit’s licensed Figtree font, host it locally, and retain a high-contrast dark palette. Remove the green brand/action tokens and retire oversized serif page headings.
2. **Navigation and search.** Build a compact header with the Nook & Key wordmark, working links to stays, villas and cabins, and clear hosting/account access. Give the homepage one centered search surface containing destination and guest count. Keep labels visible. Date selection depends on a future availability model.
3. **Discovery.** Put photo-led shelves directly below search. Use eligible published listings for new stays, villas and cabins, with category links to the real results route. Hide empty shelves. Keep stable photo dimensions, remove repeated location text from cards, and label generated demo photography. Use five columns on large screens and scrollable shelves with touch and keyboard access on narrower screens.
4. **Related pages.** Carry the new design tokens through comparison rows, property details, account and host forms. Keep visual priority on property images, nightly price and the next available action. Use real MongoDB data, existing permissions and existing search parameters. Reviews, wishlists and reservation controls require the corresponding product workflows.
5. **Verification.** Check the home at 1440 × 900 and 390 × 900 in Chrome. Confirm the first shelf fits above the fold on desktop, mobile shelves scroll within the viewport, filters and category links lead to the intended routes, cards open the correct property, and sample photos still load. Run the application checks and MongoDB-backed tests, then regenerate public-page screenshots.

## Verified result

- The desktop homepage displays five stays across its first shelf. The 390 px homepage keeps each photo shelf independently scrollable without horizontal page overflow.
- Chrome loaded visible photos on home, results and property details in both sizes. The Villas header link opened a filtered catalog, and a result opened its own property page.
- JavaScript and EJS checks passed, along with all five tests including the MongoDB-backed account, search and listing journey.
- Local Figtree is distributed with its bundled SIL Open Font License. The screenshot set is indexed in the project README.
