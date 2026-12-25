import { useState } from "react";
import { Button, Dialog, Input } from "@imbatranim/ui";

type StashDialogProps = { open: boolean; onStash: (label: string) => void; onCancel: () => void };

// The kit's prompt with one difference: its field may be empty, because git names such a stash by itself.
export function StashDialog({ open, onStash, onCancel }: StashDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()} title="Stash changes" disablePointerDismissal>
      <StashForm onStash={onStash} onCancel={onCancel} />
    </Dialog>
  );
}

function StashForm({ onStash, onCancel }: Omit<StashDialogProps, "open">) {
  const [label, setLabel] = useState("");
  return (
    <>
      <p className="text-on-surface mb-4">An optional label, so you can tell your stashes apart</p>
      <Input
        autoFocus
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onStash(label.trim());
        }}
        className="mb-4"
      />
      <div className="flex justify-end gap-2">
        <Button variant="default" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" onClick={() => onStash(label.trim())}>
          Stash
        </Button>
      </div>
    </>
  );
}
