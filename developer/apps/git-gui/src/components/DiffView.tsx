import { useMemo } from "react";
import { Columns2, Minus, Plus, Rows3 } from "lucide-react";
import { Button, ScrollArea, Toggle, cn } from "@imbatranim/ui";
import {
  hunkStats,
  parseDiff,
  patchForHunk,
  toSideBySide,
  wordDiff,
  type DiffLine,
  type FileDiff,
  type Hunk,
} from "../lib/diffModel";

export type DiffViewProps = {
  diff: string;
  staged: boolean;
  sideBySide: boolean;
  onToggleLayout: () => void;
  onApplyHunk: (patch: string, reverse: boolean) => void;
  busy: boolean;
};

export function DiffView({ diff, staged, sideBySide, onToggleLayout, onApplyHunk, busy }: DiffViewProps) {
  const files = useMemo(() => parseDiff(diff), [diff]);

  if (diff.trim().length === 0) {
    return (
      <div className="text-on-surface-variant text-control flex flex-1 items-center justify-center">
        No changes to show
      </div>
    );
  }

  const totalHunks = files.reduce((n, f) => n + f.hunks.length, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-outline-variant bg-surface-container-low flex shrink-0 items-center gap-2 border-b px-2 py-1">
        <span className="font-ui text-on-surface-variant text-label">
          {totalHunks} hunk{totalHunks === 1 ? "" : "s"}
        </span>
        <span className="flex-1" />
        <Toggle
          pressed={sideBySide}
          onPressedChange={() => onToggleLayout()}
          title={sideBySide ? "Switch to a single column" : "Switch to side by side"}
          render={
            <Button
              variant="ghost"
              size="sm"
              className="focus-visible:ring-primary gap-1 focus-visible:ring-2 focus-visible:ring-inset"
            />
          }
        >
          {sideBySide ? <Rows3 size={12} strokeWidth={2} /> : <Columns2 size={12} strokeWidth={2} />}
          {sideBySide ? "Unified" : "Side by side"}
        </Toggle>
      </div>

      <ScrollArea className="min-h-0 flex-1" orientation="both">
        {files.map((file) => (
          <div key={`${file.oldPath}->${file.newPath}`}>
            <div className="bg-surface-container text-on-surface font-ui text-label sticky top-0 z-10 px-2 py-1 font-semibold">
              {file.path}
              {file.oldPath && file.newPath && file.oldPath !== file.newPath && (
                <span className="text-on-surface-variant font-normal"> ← {file.oldPath}</span>
              )}
            </div>
            {file.binary ? (
              <div className="text-on-surface-variant text-control px-2 py-2">Binary file, nothing to show</div>
            ) : (
              file.hunks.map((hunk, i) => (
                <HunkBlock
                  key={`${hunk.header}:${i}`}
                  file={file}
                  hunk={hunk}
                  staged={staged}
                  sideBySide={sideBySide}
                  onApplyHunk={onApplyHunk}
                  busy={busy}
                />
              ))
            )}
          </div>
        ))}
      </ScrollArea>
    </div>
  );
}

function HunkBlock({
  file,
  hunk,
  staged,
  sideBySide,
  onApplyHunk,
  busy,
}: {
  file: FileDiff;
  hunk: Hunk;
  staged: boolean;
  sideBySide: boolean;
  onApplyHunk: (patch: string, reverse: boolean) => void;
  busy: boolean;
}) {
  const stats = hunkStats(hunk);
  return (
    <div className="border-outline-variant border-b last:border-b-0">
      <div className="bg-surface-container-low flex items-center gap-2 px-2 py-0.5">
        <span className="text-on-surface-variant text-label font-mono">{hunk.header}</span>
        <span className="text-primary font-ui text-label">+{stats.added}</span>
        <span className="text-error font-ui text-label">−{stats.removed}</span>
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className="focus-visible:ring-primary gap-1 focus-visible:ring-2 focus-visible:ring-inset"
          disabled={busy}
          onClick={() => onApplyHunk(patchForHunk(file, hunk), staged)}
          title={staged ? "Unstage just this hunk" : "Stage just this hunk"}
        >
          {staged ? <Minus size={11} strokeWidth={2} /> : <Plus size={11} strokeWidth={2} />}
          {staged ? "Unstage hunk" : "Stage hunk"}
        </Button>
      </div>
      {sideBySide ? <SideBySide hunk={hunk} /> : <Unified hunk={hunk} />}
    </div>
  );
}

const GUTTER = "text-on-surface-variant w-10 shrink-0 select-none px-1 text-right font-mono text-label";

function Unified({ hunk }: { hunk: Hunk }) {
  return (
    <div className="text-label font-mono leading-snug">
      {hunk.lines.map((line, i) => (
        <div key={i} className={cn("flex", bgFor(line.kind))}>
          <span className={GUTTER}>{line.oldNo ?? ""}</span>
          <span className={GUTTER}>{line.newNo ?? ""}</span>
          <span className={cn("w-3 shrink-0 select-none", fgFor(line.kind))}>
            {line.kind === "add" ? "+" : line.kind === "del" ? "−" : " "}
          </span>
          <span className="whitespace-pre">{line.text || " "}</span>
        </div>
      ))}
    </div>
  );
}

function SideBySide({ hunk }: { hunk: Hunk }) {
  const rows = useMemo(() => toSideBySide(hunk), [hunk]);
  return (
    <div className="text-label font-mono leading-snug">
      {rows.map((row, i) => {
        const words = row.paired && row.left && row.right ? wordDiff(row.left.text, row.right.text) : null;
        return (
          <div key={i} className="flex">
            <Side
              line={row.left}
              side="old"
              parts={words?.left}
              className="border-outline-variant w-1/2 min-w-0 border-r"
            />
            <Side line={row.right} side="new" parts={words?.right} className="w-1/2 min-w-0" />
          </div>
        );
      })}
    </div>
  );
}

function Side({
  line,
  side,
  parts,
  className,
}: {
  line: DiffLine | null;
  side: "old" | "new";
  parts?: { text: string; changed: boolean }[];
  className?: string;
}) {
  if (!line) {
    return <div className={cn("bg-surface-container-low/60 flex", className)}>&nbsp;</div>;
  }
  return (
    <div className={cn("flex", bgFor(line.kind), className)}>
      <span className={GUTTER}>{(side === "old" ? line.oldNo : line.newNo) ?? ""}</span>
      <span className="min-w-0 whitespace-pre">
        {parts
          ? parts.map((part, i) => (
              <span
                key={i}
                className={cn(
                  part.changed &&
                    (line.kind === "add" ? "bg-primary/25 text-on-surface" : "bg-error/25 text-on-surface"),
                )}
              >
                {part.text}
              </span>
            ))
          : line.text || " "}
      </span>
    </div>
  );
}

function bgFor(kind: DiffLine["kind"]): string {
  if (kind === "add") return "bg-primary/10";
  if (kind === "del") return "bg-error/10";
  return "";
}

function fgFor(kind: DiffLine["kind"]): string {
  if (kind === "add") return "text-primary";
  if (kind === "del") return "text-error";
  return "text-on-surface-variant";
}
