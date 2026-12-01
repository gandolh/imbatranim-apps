import { createContext, useContext } from "react";
import type { ReaderController } from "./types";

export const ReaderContext = createContext<ReaderController | null>(null);

export function useReader(): ReaderController {
  const ctx = useContext(ReaderContext);
  if (!ctx) {
    throw new Error("useReader must be used within <ReaderContext.Provider>");
  }
  return ctx;
}
