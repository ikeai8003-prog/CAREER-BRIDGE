import React from 'react';

/** Minimal, safe formatting: **bold** and bullet lines. No HTML injection. */
export const Formatted: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split('\n').map((line, i) => {
      const bullet = /^\s*[-*•]\s+/.test(line);
      const clean = line.replace(/^\s*[-*•]\s+/, '');
      // **bold** and *italic* (no HTML is ever injected)
      const parts = clean.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((p, j) =>
        p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <strong key={j}>{p.slice(2, -2)}</strong>
          : p.startsWith('*') && p.endsWith('*') && p.length > 2 ? <em key={j}>{p.slice(1, -1)}</em>
          : <React.Fragment key={j}>{p}</React.Fragment>);
      if (!clean.trim()) return <div key={i} className="h-2" />;
      return bullet
        ? <div key={i} className="flex gap-2 pl-1"><span className="text-[#A84F70]">•</span><span>{parts}</span></div>
        : <p key={i}>{parts}</p>;
    })}
  </>
);
