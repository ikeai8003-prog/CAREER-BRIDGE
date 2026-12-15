import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { LearningResource, LearningProgress } from '../types';
import { LearningVideoWorkspace } from '../components/learning/LearningVideoWorkspace';
import { getSafeExternalUrl, normalizeLearningResource, formatLessonResourceTypeLabel } from '../utils/urlSafety';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Sparkles,
  ExternalLink,
  Search,
  RotateCw,
  AlertCircle,
  Video,
  FileText,
  Tag,
  Globe,
  Filter,
  X,
  GraduationCap,
  Layers,
  Bookmark,
  BookmarkCheck,
} from 'lucide-react';

interface LearningPageProps {
  initialView?: 'catalog' | 'enrolled' | 'saved' | 'videos';
}

export const LearningPage: React.FC<LearningPageProps> = ({ initialView = 'videos' }) => {
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [myProgress, setMyProgress] = useState<LearningProgress[]>([]);
  const [stats, setStats] = useState({ totalEnrolled: 0, completedCount: 0, inProgressCount: 0 });
  const [activeTab, setActiveTab] = useState<'catalog' | 'enrolled' | 'saved' | 'videos'>(initialView);

  // Sync tab with initialView if prop updates
  useEffect(() => {
    if (initialView) {
      setActiveTab(initialView);
    }
  }, [initialView]);

  // Saved / Bookmarked resources persisted in DB
  const [savedResourceIds, setSavedResourceIds] = useState<string[]>([]);

  const fetchSavedLearningItems = async () => {
    try {
      const res = await api.getSavedLearningItems();
      const ids = (res.resourceIds || []).map((rid: any) => String(rid));
      setSavedResourceIds(ids);
    } catch {
      // Fallback gracefully if unauthenticated
    }
  };

  const toggleSaveResource = async (id: string | number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const strId = String(id);
    const alreadySaved = savedResourceIds.includes(strId);
    setSavedResourceIds((prev) =>
      alreadySaved ? prev.filter((item) => item !== strId) : [...prev, strId]
    );
    try {
      if (alreadySaved) {
        await api.removeSavedLearningItem('RESOURCE', strId);
      } else {
        await api.saveLearningItem('RESOURCE', strId);
      }
    } catch (err) {
      // Revert optimistic state if persistence fails
      setSavedResourceIds((prev) =>
        alreadySaved ? [...prev, strId] : prev.filter((item) => item !== strId)
      );
      console.warn('Could not persist saved learning item:', err);
    }
  };

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('ALL');
  const [selectedResourceType, setSelectedResourceType] = useState<string>('ALL');
  const [isFreeOnly, setIsFreeOnly] = useState<boolean>(false);

  // Status States
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  /**
   * Fetch learning resources from the backend MySQL database.
   */
  const fetchLearningResources = async (showRefreshing = false) => {
    try {
      if (showRefreshing) setIsRefreshing(true);
      else setLoading(true);
      setError(null);

      const res = await api.getLearningResources();
      if (res && res.resources) {
        setResources(res.resources.map((r: any) => normalizeLearningResource(r)));
      } else {
        setResources([]);
      }
    } catch (err: any) {
      console.error('Failed to fetch learning resources:', err);
      setError(
        err?.message || 'Unable to load learning resources at this time. Please check your network and retry.'
      );
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  /**
   * Fetch user enrollment progress if authenticated.
   */
  const fetchUserProgress = async () => {
    try {
      const progressRes = await api.getMyLearningProgress().catch(() => ({
        progress: [],
        stats: { totalEnrolled: 0, completedCount: 0, inProgressCount: 0 },
      })) as any;
      setMyProgress(progressRes.progress || progressRes.enrollments || []);
      setStats(progressRes.stats || { totalEnrolled: 0, completedCount: 0, inProgressCount: 0 });
    } catch (err) {
      console.warn('Could not load user progress:', err);
    }
  };

  // Initial load from Spring Boot + MySQL API
  useEffect(() => {
    try {
      const focusedSkill = sessionStorage.getItem('careerbridge_learning_skill_focus');
      if (focusedSkill) {
        setSearchQuery(focusedSkill);
        sessionStorage.removeItem('careerbridge_learning_skill_focus');
      }
    } catch {
      // ignore storage issues
    }
    fetchLearningResources();
    fetchUserProgress();
    fetchSavedLearningItems();
  }, []);

  // Dynamically extract distinct categories and platforms from actual database records
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    resources.forEach((r) => {
      if (r.category) set.add(r.category.trim());
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [resources]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>();
    resources.forEach((r) => {
      if (r.platform) set.add(r.platform.trim());
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [resources]);

  const availableDifficulties = useMemo(() => {
    const standardOrder = ['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'];
    const set = new Set<string>(standardOrder);
    resources.forEach((r) => {
      if (r.difficulty) {
        const d = r.difficulty.trim();
        set.add(d.charAt(0).toUpperCase() + d.slice(1).toLowerCase());
      }
    });
    const ordered = standardOrder.filter((lvl) => set.has(lvl));
    const extras = Array.from(set).filter((lvl) => !standardOrder.includes(lvl)).sort();
    return ['ALL', ...ordered, ...extras];
  }, [resources]);

  const availableResourceTypes = useMemo(() => {
    const set = new Set<string>();
    resources.forEach((r) => {
      if (r.resource_type) {
        const t = r.resource_type.trim();
        set.add(t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());
      }
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [resources]);

  // Filter actual data fetched from MySQL database
  const filteredResources = useMemo(() => {
    return resources.filter((item) => {
      // 1. Search Query (title, skill, description, or platform)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = item.title?.toLowerCase().includes(q);
        const matchesSkill = item.skill?.toLowerCase().includes(q);
        const matchesDesc = item.description?.toLowerCase().includes(q);
        const matchesPlatform = item.platform?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesSkill && !matchesDesc && !matchesPlatform) {
          return false;
        }
      }

      // 2. Category Filter
      if (selectedCategory !== 'ALL' && item.category?.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }

      // 3. Platform Filter
      if (selectedPlatform !== 'ALL' && item.platform?.toLowerCase() !== selectedPlatform.toLowerCase()) {
        return false;
      }

      // 4. Difficulty Filter
      if (selectedDifficulty !== 'ALL' && item.difficulty?.toLowerCase() !== selectedDifficulty.toLowerCase()) {
        return false;
      }

      // 5. Resource Type Filter
      if (selectedResourceType !== 'ALL' && item.resource_type?.toLowerCase() !== selectedResourceType.toLowerCase()) {
        return false;
      }

      // 6. Free Resources Filter
      if (isFreeOnly && !item.is_free) {
        return false;
      }

      return true;
    });
  }, [
    resources,
    searchQuery,
    selectedCategory,
    selectedPlatform,
    selectedDifficulty,
    selectedResourceType,
    isFreeOnly,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'ALL' ||
    selectedPlatform !== 'ALL' ||
    selectedDifficulty !== 'ALL' ||
    selectedResourceType !== 'ALL' ||
    isFreeOnly;

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedPlatform('ALL');
    setSelectedDifficulty('ALL');
    setSelectedResourceType('ALL');
    setIsFreeOnly(false);
  };

  /**
   * Helper to render resource type icon and friendly label
   */
  const renderResourceTypeBadge = (type: string) => {
    const normalized = (type || '').toLowerCase();
    if (normalized.includes('video')) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30">
          <Video className="w-3 h-3 text-[#46617E]" />
          <span>Video</span>
        </span>
      );
    }
    if (normalized.includes('course')) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40">
          <BookOpen className="w-3 h-3 text-[#A84F70]" />
          <span>Course</span>
        </span>
      );
    }
    if (normalized.includes('interactive') || normalized.includes('exercise')) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
          <Sparkles className="w-3 h-3 text-indigo-600" />
          <span>Interactive Exercise</span>
        </span>
      );
    }
    if (normalized.includes('doc')) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          <FileText className="w-3 h-3 text-emerald-600" />
          <span>Documentation</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
        <FileText className="w-3 h-3 text-slate-500" />
        <span>{formatLessonResourceTypeLabel(type)}</span>
      </span>
    );
  };

  /**
   * Helper to render difficulty indicator
   */
  const renderDifficultyBadge = (difficulty: string) => {
    const normalized = (difficulty || '').toLowerCase();
    if (normalized.includes('beginner')) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/80">
          Beginner
        </span>
      );
    }
    if (normalized.includes('easy')) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200/80">
          Easy
        </span>
      );
    }
    if (normalized.includes('intermediate')) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80">
          Intermediate
        </span>
      );
    }
    if (normalized.includes('expert')) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200/80">
          Expert
        </span>
      );
    }
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F8E8ED] text-[#243B5A] border border-[#D58AA0]/40">
        {difficulty || 'Advanced'}
      </span>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* 1. Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#243B5A] text-xs font-bold mb-2 border border-[#D58AA0]/30">
            <BookOpen className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Fast-Track Skills & Learning</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#D58AA0]" />
            <span className="text-emerald-700 flex items-center gap-1 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Verified Catalog
            </span>
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            Skills & Learning Resources
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#525666] max-w-2xl leading-relaxed">
            Curated, high-impact tutorials, courses, and returnship preparatory guides to fast-track modern technical and workplace competencies.
          </p>
        </div>

        {/* View Switcher & Live Refresh */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => fetchLearningResources(true)}
            disabled={isRefreshing || loading}
            className="p-2.5 rounded-2xl bg-white border border-[#E9E4E5] hover:bg-[#F8E8ED]/40 text-[#243B5A] text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-60"
            title="Refresh learning catalog"
            aria-label="Refresh learning data"
          >
            <RotateCw className={`w-3.5 h-3.5 text-[#A84F70] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <div className="flex flex-wrap bg-[#F8E8ED]/35 border border-[#E9E4E5] p-1.5 rounded-2xl text-xs font-bold">
            <button
              onClick={() => setActiveTab('videos')}
              className={`px-3.5 py-2 rounded-xl transition-all ${
                activeTab === 'videos'
                  ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                  : 'text-[#525666] hover:text-[#243B5A]'
              }`}
            >
              Video Courses
            </button>
            <button
              onClick={() => setActiveTab('catalog')}
              className={`px-3.5 py-2 rounded-xl transition-all ${
                activeTab === 'catalog'
                  ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                  : 'text-[#525666] hover:text-[#243B5A]'
              }`}
            >
              Explore All ({resources.length})
            </button>
            <button
              onClick={() => setActiveTab('enrolled')}
              className={`px-3.5 py-2 rounded-xl transition-all ${
                activeTab === 'enrolled'
                  ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                  : 'text-[#525666] hover:text-[#243B5A]'
              }`}
            >
              My Learning ({myProgress.length})
            </button>
            <button
              onClick={() => setActiveTab('saved')}
              className={`px-3.5 py-2 rounded-xl transition-all ${
                activeTab === 'saved'
                  ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                  : 'text-[#525666] hover:text-[#243B5A]'
              }`}
            >
              Saved ({savedResourceIds.length})
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'videos' && <LearningVideoWorkspace />}

      {/* 2. Overview Statistics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F8E8ED] text-[#243B5A] flex items-center justify-center font-bold shrink-0">
            <BookOpen className="w-5 h-5 text-[#243B5A]" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#525666] uppercase">Available Courses</span>
            <h4 className="text-lg font-black text-[#243B5A]">{resources.length} Modules</h4>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold shrink-0">
            <Sparkles className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#525666] uppercase">Free Resources</span>
            <h4 className="text-lg font-black text-[#243B5A]">
              {resources.filter((r) => r.is_free).length} Free
            </h4>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E8F0F8] text-[#46617E] flex items-center justify-center font-bold shrink-0">
            <Layers className="w-5 h-5 text-[#46617E]" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#525666] uppercase">Categories</span>
            <h4 className="text-lg font-black text-[#243B5A]">
              {Math.max(0, availableCategories.length - 1)} Fields
            </h4>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold shrink-0">
            <Globe className="w-5 h-5 text-[#A84F70]" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#525666] uppercase">Platforms</span>
            <h4 className="text-lg font-black text-[#243B5A]">
              {Math.max(0, availablePlatforms.length - 1)} Providers
            </h4>
          </div>
        </div>
      </div>

      {/* 3. Catalog View with Dynamic Filters & Resource Cards */}
      {activeTab === 'catalog' && (
        <div className="space-y-6">
          {/* Filter and Search Panel */}
          <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            {/* Top row: Search input + Results summary */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#525666] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by course title, skill (e.g. Python, SQL, JavaScript), platform..."
                  className="w-full pl-10 pr-10 py-2.5 rounded-2xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#D58AA0] focus:border-transparent bg-[#FFFCFA] font-medium text-[#292D35]"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 top-3 text-[#525666] hover:text-[#243B5A]"
                    aria-label="Clear search query"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {hasActiveFilters && (
                <button
                  onClick={handleResetFilters}
                  className="px-3.5 py-2.5 rounded-2xl border border-[#D58AA0]/40 text-[#A84F70] hover:bg-[#F8E8ED] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear Filters</span>
                </button>
              )}
            </div>

            {/* Bottom row: Multi-dimensional Select Filters */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-[#E9E4E5]">
              {/* Category Filter */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#525666] mb-1">
                  Category
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#D58AA0]"
                >
                  <option value="ALL">All Categories</option>
                  {availableCategories
                    .filter((c) => c !== 'ALL')
                    .map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                </select>
              </div>

              {/* Platform Filter */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#525666] mb-1">
                  Platform
                </label>
                <select
                  value={selectedPlatform}
                  onChange={(e) => setSelectedPlatform(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#D58AA0]"
                >
                  <option value="ALL">All Platforms</option>
                  {availablePlatforms
                    .filter((p) => p !== 'ALL')
                    .map((plat) => (
                      <option key={plat} value={plat}>
                        {plat}
                      </option>
                    ))}
                </select>
              </div>

              {/* Difficulty Filter */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#525666] mb-1">
                  Difficulty
                </label>
                <select
                  value={selectedDifficulty}
                  onChange={(e) => setSelectedDifficulty(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#D58AA0]"
                >
                  <option value="ALL">All Difficulties</option>
                  {availableDifficulties
                    .filter((d) => d !== 'ALL')
                    .map((diff) => (
                      <option key={diff} value={diff}>
                        {diff}
                      </option>
                    ))}
                </select>
              </div>

              {/* Resource Type Filter */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#525666] mb-1">
                  Resource Type
                </label>
                <select
                  value={selectedResourceType}
                  onChange={(e) => setSelectedResourceType(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] focus:outline-none focus:ring-1 focus:ring-[#D58AA0]"
                >
                  <option value="ALL">All Types</option>
                  {availableResourceTypes
                    .filter((t) => t !== 'ALL')
                    .map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                </select>
              </div>

              {/* Free Resources Toggle */}
              <div className="col-span-2 sm:col-span-1 flex flex-col justify-end">
                <label
                  onClick={() => setIsFreeOnly(!isFreeOnly)}
                  className={`w-full py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-2 select-none ${
                    isFreeOnly
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 shadow-2xs'
                      : 'border-[#E9E4E5] bg-[#FFFCFA] text-[#525666] hover:text-[#243B5A]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isFreeOnly}
                    onChange={(e) => setIsFreeOnly(e.target.checked)}
                    className="rounded border-[#E9E4E5] text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Free Only</span>
                </label>
              </div>
            </div>

            {/* Results Counter Bar */}
            <div className="pt-2 flex items-center justify-between text-xs text-[#525666]">
              <div>
                Showing <strong className="text-[#243B5A]">{filteredResources.length}</strong> of{' '}
                <strong className="text-[#243B5A]">{resources.length}</strong> learning resources available
              </div>
              {hasActiveFilters && (
                <span className="text-[11px] text-[#A84F70] font-semibold">Active filters applied</span>
              )}
            </div>
          </div>

          {/* 4. Loading Indicator */}
          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col justify-between h-72 animate-pulse space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <div className="h-5 w-16 bg-[#F8E8ED] rounded-full" />
                      <div className="h-5 w-14 bg-emerald-50 rounded-full" />
                    </div>
                    <div className="h-5 w-4/5 bg-slate-200 rounded-lg" />
                    <div className="h-4 w-1/2 bg-slate-100 rounded-lg" />
                    <div className="space-y-1.5 pt-2">
                      <div className="h-3 w-full bg-slate-100 rounded" />
                      <div className="h-3 w-5/6 bg-slate-100 rounded" />
                      <div className="h-3 w-2/3 bg-slate-100 rounded" />
                    </div>
                  </div>
                  <div className="h-10 w-full bg-[#F8E8ED]/60 rounded-xl" />
                </div>
              ))}
            </div>
          )}

          {/* 5. Error State with Retry Button */}
          {!loading && error && (
            <div className="p-8 rounded-3xl bg-rose-50/80 border border-rose-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-rose-900">
                Unable to Load Learning Resources
              </h3>
              <p className="text-xs text-rose-700 max-w-md mx-auto leading-relaxed">{error}</p>
              <div className="pt-2">
                <button
                  onClick={() => fetchLearningResources(false)}
                  className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs inline-flex items-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Retry Fetching Resources</span>
                </button>
              </div>
            </div>
          )}

          {/* 6. Empty State (No records found matching filters) */}
          {!loading && !error && filteredResources.length === 0 && (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">No Learning Resources Found</h3>
              <p className="text-xs text-[#525666] max-w-md mx-auto leading-relaxed">
                {resources.length === 0
                  ? 'No learning resources are currently available. Check back soon for new additions.'
                  : 'No resources match your active search or filter criteria. Try adjusting your search or clearing filters.'}
              </p>
              {hasActiveFilters && (
                <div className="pt-2">
                  <button
                    onClick={handleResetFilters}
                    className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
                  >
                    Reset All Filters
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 7. Responsive Card Grid (3-4 on desktop, 2 on tablet, 1 on mobile) */}
          {!loading && !error && filteredResources.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredResources.map((resource) => (
                <div
                  key={resource.id}
                  className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card hover:shadow-lg transition-all flex flex-col justify-between h-full group hover:-translate-y-0.5"
                >
                  {/* Card Header & Body */}
                  <div>
                    {/* Top Meta row: Resource type + Free/Paid Badge + Bookmark Toggle */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div>{renderResourceTypeBadge(resource.resource_type)}</div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            resource.is_free
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                              : 'bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40'
                          }`}
                        >
                          {resource.is_free ? 'Free' : 'Paid'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => toggleSaveResource(resource.id, e)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            savedResourceIds.includes(String(resource.id))
                              ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]'
                              : 'bg-white border-[#E9E4E5] text-[#525666] hover:text-[#243B5A] hover:border-[#7696B8]'
                          }`}
                          title={savedResourceIds.includes(String(resource.id)) ? 'Saved' : 'Save for later'}
                          aria-label="Bookmark resource"
                        >
                          {savedResourceIds.includes(String(resource.id)) ? (
                            <BookmarkCheck className="w-3.5 h-3.5 fill-[#A84F70]" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Course or Tutorial Title */}
                    <h3 className="font-serif text-base font-bold text-[#243B5A] leading-snug line-clamp-2 group-hover:text-[#1B2E46] transition-colors">
                      {resource.title}
                    </h3>

                    {/* Skill Name Tag */}
                    <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30">
                        <Tag className="w-3 h-3 text-[#A84F70]" />
                        <span>{resource.skill}</span>
                      </span>

                      {/* Difficulty Level */}
                      <div>{renderDifficultyBadge(resource.difficulty)}</div>
                    </div>

                    {/* Platform & Category */}
                    <div className="mt-3 pt-3 border-t border-[#E9E4E5]/80 flex items-center justify-between text-[11px] text-[#525666]">
                      <div className="flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 text-[#46617E]" />
                        <span className="font-semibold text-[#243B5A]">{resource.platform}</span>
                      </div>
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                        {resource.category}
                      </span>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-[#525666] mt-3 line-clamp-3 leading-relaxed">
                      {resource.description}
                    </p>
                  </div>

                  {/* Card Action Footer: Start Learning Button */}
                  <div className="mt-6 pt-4 border-t border-[#E9E4E5]">
                    {(() => {
                      const safeUrl = getSafeExternalUrl(resource.resourceUrl ?? resource.resource_url);
                      return safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="relative z-10 pointer-events-auto w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70] text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 group/btn"
                        >
                          <span>Start Learning</span>
                          <ExternalLink className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform text-[#D58AA0]" />
                        </a>
                      ) : (
                        <span
                          aria-disabled="true"
                          className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Tutorial link unavailable</span>
                        </span>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. Enrolled Tracks View (Preserved for registered user tracking) */}
      {activeTab === 'enrolled' && (
        <div className="space-y-4">
          {myProgress.length > 0 ? (
            myProgress.map((item) => (
              <div
                key={item.id}
                className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
              >
                <div className="max-w-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {item.course?.category || 'General'}
                    </span>
                    {item.status === 'COMPLETED' ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed & Added to Passport
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        In Progress
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-[#243B5A]">
                    {item.course?.title || 'Learning Module'}
                  </h3>
                  <p className="text-xs text-[#525666] mt-0.5">
                    {item.course?.provider || 'Career Bridge'} • {item.course?.duration || 'Self-Paced'}
                  </p>
                  <p className="text-xs text-[#525666] mt-2">{item.course?.description}</p>
                </div>

                <div className="w-full md:w-64 space-y-2">
                  <div className="flex justify-between text-xs font-bold text-[#243B5A]">
                    <span>
                      {item.completedLessons} of {item.totalLessons} Lessons
                    </span>
                    <span className="text-[#A84F70]">{item.progressPercent}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-[#243B5A] h-2.5 rounded-full transition-all duration-300"
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>

                  {(() => {
                    const safeCourseUrl = getSafeExternalUrl(item.course?.url);
                    return safeCourseUrl ? (
                      <a
                        href={safeCourseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="relative z-10 pointer-events-auto w-full py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70] text-white text-xs font-bold shadow-xs transition-colors mt-2 flex items-center justify-center gap-1.5"
                      >
                        <span>Continue Module</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#D58AA0]" />
                      </a>
                    ) : null;
                  })()}
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-[#525666] text-xs space-y-3">
              <GraduationCap className="w-8 h-8 text-[#A84F70] mx-auto" />
              <p>You haven't enrolled in any tracks yet. Browse the course catalog above to start learning.</p>
              <button
                onClick={() => setActiveTab('catalog')}
                className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Browse Resources Catalog
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5. Saved Resources View (User Bookmarks) */}
      {activeTab === 'saved' && (
        <div className="space-y-6">
          {resources.filter((r) => savedResourceIds.includes(String(r.id))).length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {resources
                .filter((r) => savedResourceIds.includes(String(r.id)))
                .map((resource) => (
                  <div
                    key={resource.id}
                    className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card hover:shadow-lg transition-all flex flex-col justify-between h-full group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div>{renderResourceTypeBadge(resource.resource_type)}</div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              resource.is_free
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                                : 'bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40'
                            }`}
                          >
                            {resource.is_free ? 'Free' : 'Paid'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => toggleSaveResource(resource.id, e)}
                            className="p-1.5 rounded-lg border bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]"
                            title="Remove from saved"
                            aria-label="Remove from saved"
                          >
                            <BookmarkCheck className="w-3.5 h-3.5 fill-[#A84F70]" />
                          </button>
                        </div>
                      </div>

                      <h3 className="font-serif text-base font-bold text-[#243B5A] leading-snug line-clamp-2">
                        {resource.title}
                      </h3>

                      <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30">
                          <Tag className="w-3 h-3 text-[#A84F70]" />
                          <span>{resource.skill}</span>
                        </span>
                        <div>{renderDifficultyBadge(resource.difficulty)}</div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-[#E9E4E5]/80 flex items-center justify-between text-[11px] text-[#525666]">
                        <div className="flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5 text-[#46617E]" />
                          <span className="font-semibold text-[#243B5A]">{resource.platform}</span>
                        </div>
                        <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                          {resource.category}
                        </span>
                      </div>

                      <p className="text-xs text-[#525666] mt-3 line-clamp-3 leading-relaxed">
                        {resource.description}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#E9E4E5]">
                      {(() => {
                        const safeUrl = getSafeExternalUrl(resource.resourceUrl ?? resource.resource_url);
                        return safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="relative z-10 pointer-events-auto w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A84F70] text-white text-xs font-bold shadow-xs transition-all flex items-center justify-center gap-1.5 group/btn"
                          >
                            <span>Start Learning</span>
                            <ExternalLink className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform text-[#D58AA0]" />
                          </a>
                        ) : (
                          <span
                            aria-disabled="true"
                            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Tutorial link unavailable</span>
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-[#525666] text-xs space-y-3">
              <Bookmark className="w-8 h-8 text-[#A84F70] mx-auto" />
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">No Saved Resources Yet</h3>
              <p className="max-w-md mx-auto leading-relaxed">
                You haven't bookmarked any courses or tutorials yet. Browse the catalog and click the bookmark icon on any card to save it for quick access here.
              </p>
              <button
                onClick={() => setActiveTab('catalog')}
                className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Explore All Learning
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
