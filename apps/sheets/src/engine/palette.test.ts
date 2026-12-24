import { describe, expect, it } from "vitest";
import { readPalette } from "./palette";

const slot = (name: string, color: string) => `<a:${name}>${color}</a:${name}>`;
const srgb = (hex: string) => `<a:srgbClr val="${hex}"/>`;
const OWN_THEME = `<a:theme><a:themeElements><a:clrScheme name="Own">
  ${slot("dk1", '<a:sysClr val="windowText" lastClr="111111"/>')}${slot("lt1", '<a:sysClr lastClr="FAFAFA" val="window"/>')}
  ${slot("dk2", srgb("44546A"))}${slot("lt2", srgb("E7E6E6"))}
  ${slot("accent1", srgb("5B9BD5"))}${slot("accent2", srgb("ed7d31"))}${slot("accent3", srgb("A5A5A5"))}
  ${slot("accent4", srgb("FFC000"))}${slot("accent5", srgb("4472C4"))}${slot("accent6", '<a:prstClr val="lime"/>')}
  ${slot("hlink", srgb("0563C1"))}${slot("folHlink", srgb("954F72"))}
</a:clrScheme></a:themeElements></a:theme>`;

describe("a colour of the theme", () => {
  it("is counted in Excel's order, with the light ones before the dark ones", () => {
    const hex = readPalette({ theme: OWN_THEME });
    expect([0, 1, 2, 3, 4, 5, 7, 8, 10, 11].map((theme) => hex({ theme }))).toEqual([
      "#FAFAFA",
      "#111111",
      "#E7E6E6",
      "#44546A",
      "#5B9BD5",
      "#ED7D31",
      "#FFC000",
      "#4472C4",
      "#0563C1",
      "#954F72",
    ]);
  });

  it("is one of the usual theme when the file has none", () => {
    const hex = readPalette();
    expect([0, 1, 2, 3, 4, 9].map((theme) => hex({ theme }))).toEqual([
      "#FFFFFF",
      "#000000",
      "#EEECE1",
      "#1F497D",
      "#4F81BD",
      "#F79646",
    ]);
  });

  it.each([
    [4, 0.7999816888943144, "#DCE6F1"],
    [4, 0.5999938962981048, "#B8CCE4"],
    [4, 0.3999755851924192, "#95B3D7"],
    [4, -0.249977111117893, "#366092"],
    [4, -0.499984740745262, "#244062"],
    [5, -0.249977111117893, "#963634"],
    [0, -0.1499984740745262, "#D9D9D9"],
    [1, 0.499984740745262, "#7F7F7F"],
    [4, 0, "#4F81BD"],
  ])("%i with the tint %d is what Excel's palette shows, %s", (theme, tint, expected) => {
    expect(readPalette()({ theme, tint })).toBe(expected);
  });

  it.each([
    [4, 0.7999816888943144, "#DDEBF7"],
    [4, -0.249977111117893, "#2F75B5"],
    [5, -0.249977111117893, "#C65911"],
  ])("%i of a file's own theme with the tint %d is %s", (theme, tint, expected) => {
    expect(readPalette({ theme: OWN_THEME })({ theme, tint })).toBe(expected);
  });

  it("is left out when it can't be found", () => {
    const hex = readPalette({ theme: OWN_THEME });
    expect(hex({ theme: 9 })).toBeUndefined();
    expect(hex({ theme: 12 })).toBeUndefined();
    expect(hex(undefined)).toBeUndefined();
    expect(hex({})).toBeUndefined();
  });
});

describe("a numbered colour", () => {
  it("is one of the file format's own list", () => {
    const hex = readPalette();
    expect([0, 8, 13, 22, 47, 63].map((indexed) => hex({ indexed }))).toEqual([
      "#000000",
      "#000000",
      "#FFFF00",
      "#C0C0C0",
      "#FFCC99",
      "#333333",
    ]);
  });

  it("stays unsaid when it means automatic", () => {
    expect(readPalette()({ indexed: 64 })).toBeUndefined();
    expect(readPalette()({ indexed: 65 })).toBeUndefined();
  });

  it("comes from the file's own list when it has one", () => {
    const styles =
      '<styleSheet><colors><indexedColors><rgbColor rgb="00102030"/><rgbColor rgb="ff405060"/></indexedColors>' +
      '<mruColors><color rgb="FF999999"/></mruColors></colors></styleSheet>';
    const hex = readPalette({ styles });
    expect([0, 1, 2].map((indexed) => hex({ indexed }))).toEqual(["#102030", "#405060", "#FF0000"]);
  });
});

describe("a colour written out", () => {
  it("is taken as it is, without its transparency", () => {
    expect(readPalette()({ argb: "80abcdef" })).toBe("#ABCDEF");
  });
});
