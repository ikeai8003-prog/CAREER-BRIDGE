import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

interface SearchableSelectDropdownProps {
  label: string;
  options: Array<{ id: string; name: string }>;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  emptyMessage?: string;
}

export const SearchableSelectDropdown: React.FC<SearchableSelectDropdownProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Search and select...',
  required = false,
  disabled = false,
  emptyMessage = 'No active options configured.',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = options.filter((opt) =>
    opt.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div ref={containerRef} className="relative space-y-1 text-xs">
      <label className="block font-bold text-[#243B5A]">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={label}
          onClick={() => {
            if (!disabled) {
              setOpen((prev) => !prev);
              setQuery('');
            }
          }}
          className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
            disabled
              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-white border-[#DDD5D7] text-[#243B5A] hover:border-[#243B5A] focus:outline-none focus:border-[#243B5A]'
          }`}
        >
          <span className={`truncate ${value ? 'font-semibold text-[#243B5A]' : 'text-slate-400'}`}>
            {value || placeholder}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {value && !disabled && (
              <span
                role="button"
                tabIndex={0}
                aria-label={`Clear ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange('');
                  }
                }}
                className="p-0.5 rounded hover:bg-[#FAF7F8] text-[#525666]"
              >
                <X className="w-3.5 h-3.5" />
              </span>
            )}
            <ChevronDown className="w-4 h-4 text-[#525666]" />
          </div>
        </button>

        {open && !disabled && (
          <div className="absolute z-40 mt-1.5 w-full rounded-2xl bg-white border border-[#DDD5D7] shadow-xl overflow-hidden">
            <div className="p-2 border-b border-[#EFE9EB] bg-[#FAF7F8]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#525666] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#DDD5D7] bg-white text-xs text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
                />
              </div>
            </div>

            <ul role="listbox" className="max-h-52 overflow-y-auto divide-y divide-[#F6F1F2] py-1">
              {filtered.length === 0 ? (
                <li className="px-3.5 py-3 text-[#525666] text-center">{emptyMessage}</li>
              ) : (
                filtered.map((opt) => {
                  const selected = opt.name === value;
                  return (
                    <li key={opt.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          onChange(opt.name);
                          setOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                          selected
                            ? 'bg-[#F8E8ED] text-[#A84F70] font-bold'
                            : 'text-[#243B5A] hover:bg-[#FAF7F8]'
                        }`}
                      >
                        <span className="truncate">{opt.name}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
