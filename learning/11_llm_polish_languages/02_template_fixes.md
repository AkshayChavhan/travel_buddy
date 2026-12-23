# 02 · Three small wrongs in the template text

## What is about to happen

Three flaws the later topics noticed in the template narration from topic 06, each parked on the task board with a place that shows it:

1. **"It is just 10."** Karla Caves' teaser ends mid-number because the Wikipedia extract reads "It is just 10. 9 Kilometers away" and the sentence splitter stops at any full stop. The splitter now ignores a full stop that is followed by a digit (decimals written with a stray space), by a lowercase letter (abbreviations like "approx. 10 km") and the common abbreviations ("St.", "Dr.", "Mt.", "No.").
2. **Website = Wikipedia.** `practical.website` fell back to the article URL when OpenStreetMap had no `website` tag; 64 of the 69 "websites" in the real pack were Wikipedia. The article already lives in `sources.wikipedia`; the field now stays empty unless OpenStreetMap knows a site.
3. **The year twice.** "Building in Pune, India, built 1892, from 1892" for Aga Khan Palace: the check that skips the year only looked for the bare year inside the lead, and Wikidata gives inceptions as full dates. The year is compared as a year now.

Each fix comes with a test on the recorded data, and the pack fixture is regenerated from the recorded sources so the phone-side tests see the same text a new build would produce.

## Why

- **Template text is the floor.** Every place without an LLM pass, and every place in a build without an API key, speaks these sentences. A guide that says "It is just 10." sounds broken, and that is most places until the polish step runs.
- **Small, separate commit.** The polish step in 11.3 could paper over these, but the plan's rule is "template first, LLM second": the fallback must be right on its own.

## What I learned

- All three flaws were real in the recorded pack: nine teasers ended in a digit and a full stop, one in an abbreviation, and Aga Khan Palace read "built 1892, from 1892" because Wikidata's inception arrives as a full timestamp and the comparison looked for the bare year. `splitSentences` is now its own exported function with tests for decimals, stray-space decimals, abbreviations, Devanagari stops and mixed punctuation.
- The pack fixture still carries the old text; regenerating it needs a live build after these fixes and is listed for 06_recheck.
