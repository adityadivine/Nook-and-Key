# Nook & Key engineering roadmap

## Executive summary

Nook & Key will help travelers find a stay, see its full cost, reserve it, and turn the reservation into a usable itinerary. Hosts manage inventory and pricing from the same application. The first release is a single-market, INR-denominated, whole-property marketplace. Multi-room hotel inventory and additional currencies require dedicated inventory and settlement models.

The design direction is an editorial travel publication with usable search controls. Travelers keep control of bookings and payments. The assistant uses the same authoritative search and pricing services as the website and cannot perform financial actions.

## Baseline and upstream audit

- [x] Attached locally missing Git metadata to the existing upstream history and fetched `origin/main` at `ae7d240`. The working files were preserved. Upstream tracks only the README, application entry point and package manifests. Local models, templates, CSS, browser script and 28 seed records extend that snapshot.
- [x] Audited source and package entry points. `app.js` connects to a hardcoded MongoDB URI, composes middleware, serves EJS and handles all listing routes. `models/listing.js` stores title, description, price, location, country and image. The global layout loads Bootstrap, Font Awesome and Google Fonts. The browser script adds Bootstrap validation classes.
- [x] The README describes a hotel booking site and MVC. The code supports listing CRUD only, implemented directly in the entry point. There is no checkout, account system, route module, pricing model, tests, deployment config or environment template.
- [x] Identified write-access gaps, unrestricted request-to-model mapping, missing CSRF and update validation, query-string method override, uncapped list queries, missing document checks and raw error responses. New and edit forms mismatch the model's location field, and the description textarea omits the value. The seed wipes the entire catalog. Mobile layout uses viewport height as minimum width. Footer links have no implementation.
- [x] Recorded Node 22.15, npm 11.9, no build command, passing entry-point syntax check and failing placeholder test. The legacy process logged startup and connected to local MongoDB with network permissions. HTTP did not complete during the baseline probe, so the baseline listing journey is unverified.
- [x] npm audit flagged three critical, four high and one moderate dependency entries in the original lockfile. Remove unused dependencies and re-audit the replacement lockfile. Enforce upgrade or explicitly document a compensating measure for any residual advisory.

## Audience and product benchmarks

| Persona | Job | Success signal |
| --- | --- | --- |
| Weekend traveler | Find a short stay inside a total budget | See a shareable shortlist and all fees before booking |
| Family organizer | Coordinate dates, amenities, and itinerary with others | Each party can view the shared plan and its last update |
| Remote worker | Find stays with workspace and reliable connectivity | Amenity claims have source and verification status |
| Independent host | Publish a property and manage seasonal demand | The calendar prevents accidental overlap and shows real revenue |
| Support operator | Resolve conflicts with an auditable timeline | Permissions, payment references, and decisions are traceable |

