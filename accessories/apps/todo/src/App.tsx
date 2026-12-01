import type { KitAppProps, KitBackgroundProps } from "@imbatranim/ui";
import { Todo } from "./Todo";
import { TodoBackground } from "./TodoBackground";

export function App({ windowId }: KitAppProps) {
  return <Todo windowId={windowId} />;
}

export function Background(_props: KitBackgroundProps) {
  return <TodoBackground />;
}
