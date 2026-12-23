# 05 · A voice for each language, and honesty when a language is missing

## What is about to happen

Three small phone-side changes so the three languages the server now produces are usable:

- **A voice per language.** Settings kept one `voiceURI`. Phones ship different voices for English, Hindi and Marathi, and a Hindi voice reading English (or the reverse) is painful. The setting becomes `voiceByLang`, a map from language code to voice; the Settings screen's picker already lists only the voices of the chosen language, so it now writes into that language's slot. `voiceFor(settings, lang)` is the one place that reads it, used by the guide session and by the Narrator on place pages.
- **Say it in English when there is no Hindi, and say so once.** PLAN 5.5.1's rule. `pickNarration(place, language)` returns the text *and the language it is actually in*; the utterance is spoken with that language's tag and voice, not the chosen language's. The first time a trip falls back, the guide prefixes one sentence, "This place has no Hindi narration yet, so here it is in English", and then stays quiet about it.
- **Marathi** was already in the language list; this makes it work end to end with the `mr` narrations from 11.3 and 11.4.

```
 settings.language = hi ──▶ pickNarration(place, "hi") ──▶ { text, lang: "hi" | "en" (fallback) }
        ──▶ voiceFor(settings, lang) ──▶ Speaker.speak(text, { lang: speechLang(lang), voiceURI })
 first fallback of the trip ──▶ one extra sentence, then silence about it
```

## Why

- **Voice follows the text, not the setting.** Text-to-speech engines pick pronunciation rules from the utterance's language tag; English through a Hindi tag is mangled, and the fallback would sound worse than the gap it covers.
- **Once per trip, not per place.** A driver should learn once that the pack lacks Hindi for some places; hearing it before every announcement would be noise. The flag lives on the session, so a new trip says it again.
- **A map of voices, not a second setting per language**, so a fourth language later needs no schema change; the default for an unlisted language is the system voice, as before.

## What I learned

- The session test drives the demo route with the language set to Hindi over the English-only sample pack: the first place announcement starts with the notice, no later one does, and every utterance carries `en-IN` and the English voice rather than the Hindi one. 49 phone-side tests pass.
- A Settings-screen check in the browser could not be done before the pause because the dev server and the running pack build would have opened the same PGlite directory, which corrupted it twice in topic 10; it is listed for 06_recheck.
