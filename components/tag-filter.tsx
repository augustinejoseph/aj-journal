"use client";
import { useId, useState } from "react";
import { Filter, RotateCcw } from "lucide-react";
import { tagKey, tagSuggestions } from "@/lib/tags";

export function TagFilter({
  tags,
  value,
  active,
  onChange,
  onReset,
}: {
  tags: string[];
  value: string;
  active: boolean;
  onChange: (tag: string) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const id = useId();
  const suggestions = tagSuggestions(tags, [], query, "");
  return (
    <div
      className="filter-tools"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        className="header-icon"
        aria-label="Reset filters and search"
        title="Reset filters and search"
        disabled={!active}
        onClick={() => {
          onReset();
          setOpen(false);
          setQuery("");
        }}
      >
        <RotateCcw size={18} />
      </button>
      <button
        type="button"
        className="header-icon"
        aria-label="Filter by tag"
        title={value ? `Filter by tag: ${value}` : "Filter by tag"}
        aria-expanded={open}
        aria-controls={id}
        aria-pressed={!!value}
        onClick={() => {
          setOpen(!open);
          setQuery("");
        }}
      >
        <Filter size={18} />
      </button>
      {open && (
        <div
          id={id}
          className="tag-filter-menu"
          role="dialog"
          aria-label="Tag filter"
        >
          <input
            type="search"
            aria-label="Find tag"
            placeholder="Find tag…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="tag-filter-options">
            <button
              type="button"
              aria-pressed={!value}
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              All tags
            </button>
            {suggestions.map((tag) => (
              <button
                type="button"
                key={tagKey(tag)}
                aria-pressed={tagKey(tag) === tagKey(value)}
                onClick={() => {
                  onChange(tag);
                  setOpen(false);
                }}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
