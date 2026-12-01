import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

export const APPEARANCE_KEY = "imbatranimos:appearance";

export type Look = { theme: "apricot" | "classic"; mode: "light" | "dark" };

export const LOOKS = {
  light: { theme: "apricot", mode: "light" },
  dark: { theme: "apricot", mode: "dark" },
  "classic-light": { theme: "classic", mode: "light" },
  "classic-dark": { theme: "classic", mode: "dark" },
} satisfies Record<string, Look>;

export async function setLook(api: APIRequestContext, look: Look): Promise<void> {
  const state = {
    theme: look.theme,
    mode: look.mode,
    modePreference: look.mode,
    accents: { apricot: "apricot", classic: "crimson" },
  };
  const res = await api.put("/api/prefs", {
    data: { entries: [{ key: APPEARANCE_KEY, value: JSON.stringify({ state, version: 1 }) }] },
  });
  expect(res.ok(), "the appearance was saved").toBe(true);
}

export async function openDesktop(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.getByTestId("taskbar")).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

export async function closeWindows(page: Page): Promise<void> {
  for (const close of await page.locator("[data-window-id] button[title='Close']").all()) {
    if (await close.isVisible()) await close.dispatchEvent("click");
  }
}

export async function openFromStart(page: Page, query: string, title: string | RegExp = query): Promise<Locator> {
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const menu = page.getByRole("menu", { name: "Start menu" });
  await expect(menu).toBeVisible();
  await menu.getByRole("searchbox", { name: "Search apps and files" }).fill(query);
  await expect(menu.getByRole("menuitem").first()).toBeVisible();
  await page.keyboard.press("Enter");
  const win = page.locator("[data-window-id]").filter({ hasText: title }).last();
  await expect(win).toBeVisible({ timeout: 30_000 });
  await expect(win.getByText("Loading…")).toHaveCount(0, { timeout: 30_000 });
  return win;
}

export async function settle(page: Page, ms = 600): Promise<void> {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(ms);
}

export async function focusRing(page: Page): Promise<{ width: number; contrast: number; label: string }> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { width: 0, contrast: 0, label: "(nothing)" };
    const label = (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName).trim().slice(0, 40);
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgba = (c: string): [number, number, number, number] => {
      if (!ctx || !c || c === "transparent") return [0, 0, 0, 0];
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(0,0,0,0)";
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const COLOR = /(?:rgba?|oklab|oklch|lab|lch|hsla?|color)\([^)]*\)|#[0-9a-f]{3,8}/i;
    const shadowRing = (boxShadow: string) => {
      let best: { width: number; color: string; inset: boolean } | null = null;
      for (const shadow of boxShadow.split(/,(?![^(]*\))/)) {
        const color = COLOR.exec(shadow)?.[0];
        const px = [...shadow.replace(COLOR, "").matchAll(/(-?[\d.]+)px/g)].map((m) => Number(m[1]));
        if (color && px.length >= 4 && px[2] === 0 && px[3] > 0 && rgba(color)[3] > 0) {
          if (!best || px[3] > best.width) best = { width: px[3], color, inset: shadow.includes("inset") };
        }
      }
      return best;
    };
    const cs = getComputedStyle(el);
    let ring = shadowRing(cs.boxShadow);
    if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > (ring?.width ?? 0)) {
      ring = { width: parseFloat(cs.outlineWidth), color: cs.outlineColor, inset: parseFloat(cs.outlineOffset) < 0 };
    }
    let host: HTMLElement = el;
    for (let n = el.parentElement, i = 0; n && i < 3 && (!ring || ring.width < 2); n = n.parentElement, i++) {
      const up = shadowRing(getComputedStyle(n).boxShadow);
      if (up && up.width > (ring?.width ?? 0)) {
        ring = up;
        host = n;
      }
    }
    if (!ring || ring.width < 2) {
      for (let n = el.nextElementSibling as HTMLElement | null; n; n = n.nextElementSibling as HTMLElement | null) {
        const layer = n.getAttribute("aria-hidden") === "true" ? shadowRing(getComputedStyle(n).boxShadow) : null;
        if (layer && layer.width > (ring?.width ?? 0)) {
          ring = layer;
          host = n;
        }
      }
    }
    if (!ring) return { width: 0, contrast: 0, label };
    const layers: [number, number, number, number][] = [];
    for (let n: HTMLElement | null = ring.inset ? host : host.parentElement; n; n = n.parentElement) {
      const bg = rgba(getComputedStyle(n).backgroundColor);
      if (bg[3] > 0) layers.push(bg);
      if (bg[3] >= 1) break;
    }
    const over = (top: [number, number, number, number], under: [number, number, number]): [number, number, number] => [
      top[0] * top[3] + under[0] * (1 - top[3]),
      top[1] * top[3] + under[1] * (1 - top[3]),
      top[2] * top[3] + under[2] * (1 - top[3]),
    ];
    let surface: [number, number, number] = [255, 255, 255];
    for (const layer of layers.reverse()) surface = over(layer, surface);
    const lum = ([r, g, b]: number[]) => {
      const c = [r, g, b].map((v) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const [hi, lo] = [lum(over(rgba(ring.color), surface)), lum(surface)].sort((x, y) => y - x);
    return { width: ring.width, contrast: (hi + 0.05) / (lo + 0.05), label };
  });
}

