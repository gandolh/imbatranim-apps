const MOST_SIGNS = 31;
const RESERVED = "history";
const FORBIDDEN = /[:\\/?*[\]]/g;
const OUTER_APOSTROPHES = /^'+|'+$/g;
const HALF_A_SIGN = /[\uD800-\uDBFF]$/;

// The new name of each sheet that got one, by the old name in lower case: Excel doesn't tell capitals apart.
export type RenamedSheets = ReadonlyMap<string, string>;

const key = (name: string) => name.toLowerCase();

function cut(name: string, most: number): string {
  return name.length > most ? name.slice(0, most).replace(HALF_A_SIGN, "").replace(OUTER_APOSTROPHES, "") : name;
}

function allowed(name: string): string {
  return cut(name.replace(FORBIDDEN, "_").replace(OUTER_APOSTROPHES, ""), MOST_SIGNS) || "Sheet";
}

function numbered(name: string, taken: ReadonlySet<string>): string {
  for (let n = 2; ; n++) {
    const end = ` ${n}`;
    const free = cut(name, MOST_SIGNS - end.length).trimEnd() + end;
    if (!taken.has(key(free))) return free;
  }
}

export function sheetNames(names: string[]): { names: string[]; renamed: RenamedSheets } {
  const taken = new Set([RESERVED]);
  const take = (name: string) => {
    taken.add(key(name));
    return name;
  };
  const kept = names.map((name) => (allowed(name) === name && !taken.has(key(name)) ? take(name) : undefined));
  const given = names.map((old, i) => {
    const name = allowed(old);
    return kept[i] ?? take(taken.has(key(name)) ? numbered(name, taken) : name);
  });

  // Of two sheets with the same old name a formula means the first.
  const renamed = new Map<string, string>();
  for (const [i, old] of names.entries()) if (!renamed.has(key(old))) renamed.set(key(old), given[i]);
  for (const name of kept) if (name) renamed.delete(key(name));
  return { names: given, renamed };
}

// Quoted text, a table's column and a sheet of another workbook are matched whole, so that no name is looked for in them.
const SHEET_IN_FORMULA =
  /"(?:[^"]|"")*"|'((?:[^']|'')+)'!|\[(?:'.|[^[\]']|\[(?:'.|[^[\]'])*\])*\](?:[\p{L}\p{M}\p{N}_.:]+!)?|(?<![\p{L}\p{M}\p{N}_.])([\p{L}_][\p{L}\p{M}\p{N}_.]*(?::[\p{L}_][\p{L}\p{M}\p{N}_.]*)?)!/gu;

const PLACE = /^(#?)(.+)(![^!]*)$/s;

function unquoted(name: string): string {
  return name.replace(/^'(.*)'$/s, "$1").replace(/''/g, "'");
}

export function quoted(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function newName(name: string, renamed: RenamedSheets): string | undefined {
  const whole = renamed.get(key(name));
  if (whole || name.includes("[")) return whole;
  // A sum over several sheets names the first and the last.
  const both = name
    .split(":")
    .map((one) => renamed.get(key(one)) ?? one)
    .join(":");
  return both === name ? undefined : both;
}

export function renameInFormula(formula: string, renamed: RenamedSheets): string {
  if (renamed.size === 0) return formula;
  return formula.replace(SHEET_IN_FORMULA, (match, inQuotes?: string, plain?: string) => {
    const old = plain ?? inQuotes?.replace(/''/g, "'");
    const name = old && newName(old, renamed);
    return name ? `${quoted(name)}!` : match;
  });
}

export function renameInLink<Link extends { address?: string; place?: string }>(
  link: Link,
  renamed: RenamedSheets,
): Link {
  const { address, place } = link;
  if (renamed.size === 0 || (address && !address.startsWith("#"))) return link;
  const follow = (text: string) =>
    text.replace(PLACE, (match, sign: string, old: string, cell: string) => {
      const name = newName(unquoted(old), renamed);
      return name ? sign + quoted(name) + cell : match;
    });
  return { ...link, ...(address && { address: follow(address) }), ...(place && { place: follow(place) }) };
}
