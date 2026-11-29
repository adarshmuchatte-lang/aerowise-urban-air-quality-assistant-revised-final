const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https://air-quality-api.open-meteo.com https://geocoding-api.open-meteo.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
};

export function GET() {
  return Response.json(
    { ok: true, aiEnabled: Boolean(process.env.OPENAI_API_KEY) },
    { headers: { ...SECURITY_HEADERS, "Cache-Control": "no-store" } }
  );
}