export async function openFile(page: Page, name: string): Promise<Locator> {
  const files = await openFromStart(page, name, "File Manager");
  await files.getByText(name, { exact: true }).first().dblclick();
  const win = page
    .locator("[data-window-id]")
    .filter({ has: page.getByText(name, { exact: true }) })
    .filter({ hasNotText: "File Manager" })
    .last();
  await expect(win).toBeVisible({ timeout: 30_000 });
  await expect(win.getByText("Loading…")).toHaveCount(0, { timeout: 30_000 });
  await files.locator("button[title='Close']").first().dispatchEvent("click");
  return win;
}

export async function expectLook(page: Page, look: Look): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-os-theme", look.theme);
  await expect(page.locator("html")).toHaveAttribute("data-theme", look.mode);
}

export type FocusStop = { label: string; width: number; contrast: number; part: "app" | "vendor" | "os" };

export async function walkFocus(page: Page, win: Locator, vendor?: string, max = 80): Promise<FocusStop[]> {
  const stops: FocusStop[] = [];
  const seen = new Set<string>();
  let jumped = false;
  const close = win.locator("button[title='Close']").first();
  if (await close.count()) await close.evaluate((el) => (el as HTMLElement).focus({ focusVisible: true }));
  else {
    await page.keyboard.press("Shift");
    await win.evaluate((r) =>
      r
        .querySelector<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1']):not([data-base-ui-focus-guard])",
        )
        ?.focus({ focusVisible: true }),
    );
    jumped = true;
  }
  for (let i = 0; i < max; i++) {
    const before = jumped
      ? null
      : await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.walk);
    if (!jumped) await page.keyboard.press("Tab");
    jumped = false;
    if (!(await win.isVisible())) break;
    const where = await win
      .evaluate(
        (w, sel) => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || !w.contains(el)) return { inside: false, key: "", vendor: false, os: false, editor: false };
          return {
            inside: true,
            key: (el.dataset.walk ??= String(document.querySelectorAll("[data-walk]").length + 1)),
            vendor: !!(sel && el.closest(sel)),
            os:
              !!el.closest("[data-window-titlebar], [data-window-chrome]") ||
              el.matches(
                "button[title='Close'], button[title='Minimize'], button[title='Maximize'], button[title='Restore'], [role='dialog'] button[aria-label='Close']",
              ),
            editor: el.isContentEditable || el.getAttribute("role") === "application",
          };
        },
        vendor ?? null,
        { timeout: 5_000 },
      )
      .catch(() => ({ inside: false, key: "", vendor: false, os: false, editor: false }));
    if (!where.inside) break;
    const stuck = where.key === before;
    if (!stuck && seen.has(where.key)) break;
    seen.add(where.key);
    if (!stuck) stops.push({ ...(await focusRing(page)), part: where.vendor ? "vendor" : where.os ? "os" : "app" });
    if (where.vendor || where.editor || stuck) {
      const moved = await win
        .evaluate(
          (w, sel) => {
            const cur = document.activeElement as HTMLElement;
            const root = (sel && cur.closest(sel)) || cur;
            const all = [
              ...w.querySelectorAll<HTMLElement>(
                "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1']):not([data-base-ui-focus-guard])",
              ),
            ].filter(
              (e) =>
                e.getClientRects().length > 0 &&
                (root === cur || !root.contains(e)) &&
                e !== cur &&
                !(sel && e.closest(sel)),
            );
            for (const next of all.filter((e) => root.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)) {
              next.focus({ focusVisible: true });
              if (document.activeElement === next) return true;
            }
            return false;
          },
          vendor ?? null,
          { timeout: 5_000 },
        )
        .catch(() => false);
      if (!moved) break;
      jumped = true;
    }
  }
  return stops;
}

export async function recordMotion(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen = new Map<string, string>();
    (window as unknown as { __motion: Map<string, string> }).__motion = seen;
    const tick = () => {
      for (const a of document.getAnimations()) {
        if (a.playState !== "running") continue;
        const effect = a.effect as KeyframeEffect | null;
        const target = effect?.target as HTMLElement | null;
        const name = (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? a.constructor.name;
        const where = target
          ? `${target.closest("[data-window-id]")?.getAttribute("data-app-id") ?? "desktop"} ${target.tagName.toLowerCase()}.${String((target as Element).getAttribute("class") ?? "").slice(0, 300)}`
          : "?";
        seen.set(`${name} ${where}`, where);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export async function motionSeen(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window as unknown as { __motion: Map<string, string> }).__motion.keys()]);
}

export async function motionReset(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { __motion: Map<string, string> }).__motion.clear());
}

