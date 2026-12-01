import type { KitAppProps } from "@imbatranim-office/shared";
import { Pdf } from "./Pdf";

export function App({ windowId }: KitAppProps) {
  return <Pdf windowId={windowId} />;
}
