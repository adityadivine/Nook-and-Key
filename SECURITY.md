# Security

Report security issues privately through GitHub's security reporting feature if enabled, or contact the repository owner privately. Include the affected version and enough context to reproduce safely in an isolated development setup. Avoid sending real user data or credentials.

Passwords use Node's scrypt with random salts. Session cookies are HttpOnly and SameSite=Lax, and HTTPS deployments use Secure and the host-only cookie prefix. The database stores token digests with expiration. Changes enforce the configured request Origin, and signed-in forms also use session-bound CSRF tokens. Host listing mutations require role and ownership. Helmet provides CSP and related headers.

Public deployment still needs verified emails, account recovery, distributed throttling, a trusted ingress configuration, monitoring, data retention policy and external security review. Use an isolated database for local fixtures and retain backups for any real records.
