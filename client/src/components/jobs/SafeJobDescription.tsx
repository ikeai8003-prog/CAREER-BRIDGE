import React from 'react';

const ALLOWED_TAGS = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'h2', 'h3']);
const BLOCKED_CONTAINERS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'noscript', 'template']);

/**
 * Sanitizes rich HTML using a strict tag allowlist and strips every attribute
 * to prevent XSS while preserving headings, bold/italic, paragraphs, and lists.
 */
export function sanitizeJobHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';

  // Plain-text fallback: wrap lines into paragraphs cleanly
  if (!/<[a-zA-Z!/][^>]*>/.test(trimmed)) {
    return trimmed
      .split(/\r?\n\r?\n+/)
      .map((para) => `<p>${escapeHtml(para).replace(/\r?\n/g, '<br />')}</p>`)
      .join('');
  }

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(`<div>${trimmed}</div>`, 'text/html');
    const root = doc.body.firstElementChild;
    if (!root) return '';
    return Array.from(root.childNodes).map(serializeCleanNode).join('').trim();
  }

  // Regex fallback for non-DOM environments
  let safe = trimmed.replace(/<(script|style|iframe|object|embed|svg)[^>]*>[\s\S]*?<\/\1>/gi, '');
  safe = safe.replace(/<(\/?)([a-zA-Z0-9]+)(?:\s[^>]*)?>/g, (_m, slash, tag) => {
    let lower = String(tag).toLowerCase();
    if (lower === 'h1') lower = 'h2';
    if (lower === 'h4' || lower === 'h5' || lower === 'h6') lower = 'h3';
    if (lower === 'div') lower = 'p';
    if (!ALLOWED_TAGS.has(lower)) return '';
    if (lower === 'br') return slash ? '' : '<br />';
    return `<${slash ? '/' : ''}${lower}>`;
  });
  return safe;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeCleanNode(node: ChildNode): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }
  const el = node as Element;
  let tag = el.tagName.toLowerCase();
  if (BLOCKED_CONTAINERS.has(tag)) return '';
  if (tag === 'h1') tag = 'h2';
  else if (tag === 'h4' || tag === 'h5' || tag === 'h6') tag = 'h3';
  else if (tag === 'div') tag = 'p';

  const children = Array.from(el.childNodes).map(serializeCleanNode).join('');
  if (!ALLOWED_TAGS.has(tag)) {
    return children;
  }
  if (tag === 'br') {
    return '<br />';
  }
  return `<${tag}>${children}</${tag}>`;
}

export function stripHtmlToText(raw: string | null | undefined): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<(br|\/p|\/li|\/h2|\/h3|\/div)\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const SafeJobDescription: React.FC<{
  html?: string | null;
  className?: string;
}> = ({ html, className = '' }) => {
  const cleanHtml = React.useMemo(() => sanitizeJobHtml(html), [html]);

  return (
    <div
      className={`text-xs sm:text-sm text-[#243B5A] leading-relaxed space-y-2 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-[#243B5A] [&_h2]:mt-3 [&_h2]:mb-1 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-[#243B5A] [&_h3]:mt-2.5 [&_h3]:mb-1 [&_p]:text-[#3B4256] [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_strong]:font-bold [&_strong]:text-[#243B5A] [&_b]:font-bold [&_b]:text-[#243B5A] [&_em]:italic ${className}`}
      dangerouslySetInnerHTML={{ __html: cleanHtml }}
    />
  );
};

