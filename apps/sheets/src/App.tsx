import type { KitAppProps } from "@imbatranim-office/shared";
import { Sheets } from "./Sheets";

export function App({ windowId }: KitAppProps) {
  return <Sheets windowId={windowId} />;
}
