// Narration languages the app offers. `speechLang` is the BCP 47 tag handed to
// the speech engine (Indian English voices say place names better than US ones).
export type Language = { code: string; label: string; nativeLabel: string; speechLang: string };

export const LANGUAGES: Language[] = [
  { code: "en", label: "English", nativeLabel: "English", speechLang: "en-IN" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", speechLang: "hi-IN" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी", speechLang: "mr-IN" },
];

export const languageByCode = (code: string) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
