"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronDown } from "lucide-react";

export function Dropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const host = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!host.current?.contains(event.target as Node) && host.current)
        host.current.open = false;
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <details
      className="dropdown"
      ref={host}
      onKeyDown={(event) => {
        if (event.key === "Escape" && host.current?.open) {
          host.current.open = false;
          host.current.querySelector("summary")?.focus();
          event.stopPropagation();
        }
      }}
    >
      <summary aria-label={label}>
        {options.find((option) => option.value === value)?.label || label}
        <ChevronDown size={15} />
      </summary>
      <div className="dropdown-options">
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            aria-pressed={value === option.value}
            onClick={() => {
              onChange(option.value);
              if (host.current) host.current.open = false;
              host.current?.querySelector("summary")?.focus();
            }}
          >
            <span>{option.label}</span>
            {value === option.value && <Check size={15} />}
          </button>
        ))}
      </div>
    </details>
  );
}
