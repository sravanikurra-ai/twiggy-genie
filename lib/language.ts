export type Language = "english" | "hinglish";

// Hindi words written in English letters. Words that are also English ("me", "do", "kar") are left out on purpose.
const HINGLISH_WORDS = new Set([
  "aap", "aapka", "aapke", "aapko", "kya", "hai", "hain", "chahiye", "chahte", "karo", "karein",
  "dedo", "nahi", "nahin", "mujhe", "kuch", "khana", "khane", "mangwa", "bhej", "haan", "accha",
  "achha", "theek", "bataiye", "batao", "milega", "dikhao", "bhi", "abhi", "wala", "wali", "bilkul",
]);

const words = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
const isHinglish = (text: string) => words(text).some((word) => HINGLISH_WORDS.has(word));

// Decide the reply language from what the user typed (oldest message first).
// A very short reply such as "yes" keeps the language of the message before it.
export function replyLanguage(userTexts: string[]): Language {
  const latest = userTexts.at(-1) ?? "";
  if (isHinglish(latest)) return "hinglish";
  if (words(latest).length <= 2 && userTexts.length > 1 && isHinglish(userTexts.at(-2) ?? "")) return "hinglish";
  return "english";
}