import { useEffect, useRef, useState, type RefObject } from "react";
import { normalizeNotes } from "./notesText";

type Props = {
  slideNumber: number;
  text: string;
  onCommit: (text: string) => void;
  flushRef?: RefObject<(() => void) | null>;
};

export function NotesPane({ slideNumber, text, onCommit, flushRef }: Props) {
  const [draft, setDraft] = useState(text);
  const [syncedFrom, setSyncedFrom] = useState({ text, slideNumber });
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitRef = useRef(onCommit);
  useEffect(() => {
    commitRef.current = onCommit;
  });

  if (syncedFrom.slideNumber !== slideNumber || syncedFrom.text !== text) {
    setSyncedFrom({ text, slideNumber });
    if (syncedFrom.slideNumber !== slideNumber || normalizeNotes(draft) !== text) setDraft(text);
  }

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const value = pending.current;
    pending.current = null;
    if (value !== null) commitRef.current(value);
  };

  useEffect(() => () => flush(), [slideNumber]);

  useEffect(() => {
    if (!flushRef) return;
    flushRef.current = flush;
    return () => {
      flushRef.current = null;
    };
  });

  return (
    <div className="border-outline-variant bg-surface-container-low flex h-[28%] min-h-[80px] shrink-0 flex-col border-t px-[12px] py-[8px] max-[600px]:h-[120px]">
      <label
        htmlFor={`notes-${slideNumber}`}
        className="font-ui text-on-surface-variant text-label mb-[4px] font-semibold"
      >
        Notes for slide {slideNumber}
      </label>
      <textarea
        id={`notes-${slideNumber}`}
        value={draft}
        placeholder="Click to add notes"
        onChange={(e) => {
          setDraft(e.target.value);
          pending.current = e.target.value;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(flush, 800);
        }}
        onBlur={flush}
        className="font-content text-on-surface placeholder:text-on-surface-variant text-control focus-visible:ring-primary min-h-0 flex-1 resize-none bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-inset"
      />
    </div>
  );
}
