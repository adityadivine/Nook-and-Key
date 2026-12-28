# HTTP routes

Current application endpoints serve HTML except the two JSON health checks. HTML writes return a `303 See Other` on success. The configured Origin is required for form mutations. Authenticated mutations require a session and an `_csrf` form field. Validation failures return HTML feedback.

| Method | Path | Access |
| --- | --- | --- |
| GET | `/`, `/listings`, `/listings/:id` | Public catalog, with owner-only draft previews |
| GET | `/listings/:id/estimate` | Calculate accommodation-only estimate for dates and guests; does not check availability |
| GET | `/healthz`, `/readyz` | Liveness and MongoDB readiness |
| GET, POST | `/register`, `/login` | Account registration or sign-in |
| GET | `/account` | Signed-in account |
| POST | `/account/host`, `/logout`, `/logout-all` | Signed-in account |
| GET | `/listings/new` | Host draft form |
| POST | `/listings` | Create draft as a host |
| GET, POST | `/listings/:id/edit` | Listing owner with host role |
| POST | `/listings/:id/publish`, `/listings/:id/unpublish`, `/listings/:id/archive` | Listing owner with host role |
| POST | `/listings/:id/save`, `/listings/:id/unsave` | Signed-in traveler, scoped to their own saved stays |
| GET | `/reservations`, `/reservations/:id` | Signed-in traveler, scoped to their own reservations |
| POST | `/reservations`, `/reservations/:id/cancel` | Development-only test reservations, signed-in traveler and CSRF required |

The list route accepts `q`, `category`, `guests`, `min`, `max`, `sort` and `page`. The sort values are `newest`, `lowest` and `highest`. Prices are in INR per night. An unknown category or invalid numeric filter returns a validation error.
