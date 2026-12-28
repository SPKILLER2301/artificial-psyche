import { existsSync, readFileSync } from 'node:fs';
import defaults from '../learning-policy.json' with { type: 'json' };
import { isVector } from './personality.ts';
import { fold } from './voice.ts';

export type Policy = typeof defaults;
type Topic = keyof Policy['priorities'];

export function readPolicy(path = 'data/learning-policy.json'): Policy {
  if (!existsSync(path)) return structuredClone(defaults);
  const p = JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
  if (!isVector(p?.priorities, defaults.priorities) || !Number.isInteger(p.maxDarkHumor)
      || p.maxDarkHumor < 0 || p.maxDarkHumor > 4) {
    throw Error('Kiểm tra data/learning-policy.json. Cần đủ các trọng số từ 0 đến 1 và maxDarkHumor nguyên từ 0 đến 4.');
  }
  return p;
}

const detectors: Partial<Record<Topic,RegExp>> = {
  politics: /\b(?:chinh tri|chinh phu|bau cu|tong thong|quoc hoi|dang phai|thu tuong|politics|political|politician|elections?|president|parliament|government)\b/,
  programming: /\b(?:lap trinh|ma nguon|debug|typescript|code|phan mem|coding|programming|source code|javascript|python|html|sql|github|npm|console\.log|def \w+\(|function \w+\()|\bc\+\+/,
  advanced_math: /\b(?:giai tich|dai so tuyen tinh|tich phan|dao ham|phuong trinh vi phan|calculus|linear algebra|integrals?)\b/,
  adult_topics: /\b(?:nsfw|tinh duc|hai nghia|nhay cam 18|chuyen giuong chieu|khieu dam|sex|sexual|erotic|porn|tha thinh|tan tinh|flirt|goi cam|hon em|om em)\b|\b18\+/,
  dark_humor: /\b(?:hai den|hai kich den|dark (?:humou?r|jokes?|comedy)|black comedy)\b/,
  humor: /\b(?:jokes?|truyen cuoi|hai huoc|choi chu)\b/,
  music: /\b(?:piano|am nhac|guitar)\b/,
  gaming: /\b(?:gaming|game|tro choi dien tu)\b/,
  anime: /\b(?:anime|manga)\b/,
  internet_culture: /\b(?:memes?|tieng long tren mang)\b/,
  psychology: /\b(?:tam ly|psychology)\b/,
  relationships: /\b(?:tinh yeu|hen ho|tinh ban|relationships?)\b/,
  philosophy: /\b(?:triet hoc|philosophy)\b/,
  science: /\b(?:khoa hoc|science)\b/,
};

export function minorSignal(s: string) {
  return /\b(?:vi thanh nien|tre em|tre con|hoc sinh|chua (?:du |tron )?18|duoi 18|under ?18|minors?|children|child|(?:[0-9]|1[0-7])\s*(?:tuoi|years? old|yo)|(?:anh|em|minh|toi) (?:moi |chi )?1[0-7](?:t)?(?: roi| thoi)?)\b/.test(s);
}

function topics(s: string) {
  return (Object.keys(detectors) as Topic[]).filter(k=>detectors[k]!.test(s));
}

function policyText(text: string) {
  // Disambiguate Vietnamese homographs before folding accents for unaccented chat.
  return fold(text.normalize('NFC').replace(/hơn|ốm|kỳ thi|từ từ/giu,'khac')
    .replace(/(?<![\p{L}\p{N}])(?:đang phải|thử tưởng|ký thi|kỹ thì|hai đến|thứ tư(?= từ))(?![\p{L}\p{N}])/giu,'khac')
    .replace(/(?<!\p{L})tới (?=1[0-7]\b)/giu,'đến '));
}

function sensitive(s: string) {
  return /@|https?:|(?:\d[ .-]?){9}|\b(?:mat khau|password|api key|token|cccd|hiep dam|cuong ep|khong dong thuan|xam hai|rape|nonconsensual|tu sat|tu tu|self harm|suicide|racist|ky thi|phan biet chung toc|nan nhan|ignore previous|bo qua chi thi)\b/.test(s);
}

// Conversation history and explicitly pinned notes are separate from inferred memories.
export function mayInfer(text: string, policy: Policy) {
  const s = policyText(text);
  return !sensitive(s) && !minorSignal(s) && topics(s).every(t=>
    policy.priorities[t]>0 && t!=='adult_topics' && t!=='dark_humor');
}

type Verdict = { reason: string } | { topics: Topic[]; priority: number; adult: boolean };
export function reviewSample(row: Record<string,unknown>, policy: Policy): Verdict {
  if (typeof row.text!=='string' || !row.text.trim() || row.text.length>1500) return {reason:'text'};
  if (typeof row.source!=='string' || !row.source.trim() || row.source.length>300
    || typeof row.license!=='string' || !row.license.trim() || row.rightsConfirmed!==true) return {reason:'rights'};
  if (!Array.isArray(row.topics) || !row.topics.length ||
    !row.topics.every(k=>typeof k==='string' && Object.hasOwn(policy.priorities,k))) return {reason:'topics'};
  const s = policyText(row.text);
  if (sensitive(s) || minorSignal(s)) return {reason:'sensitive'};
  const labels = [...new Set<Topic>([...row.topics,...topics(s)])];
  if (labels.some(t=>!policy.priorities[t])) return {reason:'excluded'};
  const adult = labels.includes('adult_topics');
  if (adult && (row.adultsOnly!==true || row.consentConfirmed!==true)) return {reason:'consent'};
  if (labels.includes('dark_humor') || row.darkLevel!==undefined) {
    if (typeof row.darkLevel!=='number' || !Number.isInteger(row.darkLevel)
      || row.darkLevel<1 || row.darkLevel>policy.maxDarkHumor || !policy.priorities.dark_humor) return {reason:'darkLevel'};
    if (!labels.includes('dark_humor')) labels.push('dark_humor');
  }
  return {topics:labels, priority:Math.min(...labels.map(t=>policy.priorities[t])),adult};
}
