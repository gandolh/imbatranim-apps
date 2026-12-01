import type { KitAppProps } from "@imbatranim-office/shared";
import { Docs } from "./Docs";

export function App({ windowId }: KitAppProps) {
  return <Docs windowId={windowId} />;
}
