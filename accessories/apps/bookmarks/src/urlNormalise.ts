export function normaliseUrl(raw: string): string {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }

  const scheme = parsed.protocol.toLowerCase();
  let host = parsed.hostname.toLowerCase();
  if (host.startsWith("www.") && host.length > 4) host = host.slice(4);

  const defaultPort = (scheme === "http:" && parsed.port === "80") || (scheme === "https:" && parsed.port === "443");
  const port = parsed.port === "" || defaultPort ? "" : `:${parsed.port}`;

  const path = parsed.pathname === "/" ? "" : parsed.pathname;

  return `${scheme}//${host}${port}${path}${parsed.search}`;
}

export function sameUrl(a: string, b: string): boolean {
  return normaliseUrl(a) === normaliseUrl(b);
}

export function completeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === "") return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return `https://${trimmed}`;
}
