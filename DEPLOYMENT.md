# Deployment

The Dockerfile packages the current milestone with Node.js and runs as a non-root user. In a deployed environment, set `HOST=0.0.0.0`, the platform port, `APP_ORIGIN` to the public HTTPS origin and `MONGODB_URI` to a scoped database connection. Deliver secrets through the platform secret manager. Use a terminated TLS ingress, restrict database connections, and keep database and app in the same region.

Configure web process liveness with `/healthz` and database-aware readiness with `/readyz`. Start each environment with an independent database. Test updates on staging, snapshot the database before changes, and retain the previous immutable image and compatible database schema. Restore drills should recover into a separate database and verify account, session and listing behavior before traffic is moved.

The GitHub Actions workflow checks JS and EJS syntax, runs tests with isolated MongoDB, scans runtime dependencies and builds the container. Deployment, backup automation, monitoring and rollback drills are pending. The local Compose service uses standalone MongoDB. Use a replica set once reservation transactions are implemented.
