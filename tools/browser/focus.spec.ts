import { expect, test } from "@playwright/test";
import { LOOKS, closeWindows, expectLook, openDesktop, setLook, settle, walkFocus } from "./desktop.ts";
import { report } from "./report.ts";
import { screens } from "./screens.ts";

const looks = (process.env.LOOKS ?? "light,dark,classic-light,classic-dark").split(",") as (keyof typeof LOOKS)[];

for (const look of looks) {
  for (const screen of screens((s) => s.only !== "phone")) {
    test(`a ring on every stop: ${screen.name}, ${look}`, async ({ page, request }, info) => {
      test.skip(info.project.name !== "desktop-1280", "the focus walk runs at 1280");
      await setLook(request, LOOKS[look]);
      await openDesktop(page);
      await expectLook(page, LOOKS[look]);
      await closeWindows(page);
      const win = await screen.open(page, false);
      await settle(page);
      const dialog = page.getByRole("dialog").locator("visible=true");
      const root = (await dialog.count()) ? dialog.last() : win;
      const stops = await walkFocus(page, root, screen.vendor);
      report("focus", { screen: screen.name, look, stops });
      const app = stops.filter((s) => s.part === "app");
      if (!screen.noAppStops) expect(app.length, "the app has stops").toBeGreaterThan(0);
      const weak = app.filter((s) => s.width < 2 || s.contrast < 3);
      expect(weak, "stops without a 2 px ring at 3:1").toEqual([]);
      await page.keyboard.press("Escape");
      await closeWindows(page);
    });
  }
}
