import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { applyStepEvent, LiveStep, ThinkingSteps } from './components/agents/ThinkingSteps';
import api from './services/api';

describe('live thinking steps', () => {
  it('turns stream events into readable steps', () => {
    let s: LiveStep[] = [];
    const ev = (id: string, tool: string, status: string) => { s = applyStepEvent(s, { id, tool, status }); };
    ev('think', '_thinking', 'start');
    ev('think', '_thinking', 'done');
    ev('c1', 'find_matching_jobs', 'start');
    expect(s.map((x) => [x.label, x.status])).toEqual([['Understanding your question', 'done'], ['Matching jobs on CareerBridge', 'start']]);
    ev('c1', 'find_matching_jobs', 'done');
    ev('think', '_thinking', 'start');
    expect(s[2]).toMatchObject({ label: 'Reviewing results & writing your answer', status: 'start' });
    expect(s[1].status).toBe('done');
  });

  it('renders steps with an accessible live region', () => {
    render(<ThinkingSteps steps={[{ id: 'a', label: 'Reading your budget', status: 'start' }]} title="Finance Planner is working" />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('Reading your budget')).toBeTruthy();
  });
});

describe('agentStream client', () => {
  afterEach(() => vi.restoreAllMocks());

  it('parses SSE events split across chunks and returns the final answer', async () => {
    const chunks = ['data:{"type":"step","id":"think","tool":"_thinking","status":"start"}\n\nda',
      'ta:{"type":"step","id":"c1","tool":"get_my_profile","status":"done"}\n\n',
      'data:{"type":"final","reply":"Hi","proposals":[],"toolsUsed":["get_my_profile"]}\n\n'];
    const stream = new ReadableStream({ start(c) { chunks.forEach((x) => c.enqueue(new TextEncoder().encode(x))); c.close(); } });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    const seen: string[] = [];
    const r = await api.agentStream('career', 'hello', (e) => seen.push(`${e.tool}:${e.status}`));
    expect(seen).toEqual(['_thinking:start', 'get_my_profile:done']);
    expect(r.reply).toBe('Hi');
  });

  it('surfaces HTTP errors with status for fallback decisions', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'AI not running' }), { status: 503 }));
    await expect(api.agentStream('career', 'x', () => {})).rejects.toMatchObject({ status: 503, message: 'AI not running' });
  });
});
