"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export function HeaderSearch({
  query,
  onChange,
  onOpen,
}: {
  query: string;
  onChange: (query: string) => void;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  function close() {
    onChange("");
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <form
      className="header-search"
      data-open={open}
      role="search"
      onSubmit={(event) => event.preventDefault()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="header-icon"
        aria-label="Search entries"
        aria-expanded={open}
        aria-pressed={!!query}
        aria-controls={inputId}
        onClick={() => {
          if (open) {
            close();
            return;
          }
          setOpen(true);
          onOpen?.();
        }}
      >
        <Search size={19} />
      </button>
      <div className="header-search-field" inert={!open}>
        <input
          ref={input}
          id={inputId}
          type="search"
          aria-label="Search journal entries"
          placeholder="Search entries…"
          value={query}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          aria-label="Clear and close search"
          type="button"
          onClick={close}
        >
          <X size={17} />
        </button>
      </div>
    </form>
  );
}
