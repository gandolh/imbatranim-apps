export type Elements = Readonly<Record<string, string>>;

// The format's order of a sheet's elements. Excel refuses a file that has them in another one.
const SHEET_ORDER = [
  ...["sheetPr", "dimension", "sheetViews", "sheetFormatPr", "cols", "sheetData", "sheetCalcPr", "sheetProtection"],
  ...["protectedRanges", "scenarios", "autoFilter", "sortState", "dataConsolidate", "customSheetViews", "mergeCells"],
  ...["phoneticPr", "conditionalFormatting", "dataValidations", "hyperlinks", "printOptions", "pageMargins"],
  ...["pageSetup", "headerFooter", "rowBreaks", "colBreaks", "customProperties", "cellWatches", "ignoredErrors"],
  ...["smartTags", "drawing", "legacyDrawing", "legacyDrawingHF", "drawingHF", "picture", "oleObjects", "controls"],
  ...["webPublishItems", "tableParts", "extLst"],
];

const WORKBOOK_ORDER = [
  ...["fileVersion", "fileSharing", "workbookPr", "workbookProtection", "bookViews", "sheets", "functionGroups"],
  ...["externalReferences", "definedNames", "calcPr", "oleSize", "customWorkbookViews", "pivotCaches", "smartTagPr"],
  ...["smartTagTypes", "webPublishing", "fileRecoveryPr", "webPublishObjects", "extLst"],
];

// Somebody's saved view of the sheet has margins, headers and breaks of its own, by the same names.
const SAVED_VIEWS = /<customSheetViews[\s>][\s\S]*?<\/customSheetViews>/;
const END_OF_CELLS = "</sheetData>";
const TAG = /<(?:"[^"]*"|'[^']*'|[^>"'])*>/g;
const ATTRIBUTE = /\s([\w.:-]+)=(?:"[^"]*"|'[^']*')/g;

function whole(name: string, flags = ""): RegExp {
  return new RegExp(`<${name}(?=[\\s/>])(?:"[^"]*"|'[^']*'|[^>"'/])*(?:/>|>[\\s\\S]*?</${name}\\s*>)`, flags);
}

export function elementsNamed(xml: string, name: string): string[] {
  return xml.match(whole(name, "g")) ?? [];
}

// The saved sheet declares no names but the format's own, and has none of the parts that an `r:id` points at.
function onItsOwn(element: string): string {
  return element.replace(TAG, (tag) =>
    tag.replace(ATTRIBUTE, (said, name: string) => (name.includes(":") && !name.startsWith("xml:") ? "" : said)),
  );
}

// Those of the elements after the cells that the sheet has, as they stand in the file.
export function elementsIn(sheetXml: string, names: readonly string[]): Elements {
  const xml = sheetXml.slice(sheetXml.lastIndexOf(END_OF_CELLS) + 1).replace(SAVED_VIEWS, "");
  const found = names.flatMap((name) => {
    const element = whole(name).exec(xml)?.[0];
    return element ? [[name, onItsOwn(element)]] : [];
  });
  return Object.fromEntries(found) as Elements;
}

export function withElement(xml: string, name: string, element: string): string {
  const own = whole(name);
  if (own.test(xml)) return xml.replace(own, () => element);
  const order = SHEET_ORDER.includes(name) ? SHEET_ORDER : WORKBOOK_ORDER;
  const later = order.slice(order.indexOf(name) + 1).join("|");
  return xml.replace(new RegExp(`<(?:${later})(?=[\\s/>])|</(?:worksheet|workbook)>`), (next) => element + next);
}

// ExcelJS writes how the pages fit before the side of the summaries, and Excel refuses that.
const FIT_BEFORE_OUTLINE = /(<pageSetUpPr\b[^>]*>)(<outlinePr\b[^>]*>)/;

export function withElements(sheetXml: string, elements: Elements): string {
  const xml = Object.entries(elements).reduce(
    (written, [name, element]) => withElement(written, name, element),
    sheetXml,
  );
  return xml.replace(FIT_BEFORE_OUTLINE, "$2$1");
}
