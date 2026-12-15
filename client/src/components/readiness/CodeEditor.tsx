import React, { useLayoutEffect, useRef } from 'react';

interface Props {
  labelledBy: string; language: string; examples: { input: string; output: string }[];
  value: string; disabled: boolean; onChange: (v: string) => void;
}

/** Plain code box: Tab indents, Enter keeps the indent, Escape then Tab moves on (so keyboard users are not trapped). */
export const CodeEditor: React.FC<Props> = ({ labelledBy, language, examples, value, disabled, onChange }) => {
  const box = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);
  const leaving = useRef(false);
  useLayoutEffect(() => {
    if (caret.current !== null && box.current) { box.current.setSelectionRange(caret.current, caret.current); caret.current = null; }
  }, [value]);

  const insert = (text: string) => {
    const { selectionStart: from, selectionEnd: to } = box.current!;
    if (value.length + text.length > 3000) return;
    caret.current = from + text.length;
    onChange(value.slice(0, from) + text + value.slice(to));
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { leaving.current = true; return; }
    if (e.key === 'Tab' && !e.shiftKey && !leaving.current) { e.preventDefault(); insert('    '); }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      const line = value.slice(0, box.current!.selectionStart).split('\n').pop() || '';
      e.preventDefault();
      insert('\n' + (line.match(/^\s*/)?.[0] || '') + (/[:{]\s*$/.test(line) ? '    ' : ''));
    }
    leaving.current = false;
  };

  return (
    <div className="space-y-3">
      {examples.length > 0 && (
        <div className="overflow-x-auto">
          <table className="text-sm text-left"><thead className="text-xs text-[#4F6B8A]"><tr><th className="pr-6 font-semibold">Example input</th><th className="font-semibold">Expected result</th></tr></thead>
            <tbody className="font-mono text-xs align-top">{examples.map((e, i) => <tr key={i}><td className="pr-6 py-1 whitespace-pre-wrap">{e.input || '(none)'}</td><td className="py-1 whitespace-pre-wrap">{e.output}</td></tr>)}</tbody></table>
        </div>
      )}
      <textarea ref={box} aria-labelledby={labelledBy} aria-describedby="code-help" rows={14} maxLength={3000} disabled={disabled} value={value} wrap="off"
        onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off"
        className="select-text w-full p-3 rounded-xl bg-slate-900 text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#A84F70]" />
      <p id="code-help" className="text-xs text-[#4F6B8A]">Write your {language} code here. It is read by the AI assessor, not run, so check it against the examples. Press Escape, then Tab, to leave the box.</p>
    </div>
  );
};
