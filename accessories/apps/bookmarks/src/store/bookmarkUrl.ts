export const ALLOWED_SCHEMES = ["http:", "https:"] as const;

export const MAX_URL_LENGTH = 2048;

export function isBookmarkUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > MAX_URL_LENGTH) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (!(ALLOWED_SCHEMES as readonly string[]).includes(parsed.protocol)) return false;
  return parsed.hostname !== "";
}
