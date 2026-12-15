import React, { useMemo, useState } from 'react';
import { Country, State, City } from 'country-state-city';
import { MapPin, Search, Edit3 } from 'lucide-react';

export interface StructuredLocationValue {
  formatted: string;
  countryName: string;
  stateName: string;
  cityName: string;
}

interface DynamicLocationSelectorProps {
  value: string;
  onChange: (next: StructuredLocationValue) => void;
}

export const DynamicLocationSelector: React.FC<DynamicLocationSelectorProps> = ({ value, onChange }) => {
  const [manualMode, setManualMode] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [stateSearch, setStateSearch] = useState('');
  const [citySearch, setCitySearch] = useState('');

  const [selectedCountryCode, setSelectedCountryCode] = useState('IN');
  const [selectedStateCode, setSelectedStateCode] = useState('');
  const [selectedCityName, setSelectedCityName] = useState('');

  const countries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    const list = Country.getAllCountries();
    return q ? list.filter((c) => c.name.toLowerCase().includes(q) || c.isoCode.toLowerCase().includes(q)) : list;
  }, [countrySearch]);

  const states = useMemo(() => {
    if (!selectedCountryCode) return [];
    const q = stateSearch.trim().toLowerCase();
    const list = State.getStatesOfCountry(selectedCountryCode);
    return q ? list.filter((s) => s.name.toLowerCase().includes(q)) : list;
  }, [selectedCountryCode, stateSearch]);

  const cities = useMemo(() => {
    if (!selectedCountryCode) return [];
    const list = selectedStateCode
      ? City.getCitiesOfState(selectedCountryCode, selectedStateCode)
      : City.getCitiesOfCountry(selectedCountryCode) || [];
    const q = citySearch.trim().toLowerCase();
    const filtered = q ? list.filter((ct) => ct.name.toLowerCase().includes(q)) : list;
    return filtered.slice(0, 120);
  }, [selectedCountryCode, selectedStateCode, citySearch]);

  const countryObj = useMemo(() => Country.getCountryByCode(selectedCountryCode), [selectedCountryCode]);
  const stateObj = useMemo(
    () => (selectedCountryCode && selectedStateCode ? State.getStateByCodeAndCountry(selectedStateCode, selectedCountryCode) : undefined),
    [selectedCountryCode, selectedStateCode]
  );

  const emitStructured = (cName: string, sName: string, ctName: string) => {
    const parts = [ctName, sName, cName].map((p) => (p || '').trim()).filter(Boolean);
    onChange({
      formatted: parts.join(', '),
      countryName: cName,
      stateName: sName,
      cityName: ctName,
    });
  };

  if (manualMode) {
    return (
      <div className="space-y-2">
        <div className="relative">
          <input
            type="text"
            value={value}
            onChange={(e) =>
              onChange({
                formatted: e.target.value,
                countryName: '',
                stateName: '',
                cityName: e.target.value,
              })
            }
            placeholder="Enter your city, state, and country (e.g. Pune, Maharashtra, India)"
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]"
          />
          <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-2.5" />
        </div>
        <button
          type="button"
          onClick={() => setManualMode(false)}
          className="text-[11px] font-bold text-[#A84F70] hover:underline"
        >
          Back to Country / State / City dropdowns
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 p-3 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA]">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* Country */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block">
            Country
          </label>
          <div className="relative">
            <Search className="w-3 h-3 text-[#525666] absolute left-2.5 top-2" />
            <input
              type="text"
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
              placeholder="Filter country..."
              className="w-full pl-7 pr-2 py-1 text-[11px] rounded-t-lg border border-b-0 border-[#E9E4E5] bg-white text-[#243B5A] focus:outline-none"
            />
          </div>
          <select
            aria-label="Select Country"
            value={selectedCountryCode}
            onChange={(e) => {
              const nextIso = e.target.value;
              setSelectedCountryCode(nextIso);
              setSelectedStateCode('');
              setSelectedCityName('');
              const nextC = Country.getCountryByCode(nextIso)?.name || '';
              emitStructured(nextC, '', '');
            }}
            className="w-full px-2.5 py-2 rounded-b-lg border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
          >
            {countries.map((c) => (
              <option key={c.isoCode} value={c.isoCode}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* State / Region */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block">
            State / Region
          </label>
          <div className="relative">
            <Search className="w-3 h-3 text-[#525666] absolute left-2.5 top-2" />
            <input
              type="text"
              value={stateSearch}
              onChange={(e) => setStateSearch(e.target.value)}
              placeholder="Filter state..."
              className="w-full pl-7 pr-2 py-1 text-[11px] rounded-t-lg border border-b-0 border-[#E9E4E5] bg-white text-[#243B5A] focus:outline-none"
            />
          </div>
          <select
            aria-label="Select State"
            value={selectedStateCode}
            onChange={(e) => {
              const nextState = e.target.value;
              setSelectedStateCode(nextState);
              setSelectedCityName('');
              const stName = State.getStateByCodeAndCountry(nextState, selectedCountryCode)?.name || '';
              emitStructured(countryObj?.name || '', stName, '');
            }}
            className="w-full px-2.5 py-2 rounded-b-lg border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
          >
            <option value="">All / Select State</option>
            {states.map((s) => (
              <option key={s.isoCode} value={s.isoCode}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* City */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block">
            City
          </label>
          <div className="relative">
            <Search className="w-3 h-3 text-[#525666] absolute left-2.5 top-2" />
            <input
              type="text"
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              placeholder="Search city..."
              className="w-full pl-7 pr-2 py-1 text-[11px] rounded-t-lg border border-b-0 border-[#E9E4E5] bg-white text-[#243B5A] focus:outline-none"
            />
          </div>
          <select
            aria-label="Select City"
            value={selectedCityName}
            onChange={(e) => {
              const nextCity = e.target.value;
              setSelectedCityName(nextCity);
              emitStructured(countryObj?.name || '', stateObj?.name || '', nextCity);
            }}
            className="w-full px-2.5 py-2 rounded-b-lg border border-[#E9E4E5] text-xs bg-white text-[#243B5A]"
          >
            <option value="">Select City</option>
            {cities.map((ct) => (
              <option key={`${ct.name}-${ct.stateCode}`} value={ct.name}>
                {ct.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="text-[11px] text-[#243B5A]">
          Selected: <strong>{value || 'None selected yet'}</strong>
        </div>
        <button
          type="button"
          onClick={() => setManualMode(true)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A84F70] hover:underline"
        >
          <Edit3 className="w-3 h-3" />
          <span>Can&apos;t find your location? Enter manually.</span>
        </button>
      </div>
    </div>
  );
};
