import { expect, type Locator, type Page } from "@playwright/test";
import { openFile, openFromStart, settle } from "./desktop.ts";

export type Screen = {
  name: string;
  drawn: boolean;
  open: (page: Page, phone: boolean) => Promise<Locator>;
  vendor?: string;
  only?: "desktop" | "phone";
  noAppStops?: string;
};

const docs = (page: Page) => openFile(page, "test.docx");
const sheets = (page: Page) => openFile(page, "calc-30k.xlsx");
const slides = (page: Page) => openFile(page, "anim.pptx");
const pdf = async (page: Page) => {
  const win = await openFile(page, "fontconfig-user.pdf");
  await expect(win.getByRole("region", { name: "Document pages" })).toBeVisible();
  return win;
};
const cad = async (page: Page) => {
  const win = await openFile(page, "apartment.dxf");
  await expect(win.getByTestId("cad-viewport")).toBeVisible();
  return win;
};

async function press(win: Locator, name: string | RegExp): Promise<void> {
  const byName = win.getByRole("button", { name, exact: typeof name === "string" });
  const control = typeof name === "string" ? byName.or(win.locator(`button[title="${name}"]`)) : byName;
  await control.locator("visible=true").first().click();
}

async function pdfTab(page: Page, phone: boolean, tab: string): Promise<Locator> {
  const win = await pdf(page);
  if (phone) await press(win, "Pages");
  await page.getByRole("tab", { name: tab }).locator("visible=true").first().click();
  await settle(page);
  return win;
}

async function rest(page: Page, request: boolean): Promise<Locator> {
  const win = await openFromStart(page, "REST Client", /REST/);
  if (request) await press(win, /^Request/);
  return win;
}

const DOCS_VENDOR = ".superdoc, [id^='docs-toolbar-'], .ProseMirror";
const SHEETS_VENDOR = "[class*='univer']";

export const SCREENS: Screen[] = [
  { name: "docs", drawn: true, open: docs, vendor: DOCS_VENDOR },
  {
    name: "sheets",
    drawn: true,
    open: sheets,
    vendor: SHEETS_VENDOR,
    noAppStops: "the app bar holds only Save, disabled on an untouched workbook; Univer draws the rest",
  },
  { name: "slides", drawn: true, open: slides },
  {
    name: "slides-open",
    drawn: true,
    open: async (page, phone) => {
      const win = await slides(page);
      await press(win, phone ? "Insert" : "Show format panel");
      await settle(page);
      return win;
    },
  },
  { name: "pdf", drawn: true, open: pdf },
  {
    name: "slides-maximized",
    drawn: true,
    only: "desktop",
    open: async (page) => {
      const win = await slides(page);
      await win.locator("button[title='Maximize']").first().click();
      await settle(page);
      await press(win, "Show format panel");
      await settle(page);
      return win;
    },
  },

  {
    name: "slides-notes",
    drawn: false,
    open: async (page) => {
      const win = await slides(page);
      await press(win, "Speaker notes");
      await settle(page);
      return win;
    },
  },
  {
    name: "slides-presenter",
    drawn: false,
    open: async (page) => {
      const win = await slides(page);
      await press(win, /^Present/);
      await settle(page, 1000);
      return win;
    },
  },
  { name: "pdf-empty", drawn: false, open: (page) => openFromStart(page, "PDF", "PDF") },
  {
    name: "pdf-annotate",
    drawn: false,
    open: async (page) => {
      const win = await pdf(page);
      await press(win, "Annotate");
      await settle(page);
      return win;
    },
  },
  { name: "pdf-outline", drawn: false, open: (page, phone) => pdfTab(page, phone, "Outline") },
  { name: "pdf-forms", drawn: false, open: (page, phone) => pdfTab(page, phone, "Forms") },
  {
    name: "pdf-signature",
    drawn: false,
    open: async (page) => {
      const win = await pdf(page);
      await press(win, "Sign");
      await expect(page.getByRole("dialog")).toBeVisible();
      await settle(page);
      return win;
    },
  },
  {
    name: "pdf-organize",
    drawn: false,
    open: async (page) => {
      const win = await pdf(page);
      await press(win, "Organize");
      await expect(win.locator("[data-slot='organize-view']")).toBeVisible();
      await settle(page, 1200);
      return win;
    },
  },
  {
    name: "docs-find",
    drawn: false,
    vendor: DOCS_VENDOR,
    open: async (page) => {
      const win = await docs(page);
      await settle(page, 1500);
      await page.keyboard.press("Control+f");
      await expect(
        win.getByRole("searchbox", { name: "Find in document" }).or(win.getByLabel("Find in document").first()),
      ).toBeVisible();
      return win;
    },
  },
  { name: "cad", drawn: false, open: cad },
  {
    name: "cad-more",
    drawn: false,
    only: "phone",
    open: async (page) => {
      const win = await cad(page);
      await press(win, "More");
      await expect(page.getByRole("menu", { name: "More" })).toBeVisible();
      return win;
    },
  },
  {
    name: "cad-layers",
    drawn: false,
    open: async (page) => {
      const win = await cad(page);
      await press(win, "Layers (LA)");
      await expect(page.getByRole("dialog")).toBeVisible();
      return win;
    },
  },
  { name: "todo", drawn: false, open: (page) => openFromStart(page, "Todo", "Todo") },
  { name: "bookmarks", drawn: false, open: (page) => openFromStart(page, "Bookmarks", "Bookmarks") },
  {
    name: "git",
    drawn: false,
    open: async (page) => {
      const win = await openFromStart(page, "Git", /Git/);
      await press(win, /^walk\/repo/);
      await settle(page, 1200);
      return win;
    },
  },
  {
    name: "git-diff",
    drawn: false,
    open: async (page) => {
      const win = await openFromStart(page, "Git", /Git/);
      await press(win, /^walk\/repo/);
      await settle(page, 1200);
      await win.getByText("f.txt", { exact: true }).first().click();
      await settle(page, 800);
      return win;
    },
  },
  { name: "rest", drawn: false, open: (page) => rest(page, false) },
  { name: "rest-request", drawn: false, only: "phone", open: (page) => rest(page, true) },
  ...(
    [
      ["rest-auth", "Add an Authorization header"],
      ["rest-environments", "Edit environments"],
      ["rest-curl", "Import a curl command"],
    ] as const
  ).map(([name, button]): Screen => ({
    name,
    drawn: false,
    open: async (page, phone) => {
      const win = await rest(page, phone);
      await press(win, button);
      await expect(page.getByRole("dialog")).toBeVisible();
      return win;
    },
  })),
];

export function screens(filter: (s: Screen) => boolean = () => true): Screen[] {
  const only = process.env.SCREENS?.split(",");
  return SCREENS.filter((s) => (!only || only.includes(s.name)) && filter(s));
}
