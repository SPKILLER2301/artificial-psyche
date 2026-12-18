import { existsSync, readFileSync } from 'node:fs';
import defaults from '../personality.json' with { type: 'json' };

export type Personality = typeof defaults;
export const defaultPersonality: Personality = defaults;

// Validate the entire vector, including keys, before it can influence any prompt.
export function isVector<T extends Record<string, number>>(value: unknown, template: T): value is T {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length === Object.keys(template).length && entries.every(([key, n]) =>
    Object.hasOwn(template, key) && Number.isFinite(n) && n >= 0 && n <= 1);
}

export function readPersonality(path = 'data/personality.json'): Personality {
  if (!existsSync(path)) return { ...defaults };
  const custom: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  if (isVector(custom, defaults)) return custom;
  // A complete v0.5 profile inherits the new dimensions without rewriting the user's file.
  const { sensitivity, curiosity, playfulness, independence, directness, expressiveness, questionFrequency, empathy } = defaults;
  const legacy = { sensitivity, curiosity, playfulness, independence, directness, expressiveness, questionFrequency, empathy };
  if (isVector(custom, legacy)) return { ...defaults, ...custom };
  throw Error('Kiểm tra data/personality.json. Cần đủ 17 giá trị từ 0 tới 1 hoặc bộ 8 giá trị cũ.');
}
