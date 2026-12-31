"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

interface StyledSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  icon?: ReactNode;
  searchable?: boolean;
  clearable?: boolean;
  creatable?: boolean;
  onCreateOption?: (label: string) => void;
  createLabelPrefix?: string;
  className?: string;
  "aria-label"?: string;
}

export function StyledSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih...",
  icon,
  searchable = false,
  clearable = false,
  creatable = false,
  onCreateOption,
  createLabelPrefix = "Tambah",
  className = "",
  "aria-label": ariaLabel,
}: StyledSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const trimmedSearch = search.trim();
  const filteredOptions = useMemo(() => {
    const q = trimmedSearch.toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, trimmedSearch]);

  const canCreate = useMemo(() => {
    if (!creatable || !onCreateOption || trimmedSearch.length < 2) return false;
    const lower = trimmedSearch.toLowerCase();
    return !options.some((o) => o.label.trim().toLowerCase() === lower);
  }, [creatable, onCreateOption, trimmedSearch, options]);

  useEffect(() => {
    if (!open) {
      setSearch("");
      return;
    }
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    if (searchable || creatable) {
      setTimeout(() => searchInputRef.current?.focus(), 10);
    }
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, searchable, creatable]);

  const showClear = clearable && Boolean(value);

  const handleCreate = () => {
    if (!canCreate || !onCreateOption) return;
    onCreateOption(trimmedSearch);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border text-left text-sm font-medium py-2.5 px-3.5 shadow-sm transition-all ${
          open
            ? "border-indigo-500 ring-2 ring-indigo-500/25 bg-white dark:bg-slate-950"
            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-600"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {icon && (
            <span
              className={`shrink-0 transition-colors ${
                open ? "text-indigo-500" : "text-slate-400"
              }`}
            >
              {icon}
            </span>
          )}
          <span
            className={`truncate ${
              selected && selected.value !== ""
                ? "text-slate-800 dark:text-slate-100"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {showClear && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Hapus pilihan"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setOpen(false);
              }}
              className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
              open ? "rotate-180 text-indigo-500" : ""
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
        >
          {(searchable || creatable) && (
            <div className="p-2 border-b border-slate-100 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && canCreate) {
                      e.preventDefault();
                      handleCreate();
                    }
                  }}
                  placeholder={creatable ? "Cari atau ketik kategori baru..." : "Cari opsi..."}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {canCreate && (
              <button
                type="button"
                onClick={handleCreate}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-950 transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {createLabelPrefix} &ldquo;{trimmedSearch}&rdquo;
                </span>
              </button>
            )}

            {filteredOptions.length === 0 && !canCreate ? (
              <div className="px-3 py-2.5 text-xs text-slate-400 text-center">
                Tidak ada opsi cocok
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value || "__empty__"}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      isSelected
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 font-semibold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
