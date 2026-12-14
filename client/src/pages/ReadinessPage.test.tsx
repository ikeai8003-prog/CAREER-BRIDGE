import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ReadinessPage } from './ReadinessPage';
import api from '../services/api';
import { HoldTimer } from '../services/proctor';

const paper: any = {
  id: 'r1', targetRole: 'QA Tester', level: 'Beginner', secondsLeft: 600, mode: 'PRACTICE', violations: 0, maxViolations: 3, answers: [],
  questions: [
    { type: 'single', skill: 'SQL', question: 'Pick b', marks: 1, options: ['a', 'b', 'c', 'd'] },
    { type: 'written', skill: 'Bug reports', question: 'Explain', marks: 4 },
  ],
};
const result: any = {
  id: 'r1', targetRole: 'QA Tester', level: 'Beginner', score: 40, band: 'BUILDING', submittedAt: '2026-01-01T00:00:00Z', marks: 2, maxMarks: 5, mode: 'PRACTICE', integrity: null, endReason: 'SUBMITTED', events: [],
  skills: ['Bug reports', 'Agile', 'SQL'].map((name, i) => ({ name, objectives: ['x', 'y'], percent: 25 + i * 35, gap: i === 0 })),
  review: [{ type: 'single', skill: 'SQL', question: 'Pick b', answer: 1, answerIndex: 1, options: ['a', 'b', 'c', 'd'], marks: 1, maxMarks: 1 }],
};

describe('ReadinessPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, 'getReadiness').mockResolvedValue({ minutes: 20, codingMinutes: 35, suggestedRole: 'QA Tester', open: null, history: [] });
  });

  it('runs start, answer, submit, report and builds a path from the gaps', async () => {
    vi.spyOn(api, 'startReadiness').mockResolvedValue(paper);
    const submit = vi.spyOn(api, 'submitReadiness').mockResolvedValue(result);
    const create = vi.spyOn(api, 'createTrainingPath').mockResolvedValue({ path: {} });
    const nav = vi.fn();
    render(<ReadinessPage onNavigate={nav} />);
    fireEvent.click(await screen.findByRole('button', { name: /start assessment/i }));
    fireEvent.click(await screen.findByLabelText('b'));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'my answer' } });
    fireEvent.click(screen.getByRole('button', { name: /submit assessment/i }));
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /submit now/i }));
    expect(await screen.findByText(/building up/i)).toBeInTheDocument();
    expect(submit).toHaveBeenCalledWith('r1', [1, 'my answer']);
    fireEvent.click(screen.getByRole('button', { name: /build my learning path/i }));
    await waitFor(() => expect(nav).toHaveBeenCalledWith('learning-path'));
    expect(create.mock.calls[0][0].modules[0].title).toBe('Bug reports');
  });

  it('standard mode warns, blocks paste and ends the exam when the server says so', async () => {
    const start = vi.spyOn(api, 'startReadiness').mockResolvedValue({ ...paper, mode: 'STANDARD' });
    const submit = vi.spyOn(api, 'submitReadiness').mockResolvedValue({ ...result, mode: 'STANDARD', integrity: 70, endReason: 'VIOLATIONS', events: [{ type: 'tab_switch', label: 'Left the exam window', count: 3 }] });
    const event = vi.spyOn(api, 'reportReadinessEvent')
      .mockResolvedValueOnce({ counted: false, violations: 0, maxViolations: 3, ended: false })
      .mockResolvedValueOnce({ counted: true, violations: 3, maxViolations: 3, ended: true });
    render(<ReadinessPage onNavigate={vi.fn()} />);
    fireEvent.click(await screen.findByLabelText('Standard'));
    fireEvent.click(screen.getByRole('button', { name: /start assessment/i }));
    await screen.findByText(/warnings 0 of 3/i);
    expect(start).toHaveBeenCalledWith('QA Tester', 'Beginner', 'STANDARD', false);
    expect(fireEvent.paste(document.body)).toBe(false);
    expect(await screen.findByText(/copy and paste are turned off/i)).toBeInTheDocument();
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    fireEvent.blur(window);
    expect(await screen.findByText(/integrity: 70/i)).toBeInTheDocument();
    expect(event.mock.calls.map((c) => c[1])).toEqual(['copy_paste', 'tab_switch']);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('shows a code editor: starter code is not an answer, Tab indents, Escape then Tab leaves', async () => {
    vi.spyOn(api, 'startReadiness').mockResolvedValue({ ...paper, questions: [{ type: 'code', language: 'Python', skill: 'Coding', question: 'Add', marks: 5, starterCode: 'def add(a, b):', examples: [{ input: '1, 2', output: '3' }] }] });
    render(<ReadinessPage onNavigate={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: /start assessment/i }));
    const box = await screen.findByRole('textbox', { name: /1\. Add/ }) as HTMLTextAreaElement;
    expect(box.value).toBe('def add(a, b):');
    expect(screen.getByText(/0 of 1 answered/)).toBeInTheDocument();
    expect(screen.getByText('1, 2')).toBeInTheDocument();
    box.setSelectionRange(0, 0);
    expect(fireEvent.keyDown(box, { key: 'Tab' })).toBe(false);
    expect(box.value).toBe('    def add(a, b):');
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(fireEvent.keyDown(box, { key: 'Tab' })).toBe(true);
    fireEvent.change(box, { target: { value: 'def add(a, b): return a + b' } });
    expect(screen.getByText(/1 of 1 answered/)).toBeInTheDocument();
  });

  it('verified mode cannot start before the system check', async () => {
    render(<ReadinessPage onNavigate={vi.fn()} />);
    fireEvent.click(await screen.findByLabelText('Verified'));
    expect(screen.getByRole('region', { name: /system check/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start assessment/i })).toBeDisabled();
  });

  it('reports a condition once after it has lasted, and again only after it cleared', () => {
    const h = new HoldTimer();
    expect([0, 1000, 2000, 3000].map((t) => h.update(true, 2, t))).toEqual([null, null, 2000, null]);
    h.update(false, 2, 5000);
    expect([6000, 8000].map((t) => h.update(true, 2, t))).toEqual([null, 2000]);
  });

  it('submits by itself once when time is up, and lets her retry if scoring fails', async () => {
    vi.spyOn(api, 'startReadiness').mockResolvedValue({ ...paper, secondsLeft: 0, answers: [1, 'saved'] });
    const submit = vi.spyOn(api, 'submitReadiness').mockRejectedValueOnce(new Error('Scoring is not available')).mockResolvedValue(result);
    render(<ReadinessPage onNavigate={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: /start assessment/i }));
    expect(await screen.findByText('Scoring is not available')).toBeInTheDocument();
    expect(submit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /submit assessment/i }));
    expect(await screen.findByText(/building up/i)).toBeInTheDocument();
  });
});
