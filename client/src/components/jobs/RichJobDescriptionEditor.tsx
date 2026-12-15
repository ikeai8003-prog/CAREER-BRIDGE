import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Plus,
  X,
} from 'lucide-react';
import { sanitizeJobHtml } from './SafeJobDescription';

interface RichJobDescriptionEditorProps {
  value: string;
  onChange: (sanitizedHtml: string) => void;
  placeholder?: string;
}

export const RichJobDescriptionEditor: React.FC<RichJobDescriptionEditorProps> = ({
  value,
  onChange,
  placeholder = 'Write a clear, welcoming job description using headings, bold highlights, and bullet points...',
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastAppliedRef = useRef<string>(value || '');

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastAppliedRef.current && el.innerHTML !== value) {
      el.innerHTML = sanitizeJobHtml(value || '');
      lastAppliedRef.current = el.innerHTML;
    }
  }, [value]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeJobHtml(el.innerHTML);
    lastAppliedRef.current = sanitized;
    onChange(sanitized);
  };

  const applyFormat = (command: string, commandVal?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(command, false, commandVal);
    } catch {
      // Fallback for test environments without full execCommand implementation
    }
    emitChange();
  };

  return (
    <div className="rounded-2xl border border-[#DDD5D7] bg-white overflow-hidden focus-within:border-[#243B5A] focus-within:ring-1 focus-within:ring-[#243B5A]/20">
      {/* Toolbar */}
      <div
        role="toolbar"
        aria-label="Job description formatting toolbar"
        className="flex flex-wrap items-center gap-1 px-3 py-2 bg-[#FAF7F8] border-b border-[#E9E4E5]"
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat('formatBlock', 'h2');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#243B5A] hover:bg-white border border-transparent hover:border-[#DDD5D7]"
          title="Heading"
        >
          <Heading2 className="w-3.5 h-3.5" />
          <span>H2</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat('formatBlock', 'h3');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#243B5A] hover:bg-white border border-transparent hover:border-[#DDD5D7]"
          title="Subheading"
        >
          <Heading3 className="w-3.5 h-3.5" />
          <span>H3</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat('formatBlock', 'p');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#243B5A] hover:bg-white border border-transparent hover:border-[#DDD5D7]"
          title="Paragraph"
        >
          <Pilcrow className="w-3.5 h-3.5" />
          <span>Paragraph</span>
        </button>

        <span className="w-px h-4 bg-[#DDD5D7] mx-1" />

        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat('bold');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#243B5A] hover:bg-white border border-transparent hover:border-[#DDD5D7]"
          title="Bold"
          aria-label="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
          <span>Bold</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat('italic');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#243B5A] hover:bg-white border border-transparent hover:border-[#DDD5D7]"
          title="Italic"
          aria-label="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
          <span>Italic</span>
        </button>

        <span className="w-px h-4 bg-[#DDD5D7] mx-1" />

        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat('insertUnorderedList');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#243B5A] hover:bg-white border border-transparent hover:border-[#DDD5D7]"
          title="Bullet list"
          aria-label="Bullet list"
        >
          <List className="w-3.5 h-3.5" />
          <span>Bullets</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat('insertOrderedList');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#243B5A] hover:bg-white border border-transparent hover:border-[#DDD5D7]"
          title="Numbered list"
          aria-label="Numbered list"
        >
          <ListOrdered className="w-3.5 h-3.5" />
          <span>Numbered</span>
        </button>
      </div>

      {/* Editable surface */}
      <div className="relative">
        {!value && (
          <div className="pointer-events-none absolute top-3 left-3.5 text-xs text-slate-400">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Rich job description editor"
          onInput={emitChange}
          onBlur={emitChange}
          className="min-h-[160px] max-h-[360px] overflow-y-auto px-3.5 py-3 text-xs sm:text-sm text-[#243B5A] leading-relaxed focus:outline-none [&_h2]:text-base [&_h2]:font-bold [&_h2]:mt-2 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1 [&_strong]:font-bold [&_b]:font-bold [&_em]:italic"
        />
      </div>
    </div>
  );
};

interface BulletListBuilderProps {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  required?: boolean;
  helperText?: string;
}

export const BulletListBuilder: React.FC<BulletListBuilderProps> = ({
  label,
  items,
  onChange,
  placeholder = 'Add bullet point and press Enter...',
  required = false,
  helperText,
}) => {
  const [draft, setDraft] = useState('');

  const addItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!items.includes(trimmed)) {
      onChange([...items, trimmed]);
    }
    setDraft('');
  };

  const removeItem = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <label className="block font-bold text-[#243B5A]">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      {helperText && <p className="text-[11px] text-[#525666]">{helperText}</p>}

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-white text-xs text-[#243B5A] focus:outline-none focus:border-[#243B5A]"
        />
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40 text-xs font-bold hover:bg-[#F1DAE2]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>

      {items.length > 0 && (
        <ul className="space-y-1.5 pt-1">
          {items.map((item, idx) => (
            <li
              key={`${item}-${idx}`}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F8] border border-[#EFE9EB] text-xs text-[#243B5A]"
            >
              <span className="flex items-start gap-2">
                <span className="text-[#A84F70] font-bold">•</span>
                <span>{item}</span>
              </span>
              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="p-1 rounded-lg hover:bg-rose-50 text-[#525666] hover:text-rose-700"
                title="Remove point"
                aria-label={`Remove ${item}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

