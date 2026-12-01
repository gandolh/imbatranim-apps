export type Variables = Record<string, string>;

const ALLOWED_SCHEMES = ["http:", "https:"];

const VAR_RE = /\{\{\s*([\w.-]+)\s*\}\}/g;

export type InterpolationIssue =
  | { kind: "missing"; name: string }
  | { kind: "scheme"; scheme: string }
  | { kind: "crlf"; where: string }
  | { kind: "empty"; name: string };

export type Interpolated = {
  url: string;
  headers: { name: string; value: string }[];
  body: string;
  issues: InterpolationIssue[];
};

export function substitute(text: string, vars: Variables): { text: string; missing: string[]; empty: string[] } {
  const missing: string[] = [];
  const empty: string[] = [];
  const out = text.replace(VAR_RE, (_match, name: string) => {
    if (!(name in vars)) {
      missing.push(name);
      return `{{${name}}}`;
    }
    const value = vars[name];
    if (value === "") empty.push(name);
    return value;
  });
  return { text: out, missing, empty };
}

export function referencedVars(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(VAR_RE)) names.add(match[1]);
  return [...names];
}

export function interpolateRequest(
  request: {
    url: string;
    headers: { name: string; value: string; enabled?: boolean }[];
    body: string;
  },
  vars: Variables,
): Interpolated {
  const issues: InterpolationIssue[] = [];
  const seenMissing = new Set<string>();
  const noteMissing = (names: string[], empties: string[]) => {
    for (const name of names) {
      if (seenMissing.has(name)) continue;
      seenMissing.add(name);
      issues.push({ kind: "missing", name });
    }
    for (const name of empties) {
      if (seenMissing.has(name)) continue;
      seenMissing.add(name);
      issues.push({ kind: "empty", name });
    }
  };

  const urlResult = substitute(request.url, vars);
  noteMissing(urlResult.missing, urlResult.empty);
  const url = urlResult.text;

  const scheme = schemeOf(url);
  if (scheme !== null && !ALLOWED_SCHEMES.includes(scheme)) {
    issues.push({ kind: "scheme", scheme });
  }

  const headers: { name: string; value: string }[] = [];
  for (const header of request.headers) {
    if (header.enabled === false) continue;
    if (header.name.trim() === "") continue;
    const nameResult = substitute(header.name, vars);
    const valueResult = substitute(header.value, vars);
    noteMissing([...nameResult.missing, ...valueResult.missing], [...nameResult.empty, ...valueResult.empty]);
    if (hasCrlf(nameResult.text) || hasCrlf(valueResult.text)) {
      issues.push({ kind: "crlf", where: nameResult.text.trim() || "a header" });
      continue;
    }
    headers.push({ name: nameResult.text.trim(), value: valueResult.text });
  }

  const bodyResult = substitute(request.body, vars);
  noteMissing(bodyResult.missing, bodyResult.empty);

  return { url, headers, body: bodyResult.text, issues };
}

export function schemeOf(url: string): string | null {
  const match = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(url.trim());
  return match ? `${match[1].toLowerCase()}:` : null;
}

function hasCrlf(text: string): boolean {
  return /[\r\n]/.test(text);
}

export function blocksSend(issues: InterpolationIssue[]): boolean {
  return issues.some((issue) => issue.kind === "scheme" || issue.kind === "crlf");
}

export function describeIssues(issues: InterpolationIssue[]): string {
  const parts: string[] = [];
  const missing = issues.filter((i) => i.kind === "missing").map((i) => i.name);
  const empty = issues.filter((i) => i.kind === "empty").map((i) => i.name);
  const scheme = issues.find((i) => i.kind === "scheme");
  const crlf = issues.find((i) => i.kind === "crlf");

  if (scheme && scheme.kind === "scheme") {
    parts.push(`A variable turned this into a ${scheme.scheme} URL. Only http and https can be sent.`);
  }
  if (crlf && crlf.kind === "crlf") {
    parts.push(`A variable put a line break into the header “${crlf.where}”, which is not allowed.`);
  }
  if (missing.length > 0) {
    parts.push(
      `${missing.length === 1 ? "Variable" : "Variables"} with no value in this environment: ${missing.join(", ")}.`,
    );
  }
  if (empty.length > 0) {
    parts.push(`Set but empty: ${empty.join(", ")}.`);
  }
  return parts.join(" ");
}
