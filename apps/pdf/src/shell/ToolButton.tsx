import type { ComponentType, JSX } from "react";
import { Button, Radio, Toggle, Tooltip } from "@imbatranim/ui";

interface ToolControlProps {
  icon: ComponentType<{ size?: number }>;
  label: string;
  disabled?: boolean;
  iconSize?: number;
}

const SIZE =
  "h-[32px] w-[32px] max-[600px]:h-target max-[600px]:w-target justify-center p-0 rounded-control border-transparent text-on-surface hover:border-transparent hover:bg-surface-container-high active:bg-surface-container-highest focus-visible:ring-primary focus-visible:ring-2 focus-visible:ring-inset";
const ON =
  "border-primary bg-primary-container text-on-primary-container hover:border-primary hover:bg-primary-container focus-visible:ring-on-primary-container!";

export function ToolButton({
  icon: Icon,
  label,
  disabled,
  iconSize = 16,
  onClick,
}: ToolControlProps & { onClick?: () => void }): JSX.Element {
  return (
    <Tooltip content={label}>
      <Button variant="ghost" size="sm" className={SIZE} onClick={onClick} disabled={disabled} aria-label={label}>
        <Icon size={iconSize} />
      </Button>
    </Tooltip>
  );
}

export function ToolToggle({
  icon: Icon,
  label,
  pressed,
  disabled,
  iconSize = 16,
  onPressedChange,
}: ToolControlProps & { pressed: boolean; onPressedChange: (pressed: boolean) => void }): JSX.Element {
  return (
    <Tooltip content={label}>
      <Toggle
        pressed={pressed}
        onPressedChange={onPressedChange}
        disabled={disabled}
        aria-label={label}
        render={<Button variant="ghost" size="sm" className={`${SIZE} ${pressed ? ON : ""}`} />}
      >
        <Icon size={iconSize} />
      </Toggle>
    </Tooltip>
  );
}

export function ToolRadio({
  icon: Icon,
  label,
  value,
  checked,
  disabled,
  iconSize = 16,
  text,
}: ToolControlProps & { value: string; checked: boolean; text?: string }): JSX.Element {
  const shape = text
    ? `${SIZE} flex w-full max-[600px]:w-full justify-start gap-[8px] px-[8px] text-control font-normal [&_svg]:text-on-surface-variant`
    : `${SIZE} flex`;
  const radio = (
    <Radio
      value={value}
      disabled={disabled}
      aria-label={label}
      nativeButton
      render={<Button variant="ghost" size="sm" className={`${shape} ${checked ? ON : ""}`} />}
    >
      <Icon size={iconSize} />
      {text && <span className="truncate">{text}</span>}
    </Radio>
  );
  return text ? radio : <Tooltip content={label}>{radio}</Tooltip>;
}
