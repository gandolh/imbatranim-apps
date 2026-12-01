export type Counts = {
  words: number;
  characters: number;
  charactersNoSpaces: number;
};

const WORDISH = /[\p{L}\p{N}]/u;

export function countText(text: string): Counts {
  const normalized = text ?? "";
  const tokens = normalized.split(/\s+/).filter((t) => t !== "");
  return {
    words: tokens.filter((t) => WORDISH.test(t)).length,
    characters: [...normalized].length,
    charactersNoSpaces: [...normalized.replace(/\s/g, "")].length,
  };
}

export function htmlToText(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html
      .replace(/<\/(p|div|h[1-6]|li|tr|br)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const el of doc.body.querySelectorAll("p, div, h1, h2, h3, h4, h5, h6, li, tr, br")) {
    el.after(doc.createTextNode("\n"));
  }
  return doc.body.textContent ?? "";
}
