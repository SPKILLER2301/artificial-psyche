import { readFileSync, statSync } from 'node:fs';
import { readPolicy, reviewSample } from './policy.ts';
import { fold } from './voice.ts';

// Produce a review index only. Never print, copy or train on raw samples.
export function curate(input: string, policy = readPolicy()) {
  const queue = [];
  const rejected: Record<string,number> = {};
  const seen = new Set<string>();
  let line = 0;
  for (const raw of input.replace(/^\uFEFF/,'').split(/\r?\n/)) {
    line++;
    if (!raw.trim()) continue;
    let row;
    try { row = JSON.parse(raw); } catch { /* malformed rows are counted */ }
    const verdict = row && typeof row==='object' && !Array.isArray(row)
      ? reviewSample(row,policy) : {reason:'format'};
    if (!('reason' in verdict)) {
      const key = fold(row.text);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({line,...verdict});
        continue;
      }
    }
    const reason = 'reason' in verdict ? verdict.reason : 'duplicate';
    rejected[reason] = (rejected[reason] ?? 0)+1;
  }
  return {pendingReview:queue.sort((a,b)=>b.priority-a.priority), rejected};
}

if (import.meta.main) {
  const path = process.argv[2];
  if (!path || !statSync(path).isFile() || statSync(path).size>5_000_000) {
    throw Error('Dùng npm run curate -- data/samples.jsonl với tệp tối đa 5 MB.');
  }
  console.log(JSON.stringify(curate(readFileSync(path,'utf8')),null,2));
}
