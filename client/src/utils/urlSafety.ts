export type LessonResourceLinkType =
  | 'VIDEO'
  | 'DOCUMENTATION'
  | 'INTERACTIVE_EXERCISE'
  | 'EXTERNAL_TUTORIAL';

export interface LessonResourceLinkItem {
  id: string;
  lessonId?: string;
  courseId?: string;
  title: string;
  url: string;
  safeUrl: string | null;
  resourceType: string;
  typeLabel: string;
  sortOrder?: number;
}

const UNSAFE_SCHEME_PREFIXES = ['javascript:', 'data:', 'vbscript:', 'file:', 'about:'];

/**
 * Validates that a URL uses an explicit http:// or https:// protocol and valid host.
 * Rejects unsafe schemes (javascript:, data:, vbscript:, etc.) and malformed values
 * while preserving query strings, hashes, and paths verbatim.
 */
export function getSafeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (UNSAFE_SCHEME_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function formatLessonResourceTypeLabel(resourceType?: string | null): string {
  const norm = (resourceType || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (norm === 'VIDEO' || norm.includes('VIDEO')) return 'Video';
  if (norm === 'DOCUMENTATION' || norm.includes('DOC')) return 'Documentation';
  if (norm === 'INTERACTIVE_EXERCISE' || norm.includes('INTERACTIVE') || norm.includes('EXERCISE')) {
    return 'Interactive Exercise';
  }
  if (norm === 'COURSE') return 'Course';
  if (norm === 'EXTERNAL_TUTORIAL' || norm === 'TUTORIAL') return 'External Tutorial';
  return resourceType && resourceType.trim() ? resourceType.trim() : 'External Tutorial';
}

export function normalizeLearningResource<T extends Record<string, any>>(r: T): T & {
  resourceUrl: string;
  resource_url: string;
  resourceType: string;
  resource_type: string;
  isFree: boolean;
  is_free: boolean;
} {
  const resourceUrl = (r?.resourceUrl ?? r?.resource_url ?? '') as string;
  const resourceType = (r?.resourceType ?? r?.resource_type ?? 'tutorial') as string;
  const isFree = typeof r?.isFree === 'boolean' ? r.isFree : r?.is_free !== false;
  return {
    ...r,
    resourceUrl,
    resource_url: resourceUrl,
    resourceType,
    resource_type: resourceType,
    isFree,
    is_free: isFree,
  };
}

export function collectLessonResourceLinks(lessonEntry: {
  lesson?: any;
  resourceLinks?: any[];
}): LessonResourceLinkItem[] {
  const links: LessonResourceLinkItem[] = [];
  const seenUrls = new Set<string>();

  for (const raw of lessonEntry?.resourceLinks || []) {
    const url = typeof raw?.url === 'string' ? raw.url.trim() : '';
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    links.push({
      id: String(raw.id || url),
      lessonId: raw.lessonId,
      courseId: raw.courseId,
      title: raw.title || 'Tutorial Resource',
      url,
      safeUrl: getSafeExternalUrl(url),
      resourceType: raw.resourceType || 'EXTERNAL_TUTORIAL',
      typeLabel: formatLessonResourceTypeLabel(raw.resourceType),
      sortOrder: raw.sortOrder,
    });
  }

  const legacyUrl = typeof lessonEntry?.lesson?.resourceUrl === 'string'
    ? lessonEntry.lesson.resourceUrl.trim()
    : '';
  if (legacyUrl && !seenUrls.has(legacyUrl)) {
    links.push({
      id: `legacy-${lessonEntry.lesson?.id || 'lesson'}`,
      lessonId: lessonEntry.lesson?.id,
      courseId: lessonEntry.lesson?.courseId,
      title: lessonEntry.lesson?.title ? `${lessonEntry.lesson.title} Tutorial` : 'External Tutorial',
      url: legacyUrl,
      safeUrl: getSafeExternalUrl(legacyUrl),
      resourceType: 'EXTERNAL_TUTORIAL',
      typeLabel: 'External Tutorial',
      sortOrder: 999,
    });
  }

  return links;
}
