"use client";

import { useMemo, useRef, useState } from "react";
import { ALL_COUNTRIES, POPULAR_COUNTRY_NAMES, countryFlag, countryInfoFor, searchCountries, type CountryInfo } from "../../lib/countries";
import { NightIcon, NightRound } from "./night/parts";

// 🌍 Country picker (same as the app's CountryPickerDialog): a smart search
// ("uae", "usa", "bd", "dubai" work; names that START with what you typed come
// first), ⭐ popular countries as big flag tiles, and an A–Z bar that jumps
// straight to a letter.

const POPULAR = POPULAR_COUNTRY_NAMES.map((n) => countryInfoFor(n)).filter((c): c is CountryInfo => !!c);
const LETTERS = Array.from(new Set(ALL_COUNTRIES.map((c) => c.name[0].toUpperCase()))).sort();

function Row({ c, selected, onPick }: { c: CountryInfo; selected: boolean; onPick: (name: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(c.name)}
      className={`flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition ${
        selected ? "bg-[#3D7BFF]/15" : "hover:bg-[var(--nt-raise)]"
      }`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--nt-raise)] text-[22px] leading-none">{countryFlag(c.iso)}</span>
      <span className={`min-w-0 flex-1 truncate text-[15px] ${selected ? "font-bold text-[var(--nt-link)]" : "font-medium"}`}>{c.name}</span>
      <span className="text-[11px] font-semibold text-[var(--nt-muted)]">{c.iso}</span>
      {selected && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#3D7BFF] text-[11px] font-black text-white">✓</span>}
    </button>
  );
}

export function CountryPickerDialog({
  selected,
  onPick,
  onClose,
}: {
  selected: string;
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim();
  const found = useMemo(() => searchCountries(q), [q]);
  const listRef = useRef<HTMLDivElement>(null);
  const picked = countryInfoFor(selected);

  const jump = (letter: string) => {
    const box = listRef.current;
    const el = box?.querySelector<HTMLElement>(`[data-letter="${letter}"]`);
    if (box && el) box.scrollTo({ top: el.offsetTop - 4, behavior: "smooth" });
  };

  return (
    <div data-nodark="" className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="nt flex h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-[var(--nt-line)] bg-[var(--nt-surface)] shadow-2xl sm:h-[min(680px,90dvh)] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* header */}
        <div className="px-[18px] pb-3 pt-3">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--nt-line)] sm:hidden" />
          <div className="flex items-center gap-3">
            <p className="nt-display min-w-0 flex-1 text-[21px] font-bold">Select your country</p>
            <NightRound icon="close" label="Close" onClick={onClose} />
          </div>
          <label className="nt-field mt-3 flex h-12 items-center gap-2.5 px-3.5">
            <NightIcon name="search" size={19} className="text-[var(--nt-muted)]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value.slice(0, 40))}
              placeholder="Type a name — e.g. ban, uae, usa"
              aria-label="Search countries"
              className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[var(--nt-ink)] outline-none placeholder:font-normal placeholder:text-[var(--nt-muted)]"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear" className="flex h-6 w-6 items-center justify-center text-[var(--nt-muted)]">
                <NightIcon name="close" size={15} />
              </button>
            )}
          </label>
          {picked && (
            <p className="mt-2 px-1 text-[12.5px] font-medium text-[var(--nt-soft)]">
              Selected: {countryFlag(picked.iso)} {picked.name}
            </p>
          )}
        </div>

        {/* A–Z jump bar */}
        {!q && (
          <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-[var(--nt-line)] px-3 py-2">
            {LETTERS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => jump(l)}
                className="h-7 w-7 shrink-0 rounded-lg bg-[var(--nt-raise)] text-xs font-bold text-[var(--nt-link)] active:bg-[#3D7BFF] active:text-white"
              >
                {l}
              </button>
            ))}
          </div>
        )}

        <div ref={listRef} className="relative min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
          {!q && (
            <>
              <p className="px-1.5 pb-2 pt-3 text-[11px] font-bold tracking-[1.2px] text-[var(--nt-muted)]">POPULAR</p>
              <div className="grid grid-cols-3 gap-2">
                {POPULAR.map((c) => (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => onPick(c.name)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 transition ${
                      c.name === selected ? "border-[#3D7BFF] bg-[#3D7BFF]/15" : "border-[var(--nt-line)] bg-[var(--nt-raise)]"
                    }`}
                  >
                    <span className="text-[26px] leading-none">{countryFlag(c.iso)}</span>
                    <span className="w-full truncate text-center text-[11.5px] font-semibold">{c.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {q && <p className="px-1.5 pb-1 pt-3 text-[11px] font-bold tracking-[1.2px] text-[var(--nt-muted)]">{found.length} FOUND</p>}
          {found.map((c, i) => {
            const letter = c.name[0].toUpperCase();
            const header = !q && (i === 0 || found[i - 1].name[0].toUpperCase() !== letter);
            return (
              <div key={c.iso}>
                {header && (
                  <p data-letter={letter} className="px-1.5 pb-1 pt-3 text-xs font-bold text-[var(--nt-link)]">
                    {letter}
                  </p>
                )}
                <Row c={c} selected={c.name === selected} onPick={onPick} />
              </div>
            );
          })}
          {found.length === 0 && (
            <div className="flex flex-col items-center py-10 text-center">
              <NightIcon name="search" size={36} className="text-[var(--nt-muted)]" />
              <p className="mt-2 text-sm font-bold">No country found</p>
              <p className="text-xs text-[var(--nt-muted)]">Try fewer letters</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