export async function phoneFit(win: Locator) {
  return win.evaluate((w) => {
    const iw = window.innerWidth;
    const bar = document.querySelector("[data-testid='taskbar']")?.getBoundingClientRect();
    const r = w.getBoundingClientRect();
    const out: string[] = [];
    for (const el of w.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href], [role='button']")) {
      if (el.getClientRects().length === 0) continue;
      const b = el.getBoundingClientRect();
      if (
        b.width === 0 ||
        (b.left >= r.left - 1 && b.right <= r.right + 1 && b.top >= r.top - 1 && b.bottom <= r.bottom + 1)
      )
        continue;
      let clipped = false;
      for (let n = el.parentElement; n && n !== w; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") clipped = true;
      }
      if (!clipped) out.push((el.getAttribute("aria-label") ?? el.textContent ?? el.tagName).trim().slice(0, 30));
    }
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: iw,
      window: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
      taskbarTop: bar ? Math.round(bar.top) : null,
      outside: out.slice(0, 10),
    };
  });
}

export async function clippedControls(win: Locator, vendor?: string): Promise<string[]> {
  return win.evaluate((w, sel) => {
    const CONTROLS =
      "button, input, select, textarea, a[href], [role='button'], [role='combobox'], [role='checkbox'], [role='radio'], [role='switch'], [role='tab'], [role='slider'], [role='menuitem'], [role='menuitemcheckbox'], [role='menuitemradio']";
    const name = (el: Element) =>
      (el.getAttribute("aria-label") ?? el.getAttribute("title") ?? el.textContent ?? "").trim().slice(0, 30) ||
      el.tagName.toLowerCase();
    const box = (el: Element) => {
      const label = el.getAttribute("aria-label") ?? el.getAttribute("role");
      if (label) return `${el.tagName.toLowerCase()}[${label.slice(0, 30)}]`;
      const cls = String(el.getAttribute("class") ?? "")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 3)
        .join(".");
      return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
    };
    const popups = [
      ...document.querySelectorAll<HTMLElement>("[role='dialog'], [role='alertdialog'], [role='menu']"),
    ].filter((d) => !w.contains(d) && d.getClientRects().length > 0);
    const found = new Set<string>();
    for (const root of [w, ...popups]) {
      for (const el of root.querySelectorAll<HTMLElement>(CONTROLS)) {
        if (el.getClientRects().length === 0) continue;
        const b = el.getBoundingClientRect();
        const own = getComputedStyle(el);
        if (b.width <= 1 || b.height <= 1 || own.visibility === "hidden") continue;
        if (own.clip !== "auto" || own.clipPath !== "none") continue;
        let fixed = own.position === "fixed";
        let absolute = own.position === "absolute";
        let scrollsDown = false;
        let cut: string | null = null;
        for (let n = el.parentElement; n; n = n.parentElement) {
          const s = getComputedStyle(n);
          const transformed = s.transform !== "none" || s.filter !== "none";
          const positioned = s.position !== "static" || transformed;
          const clips =
            (s.overflowX !== "visible" || s.overflowY !== "visible") &&
            !(fixed && !transformed) &&
            !(absolute && !positioned);
          if (clips) {
            const r = n.getBoundingClientRect();
            const left = r.left + n.clientLeft;
            const top = r.top + n.clientTop;
            if (b.left < left - 1 || b.right > left + n.clientWidth + 1) cut = box(n);
            if ((s.overflowY === "auto" || s.overflowY === "scroll") && n.scrollHeight > n.clientHeight + 1) {
              scrollsDown = true;
            }
            if (!cut && !scrollsDown && (b.top < top - 1 || b.bottom > top + n.clientHeight + 1)) cut = box(n);
            if (cut) break;
          }
          if (fixed && transformed) fixed = false;
          if (absolute && positioned) absolute = false;
          if (s.position === "fixed") fixed = true;
          else if (s.position === "absolute") absolute = true;
          if (n === root) break;
        }
        if (!cut && (b.left < -1 || b.right > window.innerWidth + 1)) cut = "the screen";
        if (!cut && !scrollsDown && (b.top < -1 || b.bottom > window.innerHeight + 1)) cut = "the screen";
        if (cut) found.add(`${sel && el.closest(sel) ? "vendor: " : ""}${name(el)} | ${cut}`);
      }
    }
    return [...found];
  }, vendor ?? null);
}