- Airbnb's collaborative wishlists establish expectations for shared trip decisions. Start with private saves, then add explicit collaborator permissions and revocable links. [Airbnb wishlist help](https://www.airbnb.com/help/article/1236)
- Booking.com's experience informs policy and price comparison. Surface cancellation rules and total price directly on the reservation path. [Booking.com Genius](https://www.booking.com/genius.html)
- Google Travel combines map context and partner price comparisons. Keep location and relevance aligned with the list, with precise location released only to authorized guests. [Google Travel hotel search](https://support.google.com/travel/answer/6276008)

## Architecture decisions

1. Retain Express, EJS and MongoDB in a modular monolith. They preserve existing data and links, support server-rendered discovery pages, and minimize build tooling and client dependencies. Keep DOM enhancements small and progressively enhanced. Reassess React only if sustained client-side complexity warrants it.
2. Keep Mongoose and introduce explicit versioned migrations where schema changes exceed additive defaults. MongoDB replica set transactions plus unique per-property-night records can protect reservations across processes. PostgreSQL exclusion constraints and pgvector are viable if the product outgrows per-night inventory or needs relational reporting at scale. SQL migration is deferred pending that evidence.
3. Use same-origin HTML forms and JSON endpoints under `/api/v1`. Share validation and services. Define JSON contracts in OpenAPI once endpoints land. Use durable database-backed sessions and use external adapters for email, checkout, objects, maps and model inference.
4. Use MongoDB indexes and an outbox first. Introduce Redis/BullMQ only when distributed rate, queue or cache measurements justify the operational overhead. Use Atlas Vector Search through a retrieval adapter for deployed hybrid search, with relevance evaluated against lexical retrieval. pgvector would be sufficient on a PostgreSQL deployment. A separate vector store is not justified.

```mermaid
flowchart LR
  Browser --> Edge[TLS ingress and asset cache]
  Edge --> Web[Express and EJS]
  Web --> Catalog[Catalog and search]
  Web --> Accounts[Accounts and sessions]
  Web --> Booking[Reservations and billing]
  Web --> AI[Assistant and itinerary]
  Catalog & Accounts & Booking & AI --> DB[(MongoDB)]
  DB --> Worker[Outbox worker]
  Worker --> Email[Transactional email]
  Worker --> Search[Hybrid index]
  Web --> Media[Object storage and CDN]
  Booking <--> Payment[Hosted sandbox checkout]
  AI --> LLM[Model provider]
```

## Data model and migration

All user-owned records carry owner or participant IDs. References are checked at service boundaries because MongoDB does not enforce foreign keys. Use UTC timestamps for events, market-local calendar dates for stay nights and integer minor units for amounts. Prices and policy terms are snapshotted per reservation.

| Domain | Records and invariants |
| --- | --- |
| Accounts | Users with unique normalized email, profile, preferences, roles and account status. Sessions hashed by token, indexed by user and TTL. Verification and reset tokens are single-use, hashed and TTL-indexed. OAuth identities are unique by provider and subject. |
| Catalog | Existing listings plus typed property metadata, owners, draft/public/archive lifecycle, media, house rules, cancellation, amenities, coordinates and guest limits. Index by publication status, location, category, price and edited date. Add a 2dsphere index on validated GeoJSON. |
| Inventory | One active night record per property/date with a unique composite index. Records represent a host block, hold, or confirmed stay. Expiry cleanup and reclaim use conditional updates inside transactions. |
| Billing | Bookings, guest metadata, price line items, payments, refunds, reconciliation events, invoices, coupons and redemption counters. Uniqueness for booking reference, provider payment ID, event ID and actor-scoped idempotency key. |
| Community | Reviews linked to unique completed booking, category scores, media, host response and moderation state. Review votes unique by review and voter. Reports indexed by status and date. |
| Traveler | Wishlists, memberships, unique wishlisted property, recent views, saved searches and alerts. Conversation and message participant keys, notification preferences and deliveries. |
| Planning | Itineraries with ordered days and activities, budget, source provenance, revision and scope. Public share tokens revocable. |
| Intelligence | Versioned source documents, chunks, embeddings, AI conversations, messages and usage logs. Filter by published state and scope before retrieval. |
| Operations | Audit events, outbox jobs with dedupe keys and expiring leases, migration journal and health indicators. Financial and audit retention defined before production. |

```mermaid
erDiagram
  USER ||--o{ SESSION : authenticates
  USER ||--o{ LISTING : hosts
  USER ||--o{ BOOKING : reserves
  LISTING ||--o{ INVENTORY_NIGHT : allocates
  LISTING ||--o{ BOOKING : receives
  BOOKING ||--o{ INVENTORY_NIGHT : claims
  BOOKING ||--o{ PAYMENT : settles
  PAYMENT ||--o{ REFUND : reconciles
  BOOKING ||--o| REVIEW : permits
  USER ||--o{ WISHLIST : owns
  WISHLIST ||--o{ WISHLIST_ITEM : contains
  LISTING ||--o{ WISHLIST_ITEM : references
  USER ||--o{ ITINERARY : plans
  ITINERARY ||--o{ ITINERARY_DAY : contains
  ITINERARY_DAY ||--o{ ACTIVITY : schedules
  SOURCE ||--o{ CHUNK : indexes
```

Migration sequence: back up and count records, deploy additive reads/defaults, dry-run a batched backfill on a copy, report invalid legacy prices without silently correcting them, create indexes after deduplication, compare counts and sampled output, then switch reads. Preserve existing listing IDs and normalize legacy image shapes at the boundary. Legacy listings without owners remain read-only until ownership is verified. Archive referenced listings and minimize personal data on account deletion. Keep legally retained financial records separated from account profile data. Seed via stable keys with insert-only upserts.

## API contracts and user journeys

JSON endpoints are planned unless explicitly checked below. Use typed validation errors, stable status codes, request IDs, deterministic pagination and response allowlists. Require idempotency keys for externally retriable financial writes. Server-rendered pages call the same services.

| Module | Planned contract | Acceptance |
| --- | --- | --- |
| Operations | `GET /healthz`, `GET /readyz` | Liveness survives DB outage, readiness responds promptly with 503 |
| Accounts | `POST /auth/register, /login, /logout, /logout-all, /verify, /reset`; OAuth callback; `GET/PATCH/DELETE /me`; export | Sessions rotate, revoke per-device or all, role escalation requires server policy, reset and verification links expire |
| Catalog | `GET /listings, /listings/:id, /suggestions`; owner `POST/PATCH /host/listings`, publish/archive and media | Drafts private, existing IDs resolve, mutation requires host ownership, data validated |
| Discovery | `GET /search`, `GET /map`, `GET /recommendations` | Shareable filters, stable result pages, unchanged privacy in markers and response payloads |
| Reservations | `POST /quotes, /bookings, /bookings/:id/cancel, /bookings/:id/modify`; `GET /bookings/:id, /confirmation` | Total equals persisted line items. Two overlapping attempts yield only one reservation. Booking belongs to traveler |
| Billing | `POST /checkout, /webhooks/:provider, /refunds`; `GET /invoices/:id` | Webhook signature, amount, currency and transitions validated. Duplicates converge, disputes and mismatches visible |
| Traveler | `/wishlists, /saved-searches, /recently-viewed, /alerts`; `GET /compare` | Owners control access, saved data persists, comparison retains actual policies and date context |
| Host | `/host/calendar, /pricing, /reservations, /analytics, /exports` | No conflicting blocks, formulas verified against recorded bookings and available nights |
| Reviews | `/reviews, /votes, /responses, /reports` | Only completed stays qualify, one review per booking, edits and moderation visible |
| Communication | `/conversations, /messages, /notifications` | Participant access checked, read state persists, duplicate delivery suppressed |
| AI | `/assistant/conversations, /messages`; stream with cited listing IDs; `/review-summary` | Every property claim supported by authorized evidence, uncertain claims labeled, no writable tools |
| Itineraries | `/itineraries, /days, /activities, /share, /duplicate, /export` | Structured editable days survive refresh, budget sums correct, links revocable |
| Administration | `/admin/users, /listings, /reports, /bookings, /payments, /coupons, /audit, /usage, /health` | Privileged checks on each route, confirmation with reason, action audit and filters |

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Accounts
  participant D as Database
  B->>A: Credentials and CSRF protection
  A->>D: Find account and verify password
  A->>D: Store digest of a new session token
  A-->>B: Set HttpOnly cookie
  B->>A: Authenticated request
  A->>D: Resolve active session and resource owner
  A-->>B: Authorized response or error
```

```mermaid
sequenceDiagram
  participant U as Traveler
  participant W as Nook & Key
  participant D as Database
  participant P as Payment provider
  U->>W: Request quote and explicitly reserve
  W->>D: Reprice and atomically claim all requested nights
  W->>P: Create checkout with idempotency key
  P-->>U: Hosted sandbox checkout
  P->>W: Signed payment event
  W->>D: Deduplicate, verify terms, confirm or queue refund
  W-->>U: Display authoritative state
  Note over W,D: Expire holds transactionally and release inventory
```

## Design and accessibility

Use deep green, warm paper, and terra-cotta accents, editorial serif headings, legible sans-serif controls, consistent spacing and limited motion. Provide light and dark palettes with WCAG 2.2 AA contrast, visible focus, skip links, semantic landmarks, keyboard-operable menus and dialogs, labeled fields, announced errors, and reduced-motion modes. The site must work at a 320 CSS pixel viewport and 200% zoom. Render navigation, forms and results server-side. Use real status data for grids, calendars and dashboards. Loading states, empty states, retry, network errors and saved confirmations should explain what the traveler can do next.

Use appropriate media rights and descriptive alt text. Public page images use constrained sizes, responsive variants, intrinsic dimensions and deferred loading below the fold. Maintain explicit image attribution where required. Each filter and map action must work by keyboard, with a list equivalent.

## Discovery and personalization

Start with shareable city, country and title search, bounded text inputs, deterministic sorting, category/capacity/price filters and pagination. Add address and destination suggestions using a metered geocoder. Apply date availability and price filters at query time. Follow with amenity, room count, rating, accessibility, free cancellation, booking speed, breakfast, pet, pool, parking, WiFi and AC filters, plus newest, value, distance and popularity rankings. Measure typo-tolerant and semantic search against labeled queries.

MapLibre and a licensed tiles/geocoding provider are preferred. Cluster markers and query bounds only on an explicit move-end action. Keep list and map selection synchronized. Nearby POIs need licensed, cited sources. Public map points are approximate. Recency and saved preferences inform ranking with cold-start collections by destination, season, budget, weekend and stay type. Search and browsing history needs opt-out and deletion controls.

## Booking rules and operational controls

Quotes specify dates, inventory unit, guest count, subtotal, weekend and seasonal rules, cleaning, service, coupons, tax, rounding policy and expiry. Maximum stay bounds writes. Booking validates availability, property state and total transactionally. A hold has a deadline and separate payment state. Confirm, cancel, complete, expire and refund through a transition table. Late payments enter reconciliation instead of resurrecting holds. A modification must claim new nights and update the price before releasing the old nights.

Hosted Stripe or Razorpay sandbox checkout only during development. Use official SDKs, verified raw webhooks and event IDs. Provide a development provider for tests which supports success, failure, retries and refunds. Test duplicate/out-of-order events and reconciliation. Emails and invoices reflect committed state. Derive host revenue from settled payment and refund records, not from quote totals.

## Retrieval and AI

```mermaid
flowchart LR
  Sources[Published sources] --> Job[Normalize and chunk]
  Job --> Emb[Versioned embeddings]
  Emb --> Idx[(Keyword and vector index)]
  Request --> Scope[Authorize and parse query]
  Scope --> Idx
  Scope --> Live[(Live catalog and quotes)]
  Idx & Live --> Context[Constrained evidence]
  Context --> Model[Provider adapter]
  Model --> Validate[Schema and citation validation]
  Validate --> UI[Stream safe events and final answer]
```

Ingest property text, reviewed policies, verified reviews and licensed destination guides. Metadata includes source ID, scope, publication, location, taxonomy, version and effective date. Chunk near section boundaries. Retire stale versions and remove deleted content; verify source visibility when emitting recommendations. Keep authorized user preferences isolated from the public embedding index. Combine lexical and vector candidates using rank fusion, add reranking only if evaluation shows improvement.

Use live validated read tools for prices, availability and account-scoped facts. Treat retrieved text as data. Bound input, tools, context and output, validate structured model results, check every cited ID against evidence and render escaped text. Display unsupported rates as unavailable and separate confirmed facts from estimates. Log token counts, model, prompt version and estimated cost without storing sensitive prompt content in telemetry. Default to deterministic search if provider is disabled or fails. Evaluate citation accuracy, recall, hallucination, cross-account isolation, timeouts and injection resistance.

The trip planner persists destination, origin, dates, group size, budget, pace, interests, diet and transport preferences plus structured days, activities, source references, estimated costs and alternatives. Validate sums and dates server-side. Support edit, reorder, add, remove, partial regeneration, duplicate, sharing, maps and printable PDF. Use an explicit publish step for generated host text.

## Security, storage, jobs and performance

- Use scoped server authorization, fixed query and projection shapes, strict input validation, escaped views, limited body parsing, no generic method overrides, CSP, secure cookies, synchronizer CSRF for authenticated changes and strict trusted Origin for login/registration. Keep production endpoints same-origin. Use a maintained password-hashing implementation, constant-time comparison where appropriate, per-account and per-address limits, and redact secrets. [OWASP CSRF guide](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- Use signed, short-lived upload grants. Server selects object keys and checks ownership, dimensions, size, decoded format and malware status before publish. Never fetch arbitrary user URLs from the server. Use private buckets and CDN policies for approved renditions.
- Create booking/email/index events in the same transaction as the initiating change. Lease outbox rows atomically, retry with bounded backoff, use provider idempotency keys, surface dead-letter events and configure cleanup. Run scheduled hold expiry, trip reminders, reconciliation, price alerts and index consistency checks.
- Cache assets by content hash, anonymous responses briefly where invalidation is safe, and destination metadata with bounded TTL. Revalidate on change. Booking availability and private pages require fresh or uncached data.
- Target p75 LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, mobile Lighthouse accessibility ≥ 95 and p95 uncached search ≤ 500 ms at a documented load. Instrument route/DB/provider latency and errors, profile query plans, bound pool size and use pagination plus projections. Measure before asserting readiness.

## Deployment and budget

Use a long-running container on Render or Railway with same-region managed MongoDB, private network where available, TLS ingress, managed secrets and a separate outbox process when warranted. Vercel is a better fit for stateless frontends than for this persistent worker. AWS ECS with private networking and S3 is a later option when control justifies the cost. Local Compose should use a single-node replica set for transaction tests. Staging uses sandbox payment and separate email, database and storage. Document backup restore drills and rollback to an immutable prior image after compatible migrations.

Planning estimate in USD for light traffic, excluding taxes, usage overages and domain fees. A $7/month Render web service plus $8–30/month Atlas Flex is $15–37/month. An additional worker starts around $7/month. Confirm tier backup, private network and search limits before launch. Only use a free tier for demos where sleeping and weaker operational guarantees are acceptable. [Render web pricing](https://render.com/hosting/web-apps) · [Atlas Flex costs](https://www.mongodb.com/docs/atlas/billing/atlas-flex-costs/)

Budget an initial $20/month cap for inference and $0–20/month each for email and media/maps combined based on selected providers and actual usage. At $0.02 per million embedding input tokens, ten million source tokens cost about $0.20 for embedding alone. Model response, geocoding and egress charges are separate. [OpenAI embedding price](https://developers.openai.com/api/docs/models/text-embedding-3-small)

| Configuration | Intended variables |
| --- | --- |
| Runtime | `NODE_ENV`, `PORT`, `HOST`, `APP_ORIGIN`, `MONGODB_URI`, log level and proxy trust |
| Account providers | OAuth client ID and secret, SMTP credentials/from address, mail adapter |
| Billing | Provider mode, API secret, webhook secret, supported currency and hold duration |
| Storage/maps | Bucket, endpoint, region, scoped credentials, asset hostname, tile/geocoder keys |
| AI/ops | Provider base URL/API key, chat/embed model, budget, timeouts, monitoring DSN |

## Milestones and release gates

- [x] **1. Audit and plan.** Establish the upstream head, inventory local modules, record baseline risks and choose an incremental architecture.
- [ ] **2. Engineering foundation.** Validate startup, establish readiness and error behavior, remove unused packages, lock patched versions, implement safe seed, containerize and run CI. Acceptance: repeatable clean setup and no data loss on reseed.
- [ ] **3. Design system.** Build the editorial landing, navigation, accessible states, responsiveness, theming and reusable controls. Acceptance: working phone/desktop flows including keyboard navigation and real results.
- [ ] **4. Accounts.** Implement registration and login, sessions and revocation, verification and reset, Google OAuth, preferences, data export/deletion, avatar and optional MFA. Acceptance: access denial tests and no leak of credential data.
- [ ] **5. Catalog.** Extend listing schema, normalize legacy data, implement host draft/edit/publish, image workflow and details gallery, amenities, policies, reporting, share and saved links. Acceptance: ownership and moderation enforced end-to-end.
- [ ] **6. Discovery.** Deliver refinements, availability, pagination, autocomplete, map, privacy, history, popularity, cold-start and recommendations. Acceptance: identical shared links and useful search relevance.
- [ ] **7. Booking/payments.** Deliver quote, calendar, conflict-free hold, sandbox success/failure, retry, modification, coupons, cancellation, refund, confirmation and invoice. Acceptance: concurrency, idempotency and reconciliation tests.
- [ ] **8. Traveler and host.** Deliver dashboard, collections and collaboration, comparison, alerts, verified reviews, messaging, notifications and host analytics. Acceptance: participant ownership, persisted state and analytics from recorded data.
- [ ] **9. AI/RAG.** Deliver reliable ingestion, hybrid retrieval, private conversations, streaming, source-linked stays and reviews, listing drafts, grounded comparison, budget help and policy support. Acceptance: retrieval and safety evals and provider timeout fallback.
- [ ] **10. Trip planner.** Deliver editable itineraries and budgets, maps, print/export, duplication and sharing. Acceptance: edits persist and estimates are recognizable.
- [ ] **11. Administration.** Deliver users and roles, approvals, reports, booking and billing oversight, coupons, featured listings, audit and ops views. Acceptance: privileged actions require scope, confirmation and audit.
- [ ] **12. Hardening.** Verify backups, rollback, availability targets, critical journeys, security and accessibility. Publish architecture, contributing, security, deployment, API and AI documents with reproducible screenshots.

Critical dependencies run from foundation through accounts and catalog to booking, traveler and host features. Verified reviews need historical bookings. AI depends on stable public catalog and verified sources, while planner editing and budget arithmetic can proceed independently of any model. Admin needs domain-specific actions and an audit sink.

## Testing and definition of done

Run syntax/lint and format checks, unit and route tests, database-backed authorization and seed tests, and then browser E2E with isolated state. CI runs on push and PR, with test failures and high-severity dependencies gating promotion. Add integration cases for invalid IDs, unauthenticated and cross-owner writes, login/revocation, publishing, search/pagination, wishlist uniqueness, booking contention and expiry, duplicate webhooks, refunds, verified reviews, media validation, provider timeouts, structured model outputs, retrieval quality, accessibility and keyboard flows. Use staging for sandbox credentials and browser visual checks.

A feature is done when it has functional interfaces and real persistence as applicable, validation, authorization, accessible feedback, loading/empty/failed states, responsive behavior, successful critical workflow tests and current documentation.

### Production readiness checklist

- [ ] Verify critical journeys with browser automation against staging.
- [ ] Confirm cancellation, refund, inventory and payment reconciliation invariants.
- [ ] Verify identity, owner and admin boundaries, revocation, security headers, upload controls and rate limits.
- [ ] Review current dependencies and close high/critical findings.
- [ ] Test migration, backup restore, incident playbook and rollback using isolated data.
- [ ] Measure accessible and responsive UX, Web Vitals and p95 latency under load.
- [ ] Configure alarms, audit retention, backups, request tracing, abuse and spend limits.
- [ ] Verify external service contracts, credentials, monitoring, access review and privacy policy before public launch.

## Progress log and next actions

- [x] Added an opt-in, development-only reservation flow. A transaction claims one uniquely indexed record per property night and creates a reservation with an idempotency key and server-recalculated price. A scoped cancellation releases nights in a transaction. Only host-owned published listings are eligible. The UI explicitly says no payment occurs and the flow is disabled in production.
- [x] A disposable MongoDB replica-set test verified overlapping concurrent requests, idempotent retries, account isolation, cancellation and rebooking. Route tests verified estimate, CSRF, creation and cancellation. The CI workflow now includes a replica-set test job.
- [ ] Implement real checkout, signed webhooks, refunds, reconciliation, hold expiry, booking modification, taxes, receipts and production deployment. The current development reservation is not a payment provider or production booking flow.
- [ ] Mobile review: public discovery and filter layouts were inspected at 390 px and 320 px without page overflow. The in-app browser sends `Origin: null` for local form submissions, so the server correctly rejected a test sign-in. The signed-in mobile reservation flow needs verification in a browser that sends the configured same-origin header. Do not relax origin checks to accommodate opaque origins.
- [x] Added a server-side accommodation estimate with strict calendar-date and guest-capacity validation and integer-minor-unit calculations. It explicitly excludes taxes, fees and availability. Verified leap/date boundaries and a database-backed two-night calculation. Reservation holds, payments and cancellation remain outstanding.
- [x] Travelers can save and remove published stays from property pages and their account. Saves are scoped to the current user and protected by session CSRF checks. A unique database index prevents duplicate saves. Previously saved properties that are unpublished or archived remain removable with an unavailable message. Verified the save, duplicate-save, archive and remove sequence in the MongoDB-backed journey test.
- [x] Discovery quality pass: results and landing summaries exclude legacy records lacking a nonblank title, location, country or positive price. Records remain in the database. Search shows a count and explains missing guest-capacity exclusions. Property links preserve validated search parameters for the return journey, detail pages state missing information and explain the catalog-only price, and sample inventory is labeled as a demo. Theme control labels reflect the next action and motion no longer hides offscreen sections.
- [x] Verified template checks and five tests, including the MongoDB-backed registration and listing journey with regression assertions for incomplete records and return links.
- [ ] Finish review of incomplete legacy data, publication requirements and ownership recovery. Add verified host media, meaningful booking-ready property fields and explicit user feedback for listing changes.
- [ ] Complete design-system and accessibility audits, usable traveler accounts, search enhancements, and a real booking/payment lifecycle. Current MongoDB setup is standalone. A transaction-capable replica set, concurrency tests and a sandbox payment adapter are prerequisites to reservation holds and checkout.
- [x] Phase 2 delivered environment-based configuration, guarded startup, readiness and liveness, structured error responses, a non-destructive seed, Docker/Compose configuration and a GitHub Actions workflow. Dependency audit went from eight entries to zero after replacing unused packages and upgrading Express, EJS and Mongoose. Standalone MongoDB is adequate for this milestone. Replica-set configuration is a prerequisite for booking.
- [x] Phase 3 delivered a responsive editorial landing page, catalog cards, search, details and account forms, theme switching, empty/error pages, and an original hero asset. Browser screenshots document desktop and mobile layout. Chrome verified that the landing page fits its viewport at 320 and 390 CSS pixels. Await automated keyboard, contrast and accessibility checks, and measure performance before a public release.
- [x] Phase 4 delivered registration, credential login, persistent sessions, expiration, per-device and all-device sign-out, origin/CSRF checks and traveler-to-host enrollment. Pending OAuth, verified email, password recovery, profile/preferences/media, account export/deletion, distributed rate limiting and optional MFA.
- [x] Phase 5 delivered typed catalog fields, owner-protected draft/edit/publish/archive, and a details view. Original listings stay readable with their existing IDs. Pending availability/calendar, richer media, cancellation and accessibility policy fields, report/share, moderated approvals and full host onboarding.
- [x] Phase 6 delivered URL-based search, guest and price filters, type, three sort modes, pagination and destination counts from the database. Pending autocomplete, typo tolerance, natural language, availability-aware search, maps and recommendations. Basic search uses bounded case-insensitive matching that may need a search index at larger volumes.
- [x] Verified four unit tests and one MongoDB-backed route journey. The journey covers registration, login, owner-only draft publication and edits, search, unauthorized access, archival and session revocation. Verified rerunning the seed against an isolated database with a matching legacy record. The first run added 27 records; the second added zero. No development or production listings were reset.
- [ ] Run the checked-in container build and Compose smoke test on a Docker-enabled machine. Docker CLI is absent in the current workspace environment. Verify the hosted CI run after the branches are published.
- [ ] Next, finish account verification and password recovery with single-use hashed tokens and a development mail adapter. Add verified email gating before opening host publishing to the public.
- [ ] Configure a replica-set test environment, add versioned migrations for listing policies, then implement the quote calculator and isolated booking-night allocation tests before checkout.
- [ ] Expand hosted listing media, policy data and indexed search. Set up provider sandbox boundaries before enabling maps, billing, transactional delivery or model inference.

There is no production deployment. Sample property descriptions and photos are inherited demonstration content, and their claims require review before using them in a public catalog. Customer journeys beyond account and catalog still depend on the subsequent roadmap milestones.
