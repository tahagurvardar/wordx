# Environment matrix

| Property | Local | Test | Preview | Staging | Production |
| --- | --- | --- | --- | --- | --- |
| URL | localhost HTTP | localhost HTTP | unique HTTPS | isolated HTTPS | canonical HTTPS |
| Database | developer/disposable | isolated disposable PostgreSQL | isolated per preview or no accounts | isolated staging | production only |
| Email | capture | in-memory/capture | capture by default | Resend test/staging sender | Resend verified sender |
| Secrets | local ignored file | synthetic CI values | platform preview scope | staging secret scope | production secret scope |
| Cookies | insecure localhost allowed | deterministic insecure | secure | secure | secure |
| Logs | readable, redacted | captured/redacted | JSON-compatible | JSON-compatible | JSON-compatible |
| Metrics | no-op | fake/no-op | no-op | future adapter | future adapter |
| Migration | create/validate | deploy full chain | no shared mutation | `migrate deploy` | reviewed `migrate deploy` |
| Cron | manual dry run | deterministic tests | disabled | authenticated bounded jobs | authenticated bounded jobs |
| Destructive action | disposable targets only | isolated targets only | disabled | explicit approval | incident/change approval |

Set `WORDX_ENVIRONMENT` explicitly outside local/test. Preview must never share production storage by default. Tests must never use preview, staging, production, or real Resend resources.
