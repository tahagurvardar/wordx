# Changelog

## [1.0.0] - Unreleased

### Product

- Added complete Turkish and English Classic, Quick Rush, and Daily Challenge modes.
- Added guest-first play with deterministic scoring, recovery, keyboard support, responsive layouts, and accessibility coverage.
- Added optional password accounts with private history, preferences, XP, levels, achievements, and trusted progression.
- Added personal-data export, permanent password-confirmed deletion, and active-session controls.

### Security and operations

- Added bilingual email verification, password reset, local capture, Resend delivery boundaries, and signed idempotent webhooks.
- Added database-backed rate limits, stale limiter retention, health/readiness checks, structured redacted logging, and a metrics adapter boundary.
- Added bounded maintenance and progression reconciliation, committed migrations, migration-upgrade tests, release checks, security headers, and operations runbooks.
- Added a synthetic isolated PostgreSQL backup/restore drill with measured local verification.

### Deployment requirements

- No production deployment, verified sender, managed backup/PITR, monitoring provider, or legal review is included.
- Staging infrastructure, secrets, sender/DNS verification, trusted ingress, provider backups, monitoring, operational ownership, and final publication remain manual prerequisites.
