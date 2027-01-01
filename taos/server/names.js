// الأسماء يشوفها لاعبين ثانيين، فنقبل حروف وأرقام فقط ونمنع السب وانتحال الإدارة
const BAD = ["fuck", "shit", "bitch", "nigg", "cunt", "dick", "porn", "sex", "nazi", "hitler", "admin", "support", "official", "كس", "طيز", "زب", "شرموط", "قحب", "منيوك", "نيك", "خنيث", "لوطي", "كلب", "حمار", "حيوان", "داعش", "ادمن", "اداره", "الدعم", "سكس", "عرص", "زق"];
const SHORT = new Set(["كس", "زب", "نيك", "زق", "sex", "كلب"]);   // كلمات تجي داخل أسماء عادية، فنمنعها لحالها فقط
export const plain = s => s.toLowerCase().normalize("NFKC").replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[0@]/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/\$/g, "s").replace(/(.)\1{2,}/g, "$1");
export function okName(n) {
  const s = String(n ?? "").normalize("NFKC").replace(/[^\p{L}\p{N} _-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
  if (s.length < 2 || !/\p{L}/u.test(s)) return "";
  const p = plain(s), words = p.split(/[ _-]+/), solid = p.replace(/[ _-]/g, "");
  return words.some(w => BAD.includes(w)) || BAD.some(b => !SHORT.has(b) && solid.includes(b)) || SHORT.has(solid) ? "" : s;
}
