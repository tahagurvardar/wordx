import { z } from "zod";

// Runs before client app code. The CSP forbids eval, so tell Zod not to probe for it
// (the caught `Function("")` probe otherwise logs a securitypolicyviolation).
z.config({ jitless: true });
