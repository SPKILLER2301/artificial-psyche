import { minorSignal } from './policy.ts';
import { fold, refusesTopic } from './voice.ts';

export function stopFlirting(text: string) {
  const s = fold(text).replace(/\b(?:ko|khong|khg)\b/g,'khong');
  return minorSignal(s) || refusesTopic(s) || rejectsBanter(text);
}

export function rejectsBanter(text: string) {
  if (jokingCorrection(text)) return false;
  const s = fold(text.normalize('NFC').replace(/đúng/giu,'phai').replace(/đưa/giu,'trao')).replace(/\b(?:ko|khg)\b/g,'khong');
  return /\b(?:dung|thoi|ngung|khoi|khong (?:muon|thich|can|duoc)|tat|bot)(?: \w+){0,3} (?:tha thinh|tan tinh|treu|dua|choc|flirt|goi cam|hai nghia|om anh|hon anh)\b/.test(s)
    || /\b(?:anh khong (?:muon|thich) (?:the|nhu vay|nua)|khong thoai mai|qua gioi han|dung lai|nghiem tuc di|noi chuyen binh thuong|stop flirting)\b/.test(s)
    || /^(?:thoi|dung|stop|du roi|anh khong thich|khong thich|khong muon)(?: (?:di|nhe|nha|nua|roi|em))*[.! ]*$/.test(s);
}

export function playRequest(text: string, allowed: boolean) {
  // Distinguish “làm” from “lắm”, “hơn” from “hôn”, and “ốm” from “ôm”.
  const s = fold(text.normalize('NFC').replace(/làm|hơn|ốm/giu,'khac'));
  if (text.length>200 || stopFlirting(text) || /\b(?:khong|ko|chua|dung|ngung|thoi|khoi|met|buon|lo lang|dau|kiet suc|ton thuong|tang le|nghiem tuc|phien phuc|tu sat|tuyet vong|say ruou|ep buoc|doi chu de|chuyen khac)\b/.test(s)) return;
  if (allowed && /\b(?:(?:tha thinh|tan tinh|flirt voi|treu yeu) anh|(?:em|may) (?:thu |cu )?(?:tha thinh|tan tinh|flirt)(?: di| nhe)|anh (?:muon |thich |rat muon )?(?:om|hon) em|anh (?:nho|thich) em(?: qua| lam| ghe)(?=$|[.!:]| (?:day|nhe|roi|:))|(?:dua|noi) (?:kieu )?hai nghia)\b/.test(s)) return 'flirt';
  if (/\b(?:ke|cho anh|thu|lam)(?: \w+){0,4} (?:dark joke|dark humor|hai den)\b/.test(s)) return 'dark';
}

// A clarification by the speaker differs from telling Mây to stop. Only
// recognize a complete clarification, so appended boundaries always win.
export function jokingCorrection(text:string) {
  return /^(?:thoi[ ,]+)?(?:anh|minh|toi|tui) (?:chi |noi )?(?:dua|gion|treu em)(?: thoi| day| ma| do| ti| chut| nhe)*[ !.,…:)=😂😅🤣]*$/u.test(fold(text));
}
