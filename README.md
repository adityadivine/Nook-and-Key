# Nook & Key

Nook & Key is a travel accommodation catalog with destination discovery, traveler accounts, and a host publishing workflow. Search by city, country or name and narrow results by price, category or guest capacity. Hosts can create drafts, preview them and publish or archive their own listings.

The project is under active development. Its sample properties use illustrative imagery and are intended for exploring the interface.

## Features

- Search published stays by destination, guest capacity, price, and category, with shareable filters and pagination.
- Create an account, save stays, and manage host listing drafts and publication.
- Calculate accommodation-only estimates from a listing's stored nightly rate.
- Exercise a test reservation and cancellation flow against a MongoDB replica set when explicitly enabled in development.
- Browse responsive pages with light and dark themes and reduced-motion support.

| Page | Desktop | Mobile |
| --- | --- | --- |
| Home | [Desktop](docs/screenshots/home-desktop.png) | [Mobile](docs/screenshots/home-mobile.png) |
| Search | [Desktop](docs/screenshots/results-desktop.png) | [Mobile](docs/screenshots/results-mobile.png) |
| Property | [Desktop](docs/screenshots/property-desktop.png) | [Mobile](docs/screenshots/property-mobile.png) |

[Landing page in dark mode](docs/screenshots/home-dark-mobile.png) · [Earlier discovery reference study](docs/airbnb-inspired-redesign.md)

## Run locally

Use Node.js 22.12 or newer and MongoDB. Copy `.env.example` to `.env` and set `MONGODB_URI` to your development database. Keep `APP_ORIGIN` aligned with the exact URL you open because it is checked on form submissions.

```sh
npm ci
npm run seed
npm start
```

Open [the local site](http://127.0.0.1:8080). Create an account from the sign-in screen, then select **Become a host** in **My account**. The seed adds sample stays and leaves existing records intact. It does not create user credentials or attribute sample stays to a host.

For a local container setup:

```sh
docker compose up --build -d
docker compose exec web npm run seed
```

## Validate

```sh
npm run check
npm test
npm audit --omit=dev
```

Set `TEST_MONGODB_URI` to a development MongoDB server before running the test command to include database-backed journeys. Set `TEST_REPLICA_URI` to an isolated MongoDB replica set to include reservation concurrency tests. These tests create and drop uniquely named databases. Tests without the required database URI are skipped. CI provisions MongoDB services for both test types.

## Implementation

Express serves EJS pages, Mongoose persists accounts, sessions and listings, and a small browser script manages theme selection, mobile filters and photo fallbacks. The seed catalog uses [locally served illustrative imagery](public/images/stays/). Re-running the seed updates photos for unowned sample records that still use the original image URL and leaves host listings alone. See [architecture](ARCHITECTURE.md), [deployment](DEPLOYMENT.md), [contribution guide](CONTRIBUTING.md), [security](SECURITY.md), [current routes](API.md), [AI design](AI_ARCHITECTURE.md), and the [implementation roadmap](PLAN.md).

The current milestone includes discovery, host listings, saved stays, estimates, and development-only test reservations. Real payments, maps, verified reviews, shared wishlists and AI planning remain roadmap work. Catalog demo imagery and samples do not represent bookable inventory.

An optional development-only reservation flow is available with `DEMO_BOOKINGS=true` and a MongoDB replica set. It accepts host-owned published properties and creates clearly labeled test reservations without processing a payment. It is disabled in production and needs a transaction-capable database. To run its concurrency tests, set `TEST_REPLICA_URI` to an isolated replica set before `npm test`.

The default local and Compose database configurations are standalone MongoDB instances. Use a replica-set connection string for `MONGODB_URI` when enabling test reservations. Create a local account and publish a host-owned listing to try this flow. Sample seed listings do not have host owners and cannot be reserved.
