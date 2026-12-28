# WanderLust

WanderLust is a travel accommodation catalog with destination discovery, traveler accounts, and a host publishing workflow. Search by city, country or name and narrow results by price, category or guest capacity. Hosts can create drafts, preview them and publish or archive their own listings.

![WanderLust homepage on desktop](docs/screenshots/home-desktop.png)

[Mobile dark theme](docs/screenshots/home-mobile.png)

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

Set `TEST_MONGODB_URI` to a development MongoDB server before running the test command to include database-backed journeys. The test suite creates and drops a uniquely named database. CI provisions its own MongoDB service.

## Implementation

Express serves EJS pages, Mongoose persists accounts, sessions and listings, and a small browser script manages theme selection. The editorial hero is generated imagery. Legacy catalog image URLs come from the original sample dataset. See [architecture](ARCHITECTURE.md), [deployment](DEPLOYMENT.md), [contribution guide](CONTRIBUTING.md), [security](SECURITY.md), [current routes](API.md), [AI design](AI_ARCHITECTURE.md), and the [implementation roadmap](PLAN.md).

The current milestone is a discovery and hosting foundation. Reservations, real payments, maps, verified reviews, wishlists and AI planning remain roadmap work. Catalog demo imagery and samples do not represent bookable inventory.
