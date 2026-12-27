import type { IWorksheetData } from "@univerjs/presets";
import { movedRanges, placeRanges, readRange, relativeName, type MovingRange } from "./movingRanges";
import { elementsNamed, type Elements } from "./sheetElements";
import { attribute, escaped } from "./xlsxScan";

// The cells that some people may edit in a locked sheet: the file's element, and where its cells are now.
type EditableRange = { element: string; ranges?: MovingRange[] };
type LockMarks = { lock?: string; editableRanges?: EditableRange[] };

const CELLS = /(\ssqref=)"[^"]*"/;

// Sheets doesn't act on a lock. It keeps it, with its password, for the programs that do.
export function placeLock(sheet: Partial<IWorksheetData>, { sheetProtection, protectedRanges = "" }: Elements): void {
  const editableRanges = elementsNamed(protectedRanges, "protectedRange").map((element, i): EditableRange => {
    const ranges = (attribute(element, "sqref") ?? "").split(/\s+/).map(readRange);
    const isRead = ranges.every((range) => range !== undefined);
    return isRead ? { element, ranges: placeRanges(sheet, `editable${i}`, ranges) } : { element };
  });
  const marks: LockMarks = {
    ...(sheetProtection && { lock: sheetProtection }),
    ...(editableRanges.length > 0 && { editableRanges }),
  };
  sheet.custom = { ...sheet.custom, ...marks };
}

export function lockElements(sheet: Partial<IWorksheetData>): Elements {
  const { lock, editableRanges = [] }: LockMarks = sheet.custom ?? {};
  const written = editableRanges.flatMap(({ element, ranges }, i) => {
    if (!ranges) return [element];
    const cells = movedRanges(sheet, `editable${i}`, ranges).map(relativeName).join(" ");
    return cells ? [element.replace(CELLS, (_all, name: string) => `${name}"${escaped(cells)}"`)] : [];
  });
  return {
    ...(lock && { sheetProtection: lock }),
    ...(written.length > 0 && { protectedRanges: `<protectedRanges>${written.join("")}</protectedRanges>` }),
  };
}
