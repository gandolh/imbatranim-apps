import type { KitAppProps } from "@imbatranim/ui";
import { GitGui } from "./GitGui";

export function App({ windowId }: KitAppProps) {
  return <GitGui windowId={windowId} />;
}
