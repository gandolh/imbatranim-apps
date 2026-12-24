// @vitest-environment jsdom
import { useState, type ButtonHTMLAttributes } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanupRendered, clickButton, clickButtonByLabel, createFakeSystem, renderWithSystem } from "./index";

function Counter(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const [pressed, setPressed] = useState(0);
  return (
    <>
      <button {...props} onClick={() => setPressed(pressed + 1)} />
      <p>pressed {pressed}</p>
    </>
  );
}

afterEach(cleanupRendered);

describe.each([
  ["clickButton", clickButton, { children: "Save" }],
  ["clickButtonByLabel", clickButtonByLabel, { "aria-label": "Save" }],
])("%s", (_name, click, named) => {
  const show = (props: ButtonHTMLAttributes<HTMLButtonElement> = {}) =>
    renderWithSystem(<Counter {...named} {...props} />, createFakeSystem().system).container;

  it("presses the button once", () => {
    const container = show();
    click("Save");
    expect(container.textContent).toContain("pressed 1");
  });

  it('presses one that says aria-disabled="false"', () => {
    const container = show({ "aria-disabled": "false" });
    click("Save");
    expect(container.textContent).toContain("pressed 1");
  });

  it("throws when there is no such button", () => {
    show();
    expect(() => click("Open")).toThrow('no "Open" button on screen');
  });

  it.each([
    ["disabled", { disabled: true }],
    ['aria-disabled="true"', { "aria-disabled": "true" as const }],
  ])("throws for one with %s, and doesn't press it", (_attribute, props) => {
    const container = show(props);
    expect(() => click("Save")).toThrow('the "Save" button is disabled');
    expect(container.textContent).toContain("pressed 0");
  });
});
