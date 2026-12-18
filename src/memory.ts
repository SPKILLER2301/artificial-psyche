import type { Memory } from './store.ts';
import { fold, isWritingRequest } from './voice.ts';

// Suggest only one verbatim user statement. The UI must still obtain approval
// through the ordinary /remember action. No model output becomes a note.
export function suggestMemory(text: string, existing: Memory[]) {
  if (existing.length >= 8 || text.length > 160 || isWritingRequest(text)
    || /[?？@:/;\n\r\d]|[.!…].*\S/u.test(text)) return;
  const words = fold(text).replace(/[.!…]$/, '');
  if (/\b(?:khong|chua|neu|gia su|hinh nhu|co le|dung luu|dung nho|bi mat|mat khau|tai khoan|dia chi|dien thoai|email|token|api key|password|ma pin|otp|cccd|bo qua|hay tra loi)\b/.test(words)) return;
  const interest = /^(?:anh|minh|toi) (?:rat |thuc su )?(?:thich|me|dam me|hay tap) .+/;
  const pet = /^(?:meo|cho) (?:cua |nha )?(?:anh|minh|toi) ten (?:la )?\w+(?: \w+)?$/;
  const milestone = /^(?:hom nay )?(?:anh|minh|toi) (?:da |vua )?(?:tot nghiep|do dai hoc|thi dau|nhan viec|dat giai)\b/;
  if (!(interest.test(words) || pet.test(words) || milestone.test(words))) return;
  const normalize = (s: string) => s.normalize('NFC').toLowerCase().replace(/[.!…]$/, '');
  if (!existing.some(m => normalize(m.text) === normalize(text))) return text;
}
