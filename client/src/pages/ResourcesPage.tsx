import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { SupportResource } from '../types';
import { MaternalHealthPortal } from '../components/healthcare/MaternalHealthPortal';
import {
  HeartHandshake,
  Search,
  CheckCircle2,
  Phone,
  ExternalLink,
  MapPin,
  ShieldAlert,
  Heart,
  Baby,
  Smile,
  Clock,
  Users,
  Sparkles,
} from 'lucide-react';

interface ResourcesPageProps {
  initialSection?: 'MATERNAL' | 'DIRECTORY';
  initialCategory?: string;
}

export const ResourcesPage: React.FC<ResourcesPageProps> = ({
  initialSection = 'MATERNAL',
  initialCategory = 'ALL',
}) => {
  const [activeSection, setActiveSection] = useState<'MATERNAL' | 'DIRECTORY'>(initialSection);
  const [resources, setResources] = useState<SupportResource[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialSection) setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (initialCategory) setSelectedCategory(initialCategory);
  }, [initialCategory]);

  const fetchResources = async () => {
    try {
      setLoading(true);
      const res = await api.getResources(selectedCategory, searchQuery);
      setResources(res.resources || []);
    } catch (err) {
      console.error('Failed to load resources:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [selectedCategory]);

  const categories = [
    { id: 'ALL', label: 'All Resources', icon: HeartHandshake },
    { id: 'CHILDCARE', label: 'Childcare & Daycare', icon: Baby },
    { id: 'MENTAL_WELLBEING', label: 'Mental Wellbeing', icon: Smile },
    { id: 'HEALTHCARE', label: 'Maternal Healthcare', icon: Heart },
    { id: 'WORK_LIFE_BALANCE', label: 'Work-Life Balance', icon: Clock },
    { id: 'ELDERCARE', label: 'Eldercare & Family', icon: Users },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Top Mode Selector: Maternal Healthcare vs Directory */}
      <div className="flex items-center justify-between bg-white p-1.5 rounded-2xl border border-[#E9E4E5] shadow-xs max-w-lg">
        <button
          onClick={() => setActiveSection('MATERNAL')}
          className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${activeSection === 'MATERNAL'
              ? 'bg-[#243B5A] text-white shadow-xs'
              : 'text-[#243B5A]/80 hover:text-[#243B5A] hover:bg-[#F8E8ED]/50'
            }`}
        >
          <Baby className="w-4 h-4 text-[#D58AA0]" />
          <span>Maternal Care & Hospital Registry</span>
        </button>

        <button
          onClick={() => setActiveSection('DIRECTORY')}
          className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${activeSection === 'DIRECTORY'
              ? 'bg-[#243B5A] text-white shadow-xs'
              : 'text-[#243B5A]/80 hover:text-[#243B5A] hover:bg-[#F8E8ED]/50'
            }`}
        >
          <HeartHandshake className="w-4 h-4 text-[#7696B8]" />
          <span>Community Care Directory</span>
        </button>
      </div>

      {activeSection === 'MATERNAL' ? (
        <MaternalHealthPortal />
      ) : (
        <>
          {/* Header */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30 text-xs font-bold mb-2">
                <HeartHandshake className="w-3.5 h-3.5 text-[#7696B8]" />
                <span>Integrated Family Support Ecosystem</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
                Healthcare, Childcare & Family Directory
              </h2>
              <p className="mt-1 text-xs text-[#777985] max-w-2xl">
                Because a successful career comeback is built on reliable family care, emotional wellbeing, and clear health rights.
              </p>
            </div>
          </div>

          {/* Categories & Search */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 text-xs font-semibold">
              {categories.map((c) => {
                const Icon = c.icon;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCategory(c.id)}
                    className={`px-3.5 py-2 rounded-xl whitespace-nowrap transition-all flex items-center gap-1.5 ${selectedCategory === c.id
                        ? 'bg-skysoft-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                      }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => { e.preventDefault(); fetchResources(); }}
              className="w-full sm:w-64 relative"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search providers..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
              />
            </form>
          </div>

          {/* Resources Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {resources.length === 0 ? (
              <div className="col-span-full p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#777985] shadow-xs">
                No healthcare, childcare, or eldercare resources match your search or filter criteria. Try selecting "All Support" or clearing your search.
              </div>
            ) : (
              resources.map((item) => (
              <div
                key={item.id}
                className="p-6 rounded-3xl bg-white/95 border border-slate-200/80 shadow-soft hover:shadow-card transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {item.category.replace('_', ' ')}
                    </span>
                    {item.isVerified && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 flex items-center gap-1 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified Provider
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h3>

                  <p className="text-xs font-semibold text-brand-700 mt-1">
                    {item.providerName}
                  </p>

                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    <span>{item.location}</span>
                  </p>

                  <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                  {item.contactInfo && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.contactInfo}</span>
                    </div>
                  )}

                  {item.externalUrl && (
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 mt-2"
                    >
                      <span>Visit Resource Website</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )))}
          </div>

          {/* Medical & Legal Disclaimer Note */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Important Healthcare Notice:</strong> Career Bridge connects you to reputable verified community and telehealth directories. These listings are educational and do not provide medical diagnosis or replace personalized guidance from licensed medical, psychiatric, or legal professionals.
            </p>
          </div>
        </>
      )}
    </div>
  );
};

