"use client";
import { useId, useMemo, useRef, useState } from "react";
import { cleanTag, tagKey, tagSuggestions, uniqueTags } from "@/lib/tags";

export function TagPicker({
  value,
  known,
  content,
  onChange,
  onCreate,
  disabled = false,
}: {
  value: string[];
  known: string[];
  content: string;
  onChange: (tags: string[]) => void;
  onCreate: (name: string) => Promise<string>;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const name = cleanTag(query);
  const exact = [...known, ...value].find(
    (tag) => tagKey(tag) === tagKey(name),
  );
  const canCreate = !!name && name.length <= 60 && !exact && value.length < 30;
  const suggestions = useMemo(
    () => tagSuggestions(known, value, query, content).slice(0, 30),
    [known, value, query, content],
  );
  const add = (tag: string) => {
    onChange(uniqueTags([...value, tag]));
    setQuery("");
    setCursor(0);
    setOpen(false);
    input.current?.focus();
  };
  const choose = async (index: number) => {
    if (disabled || saving || value.length >= 30) return;
    if (index > 0) {
      if (suggestions[index - 1]) add(suggestions[index - 1]);
      return;
    }
    if (!name) {
      input.current?.focus();
      return;
    }
    if (!canCreate) return;
    setSaving(true);
    setError("");
    try {
      add(await onCreate(name));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div
      className="tag-picker"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor={id}>Tags</label>
      <div className="tag-chips">
        {value.map((tag) => (
          <button
            type="button"
            key={tagKey(tag)}
            disabled={disabled || saving}
            aria-label={`Remove tag ${tag}`}
            onClick={() =>
              onChange(value.filter((item) => tagKey(item) !== tagKey(tag)))
            }
          >
            {tag} ×
          </button>
        ))}
      </div>
      <input
        ref={input}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${id}-${cursor}` : undefined}
        autoComplete="off"
        placeholder={
          value.length >= 30 ? "30 tags selected" : "Search or create a tag…"
        }
        value={query}
        disabled={disabled || saving || value.length >= 30}
        maxLength={60}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setCursor(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            if (open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            setCursor((previous) =>
              Math.max(
                0,
                Math.min(
                  suggestions.length,
                  previous + (event.key === "ArrowDown" ? 1 : -1),
                ),
              ),
            );
          } else if (event.key === "Enter") {
            event.preventDefault();
            if (open)
              void choose(
                cursor === 0 && exact && suggestions.includes(exact)
                  ? suggestions.indexOf(exact) + 1
                  : cursor,
              );
            else setOpen(true);
          }
        }}
      />
      {open && (
        <ul id={`${id}-options`} role="listbox" aria-label="Tags">
          <li
            id={`${id}-0`}
            role="option"
            aria-selected={cursor === 0}
            aria-disabled={!!name && !canCreate}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void choose(0)}
          >
            + New tag{name && !exact ? ` “${name}”` : ""}
            {exact ? " (already exists)" : ""}
          </li>
          {suggestions.map((tag, index) => (
            <li
              id={`${id}-${index + 1}`}
              key={tagKey(tag)}
              role="option"
              aria-selected={cursor === index + 1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void choose(index + 1)}
            >
              {tag}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
