import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Country } from 'country-state-city';
import {
  CountryCode,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
import { ChevronDown, Search, AlertCircle } from 'lucide-react';

export interface PhoneValue {
  countryIso: string;
  callingCode: string;
  nationalNumber: string;
  e164: string;
  isValid: boolean;
  error: string | null;
}

interface CountryOption {
  isoCode: string;
  name: string;
  flag: string;
  callingCode: string;
}

const PRIORITY_COUNTRIES = ['IN', 'US', 'GB', 'AU', 'CA', 'SG', 'AE', 'DE'];

function formatFlagEmoji(isoCode: string, fallback?: string): string {
  if (fallback && fallback.trim().length > 0) return fallback;
  if (!isoCode || isoCode.length !== 2) return '🌐';
  const codePoints = isoCode
    .toUpperCase()
    .split('')
    .map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

export function validateInternationalPhone(
  nationalRaw: string,
  countryIso: string
): { e164: string; callingCode: string; nationalDigits: string; isValid: boolean; error: string | null } {
  const iso = (countryIso || 'IN').toUpperCase();
  let callingCode = '+91';
  try {
    callingCode = '+' + getCountryCallingCode(iso as CountryCode);
  } catch {
    const c = Country.getCountryByCode(iso);
    if (c?.phonecode) {
      callingCode = '+' + c.phonecode.replace(/[^0-9]/g, '');
    }
  }

  const trimmed = (nationalRaw || '').trim();
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (!trimmed) {
    return {
      e164: '',
      callingCode,
      nationalDigits: '',
      isValid: false,
      error: 'Mobile number is required.',
    };
  }

  // Reject alphabetic or invalid non-phone punctuation characters
  if (/[^0-9\s\-()]/.test(trimmed)) {
    return {
      e164: '',
      callingCode,
      nationalDigits: digitsOnly,
      isValid: false,
      error:
        iso === 'IN'
          ? 'Please enter a valid Indian mobile number. The number must contain 10 digits and start with 6, 7, 8 or 9.'
          : 'Please enter digits only without letters or invalid symbols.',
    };
  }

  if (iso === 'IN') {
    if (!/^[6-9][0-9]{9}$/.test(digitsOnly)) {
      return {
        e164: '',
        callingCode: '+91',
        nationalDigits: digitsOnly,
        isValid: false,
        error: 'Please enter a valid Indian mobile number. The number must contain 10 digits and start with 6, 7, 8 or 9.',
      };
    }
    return {
      e164: `+91${digitsOnly}`,
      callingCode: '+91',
      nationalDigits: digitsOnly,
      isValid: true,
      error: null,
    };
  }

  const parsed = parsePhoneNumberFromString(digitsOnly, iso as CountryCode);
  const countryMeta = Country.getCountryByCode(iso);
  const countryName = countryMeta?.name || iso;

  if (!parsed || !parsed.isValid()) {
    return {
      e164: '',
      callingCode,
      nationalDigits: digitsOnly,
      isValid: false,
      error: `Please enter a valid ${countryName} (${callingCode}) mobile number.`,
    };
  }

  return {
    e164: parsed.number,
    callingCode,
    nationalDigits: parsed.nationalNumber || digitsOnly,
    isValid: true,
    error: null,
  };
}

interface CountryPhoneInputProps {
  id?: string;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  countryIso: string;
  nationalNumber: string;
  onChange: (next: PhoneValue) => void;
  externalError?: string | null;
  placeholder?: string;
  focusRingClass?: string;
}

export const CountryPhoneInput: React.FC<CountryPhoneInputProps> = ({
  id = 'mobile-phone-input',
  label,
  required = true,
  disabled = false,
  countryIso,
  nationalNumber,
  onChange,
  externalError,
  placeholder,
  focusRingClass = 'focus:ring-[#243B5A]',
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [touched, setTouched] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const countries = useMemo<CountryOption[]>(() => {
    const all = Country.getAllCountries()
      .map((c) => {
        let callingCode = '';
        try {
          callingCode = '+' + getCountryCallingCode(c.isoCode as CountryCode);
        } catch {
          const clean = (c.phonecode || '').replace(/[^0-9]/g, '');
          callingCode = clean ? `+${clean}` : '';
        }
        return {
          isoCode: c.isoCode,
          name: c.name,
          flag: formatFlagEmoji(c.isoCode, c.flag),
          callingCode,
        };
      })
      .filter((c) => Boolean(c.callingCode));

    return all.sort((a, b) => {
      const idxA = PRIORITY_COUNTRIES.indexOf(a.isoCode);
      const idxB = PRIORITY_COUNTRIES.indexOf(b.isoCode);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.name.localeCompare(b.name);
    });
  }, []);

  const selectedCountry = useMemo(
    () => countries.find((c) => c.isoCode === countryIso.toUpperCase()) || countries.find((c) => c.isoCode === 'IN') || countries[0],
    [countries, countryIso]
  );

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.callingCode.toLowerCase().includes(q) ||
        c.isoCode.toLowerCase().includes(q)
    );
  }, [countries, search]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const validation = useMemo(
    () => validateInternationalPhone(nationalNumber, selectedCountry?.isoCode || 'IN'),
    [nationalNumber, selectedCountry]
  );

  const visibleError = externalError || (touched && nationalNumber.trim().length > 0 ? validation.error : null);

  const emitChange = (nextIso: string, nextNational: string) => {
    const res = validateInternationalPhone(nextNational, nextIso);
    onChange({
      countryIso: nextIso,
      callingCode: res.callingCode,
      nationalNumber: nextNational,
      e164: res.e164,
      isValid: res.isValid,
      error: res.error,
    });
  };

  return (
    <div ref={wrapperRef} className="relative">
      {label && (
        <label htmlFor={id} className="block text-xs font-bold text-[#243B5A] mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={disabled}
          aria-label="Select country calling code"
          onClick={() => {
            setDropdownOpen((o) => !o);
            setSearch('');
          }}
          className="px-2.5 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] hover:bg-slate-50 text-xs font-semibold text-[#243B5A] flex items-center gap-1.5 shrink-0 disabled:opacity-60"
        >
          <span aria-hidden="true">{selectedCountry?.flag}</span>
          <span>{selectedCountry?.isoCode}</span>
          <span className="text-[#A84F70] font-bold">{selectedCountry?.callingCode}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#525666]" />
        </button>

        <input
          id={id}
          type="tel"
          required={required}
          disabled={disabled}
          value={nationalNumber}
          onBlur={() => setTouched(true)}
          onChange={(e) => {
            if (!touched) setTouched(true);
            emitChange(selectedCountry?.isoCode || 'IN', e.target.value);
          }}
          placeholder={
            placeholder ||
            (selectedCountry?.isoCode === 'IN' ? 'e.g. 9876543210' : 'Enter mobile number')
          }
          className={`flex-1 min-w-0 px-3.5 py-2 rounded-xl border text-xs bg-[#FFFCFA] focus:ring-2 ${focusRingClass} disabled:opacity-60 ${
            visibleError ? 'border-rose-400 bg-rose-50/20' : 'border-[#E9E4E5]'
          }`}
        />
      </div>

      {dropdownOpen && !disabled && (
        <div
          role="listbox"
          aria-label="Country code options"
          className="absolute left-0 right-0 mt-1.5 z-50 rounded-2xl border border-[#E9E4E5] bg-white shadow-xl overflow-hidden"
        >
          <div className="p-2 border-b border-[#E9E4E5] flex items-center gap-2 bg-[#FFFCFA]">
            <Search className="w-3.5 h-3.5 text-[#525666]" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country name or +code..."
              className="w-full text-xs bg-transparent focus:outline-none text-[#243B5A]"
            />
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
            {filteredCountries.length === 0 ? (
              <div className="p-3 text-xs text-[#525666] text-center">No matching countries</div>
            ) : (
              filteredCountries.map((c) => (
                <button
                  key={c.isoCode}
                  type="button"
                  onClick={() => {
                    emitChange(c.isoCode, nationalNumber);
                    setDropdownOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-[#F8E8ED]/40 ${
                    c.isoCode === selectedCountry?.isoCode ? 'bg-[#E8F0F8]/60 font-bold text-[#243B5A]' : 'text-[#243B5A]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>{c.flag}</span>
                    <span className="truncate">{c.name}</span>
                  </span>
                  <span className="font-mono text-[#A84F70] font-semibold shrink-0 ml-2">{c.callingCode}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {visibleError && (
        <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{visibleError}</span>
        </p>
      )}
    </div>
  );
};
