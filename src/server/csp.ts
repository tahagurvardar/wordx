// Per-request Content-Security-Policy. Scripts run only with the request nonce (and the scripts
// those load via strict-dynamic), so an injected inline script or event handler cannot execute.
// Styles keep 'unsafe-inline' because React and Next emit style attributes that a nonce cannot cover.
export function buildContentSecurityPolicy(nonce: string, options: { development: boolean; upgradeInsecure: boolean }): string {
  const script = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(options.development ? ["'unsafe-eval'"] : [])];
  return [
    "default-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "form-action 'self'",
    `script-src ${script.join(" ")}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    "media-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(options.upgradeInsecure ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
