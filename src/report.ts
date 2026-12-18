import { readFileSync } from 'node:fs';
import type { Report, Result } from './trials.ts';

function median(samples: number[]) {
  if (!samples.length) return null;
  const values = [...samples].sort((a,b) => a - b);
  const middle = Math.floor(values.length / 2);
  return (values[middle]! + values[values.length - 1 - middle]!) / 2;
}

export function summarize({ methods, rows }: Report) {
  const complete = rows.filter(row => methods.every(method => {
    const result = row.results[method];
    return result && !('error' in result);
  }));
  // Both timing columns use exactly the same subset, even after partial failure.
  const times = methods.map(method => {
    const results = complete.map(row => row.results[method] as Exclude<Result,{error:string}>);
    return { method, decision: median(results.map(r => r.decisionMs)), total: median(results.map(r => r.totalMs)) };
  });
  const pairs = complete.filter(row => row.samePrompt !== undefined);
  return {
    times, complete: complete.length, failed: rows.length - complete.length,
    changedEmotions: pairs.filter(({ results: {rules, systemone} }) => rules && 'event' in rules
      && systemone && 'event' in systemone && rules.event.emotion !== systemone.event.emotion).length,
    changedBehaviors: pairs.filter(({ results: {rules, systemone} }) => rules && 'action' in rules
      && systemone && 'action' in systemone && (rules.action !== systemone.action || rules.tone !== systemone.tone
        || rules.length !== systemone.length || rules.ask !== systemone.ask)).length,
    changedPrompts: pairs.filter(row => !row.samePrompt).length,
    changedAnswers: pairs.filter(({ results: {rules, systemone} }) => rules && 'answer' in rules
      && systemone && 'answer' in systemone && rules.answer !== systemone.answer).length,
  };
}

export function renderReport(report: Report) {
  const template = readFileSync(new URL('./report.html', import.meta.url), 'utf8');
  // The model can output arbitrary text, including closing script tags.
  // Keep it in JSON and render via textContent, never HTML.
  const payload = JSON.stringify({ ...report, summary: summarize(report) }).replaceAll('<', '\\u003c');
  return template.replace('/*DATA*/', () => payload);
}
