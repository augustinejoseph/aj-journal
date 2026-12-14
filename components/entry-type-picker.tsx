"use client";
import { ImagePlus, Mic, PenLine } from "lucide-react";
import { Button } from "./ui/button";

export type EntryType = "text" | "audio" | "photo";
export function EntryTypePicker({
  value,
  onChange,
  disabled = false,
  preview = false,
}: {
  value: EntryType;
  onChange: (value: EntryType) => void;
  disabled?: boolean;
  preview?: boolean;
}) {
  return (
    <div className="compose-options" role="group" aria-label="Entry type">
      {(
        [
          ["text", "Text", PenLine],
          ["audio", "Audio", Mic],
          ["photo", "Photos", ImagePlus],
        ] as const
      ).map(([type, label, Icon]) => (
        <Button
          key={type}
          variant={value === type ? "default" : "outline"}
          aria-pressed={value === type}
          disabled={disabled || (preview && type === "audio")}
          title={
            preview && type === "audio"
              ? "Audio recording is available in the signed-in journal"
              : undefined
          }
          onClick={() => onChange(type)}
        >
          <Icon size={16} />
          {label}
        </Button>
      ))}
    </div>
  );
}
