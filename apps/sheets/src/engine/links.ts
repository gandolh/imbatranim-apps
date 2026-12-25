import type { ICellData } from "@univerjs/presets";
import { cellsIn, hasContent, type Rows } from "./arrays";
import { parseRange } from "./extent";
import { attribute, relationshipsPart, sheetParts, type LinkParts } from "./xlsxScan";

export type CellLink = { address?: string; place?: string; tip?: string };
export type LinkedCell = { ref: string; link: CellLink };

// Excel offers to repair a sheet with more.
const MOST_LINKS = 65_530;
const RELATIONSHIPS = "http://schemas.openxmlformats.org/package/2006/relationships";
const HYPERLINK = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink";

// The format's order of a sheet's elements. Excel refuses a file that has them in another one.
const AFTER_HYPERLINKS =
  /<(?:printOptions|pageMargins|pageSetup|headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|legacyDrawingHF|drawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b|<\/worksheet>/;

const NOT_IN_XML = /(?![\t\n\r])[\p{Cc}\p{Cs}\uFFFE\uFFFF]/u;

function tags(xml: string, name: string): string[] {
  return [...xml.matchAll(new RegExp(`<${name}\\s(?:"[^"]*"|[^">])*>`, "g"))].map(([tag]) => tag);
}

function readable(text: string | undefined): string | undefined {
  return text && !NOT_IN_XML.test(text) ? text : undefined;
}

// Says whether a save keeps every link. It writes one on each cell with a value, and none on another cell.
export function attachLinks(cells: Rows<ICellData>, { hyperlinks, relationships }: LinkParts): boolean {
  const addresses = new Map(
    tags(relationships, "Relationship").map((tag) => [attribute(tag, "Id"), attribute(tag, "Target")]),
  );
  const attached: { link: CellLink; linked: ICellData[] }[] = [];
  let isEachReadable = true;
  for (const tag of tags(hyperlinks, "hyperlink")) {
    const range = parseRange(attribute(tag, "ref") ?? "");
    const target = addresses.get(attribute(tag, "r:id"));
    const location = attribute(tag, "location");
    const address = readable(target);
    const place = readable(location);
    const tip = readable(attribute(tag, "tooltip"));
    if ((target && !address) || (location && !place)) isEachReadable = false;
    if (!range || (!address && !place)) {
      isEachReadable = false;
      continue;
    }
    const link: CellLink = { ...(address && { address }), ...(place && { place }), ...(tip && { tip }) };
    const linked = [...cellsIn(cells, range)].map(({ cell }) => cell);
    for (const cell of linked) cell.custom = { ...cell.custom, link };
    attached.push({ link, linked: linked.filter(hasContent) });
  }
  const isEachOnItsCells = attached.every(
    ({ link, linked }) => linked.length > 0 && linked.every((cell) => cell.custom?.link === link),
  );
  return isEachReadable && isEachOnItsCells && attached.flatMap(({ linked }) => linked).length <= MOST_LINKS;
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

function escaped(text: string): string {
  return text.replace(/[&<>"'\t\n\r]/g, (sign) => ESCAPES[sign] ?? `&#${sign.charCodeAt(0)};`);
}

function tagOf(name: string, attributes: Record<string, string | undefined>): string {
  const written = Object.entries(attributes).map(([key, value]) => (value ? ` ${key}="${escaped(value)}"` : ""));
  return `<${name}${written.join("")}/>`;
}

export function withHyperlinks(sheetXml: string, hyperlinks: string): string {
  return sheetXml.replace(AFTER_HYPERLINKS, (next) => hyperlinks + next);
}

function withRelationships(xml: string | undefined, added: string): string {
  if (xml) return xml.replace("</Relationships>", () => `${added}</Relationships>`);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${RELATIONSHIPS}">${added}</Relationships>`;
}

export async function writeLinks(file: ArrayBuffer, links: ReadonlyMap<string, LinkedCell[]>): Promise<ArrayBuffer> {
  if (links.size === 0) return file;
  const { unzipSync, zipSync, strFromU8, strToU8 } = await import("fflate");
  const files = unzipSync(new Uint8Array(file));
  const text = (name: string) => files[name] && strFromU8(files[name]);
  const parts = sheetParts(text);

  for (const [sheet, cells] of links) {
    const part = parts.get(sheet);
    const xml = part && text(part);
    if (!xml) continue;
    const ids = new Map<string, string>();
    const idOf = (address: string) => {
      const id = ids.get(address) ?? `rIdLink${ids.size + 1}`;
      ids.set(address, id);
      return id;
    };
    const hyperlinks = cells
      .slice(0, MOST_LINKS)
      .map(({ ref, link: { address, place, tip } }) =>
        tagOf("hyperlink", { ref, "r:id": address && idOf(address), location: place, tooltip: tip }),
      );
    files[part] = strToU8(withHyperlinks(xml, `<hyperlinks>${hyperlinks.join("")}</hyperlinks>`));
    if (ids.size === 0) continue;
    const added = [...ids].map(([address, id]) =>
      tagOf("Relationship", { Id: id, Type: HYPERLINK, Target: address, TargetMode: "External" }),
    );
    const relationships = relationshipsPart(part);
    files[relationships] = strToU8(withRelationships(text(relationships), added.join("")));
  }

  const zipped = zipSync(files);
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}
