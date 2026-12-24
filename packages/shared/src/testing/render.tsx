import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SystemProvider, resetOpenedFilesForTest, type SystemHandle } from "@imbatranim/ui";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export type Rendered = {
  container: HTMLDivElement;
  rerender(ui: ReactNode): void;
  unmount(): void;
};

const mounted = new Set<Rendered>();

export function renderWithSystem(ui: ReactNode, system: SystemHandle): Rendered {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root: Root = createRoot(container);
  const wrap = (node: ReactNode) => <SystemProvider system={system}>{node}</SystemProvider>;
  act(() => root.render(wrap(ui)));
  const rendered: Rendered = {
    container,
    rerender: (next) => act(() => root.render(wrap(next))),
    unmount: () => {
      if (!mounted.delete(rendered)) return;
      act(() => root.unmount());
      container.remove();
    },
  };
  mounted.add(rendered);
  return rendered;
}

export function cleanupRendered(): void {
  for (const r of [...mounted]) r.unmount();
  document.body.innerHTML = "";
  resetOpenedFilesForTest();
}

export async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

export function clickButton(label: string): void {
  press(label, (button) => button.textContent?.trim() === label);
}

export function clickButtonByLabel(label: string): void {
  press(label, (button) => button.getAttribute("aria-label") === label);
}

// React ignores a click on a disabled button, so without the throw a test goes on as if it had been pressed.
function press(label: string, isMeant: (button: HTMLButtonElement) => boolean): void {
  const button = [...document.querySelectorAll("button")].find(isMeant);
  if (!button) throw new Error(`no "${label}" button on screen`);
  if (button.disabled || button.getAttribute("aria-disabled") === "true") {
    throw new Error(`the "${label}" button is disabled`);
  }
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}
