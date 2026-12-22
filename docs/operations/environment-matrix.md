# Environment matrix

| Property | Local | Test | Preview | Staging | Production |
| --- | --- | --- | --- | --- | --- |
| URL | loopback | loopback | unique HTTPS | isolated HTTPS | canonical HTTPS |
| Database | developer/disposable | isolated disposable PostgreSQL | none | isolated staging | production only |
| Email | capture | in-memory/capture | disabled | disabled for guests | disabled for guests |
| Secrets | local ignored file | synthetic CI values | dedicated Daily signing secret only | staging secret scope | production secret scope |
| Cookies | Secure over HTTPS | Secure over HTTPS | Secure | Secure | Secure |
| Logs | readable, redacted | captured/redacted | JSON-compatible | JSON-compatible | JSON-compatible |
| Metrics | no-op | fake/no-op | no-op | future adapter | future adapter |
| Migration | create/validate | deploy full chain | no shared mutation | `migrate deploy` | reviewed `migrate deploy` |
| Cron | manual dry run | deterministic tests | disabled | authenticated bounded jobs | authenticated bounded jobs |
| Destructive action | disposable targets only | isolated targets only | disabled | explicit approval | incident/change approval |

Set `WORDX_ENVIRONMENT` explicitly for production builds and runtime, including local production builds.
Use the same origin for `WORDX_PUBLIC_URL` and `BETTER_AUTH_URL`, including the port and omitting the trailing slash.
Only local and test loopback origins can use HTTP. Session and Daily cookies are host-only, HttpOnly and SameSite=Lax with path `/`.

Preview requires `WORDX_PUBLIC_ACCOUNTS_ENABLED=false` and a preview-specific `WORDX_SESSION_SECRET` of at least 32 characters.
Leave `DATABASE_URL`, `WORDX_TEST_DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` and `CRON_SECRET` unset.
The guest-only configuration uses the capture adapter setting with delivery and the test inbox disabled.
Account-enabled staging and production require a configured Resend sender. Keep public accounts disabled until the release gates pass.
Tests use disposable PostgreSQL and synthetic capture only.

`WORDX_CONTENT_PREVIEW` and `WORDX_CONTENT_PREVIEW_FROM` preview unapproved content packs and are accepted in
local and test only. The server refuses to start with them elsewhere. See [content packs](../content-v2.md).
