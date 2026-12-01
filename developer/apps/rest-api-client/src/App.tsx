import type { KitAppProps } from "@imbatranim/ui";
import { RestApiClient } from "./RestApiClient";

export function App({ windowId }: KitAppProps) {
  return <RestApiClient windowId={windowId} />;
}
