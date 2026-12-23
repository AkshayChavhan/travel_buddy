# 03 · Asking Claude to write the guide's lines

## What is about to happen

The template sentences are correct and dull: "Ancient Buddhist caves in India, a Monument of National Importance." PLAN 4.2 step 2 is to hand the facts and the Wikipedia text to Claude once per place, at build time, and get back the three lines a guide would actually say, in three languages.

- `src/server/llm/narration-schema.ts` — the shape Claude must return: for each of `en`, `hi`, `mr`, a `famousFor` (one sentence, at most about 120 characters, what you would say in the car), a `teaser` (two or three sentences, twenty seconds) and a `script` (60 to 90 seconds, conversational, no lists), plus a `confidence` flag and a `notes` field for anything the model could not source. Plain strings and an enum only, because structured outputs accept a subset of JSON Schema; lengths are enforced by the prompt and checked after.
- `src/server/llm/polish.ts` — `buildPolishRequest(place)` assembles one request: a **stable system prompt** (the guide's voice and rules, marked for prompt caching so every place shares it) and a user message with the place's facts, categories, OpenStreetMap tags and Wikipedia text capped at 3 000 characters. `polishPlace(client, place)` sends it with `messages.parse`, model `claude-opus-5-6`, effort `medium`, and returns the narrations with the token usage, or `null` when the model did not finish (`stop_reason` other than `end_turn`, including a schema failure). The client is a parameter, so tests pass a fake and the batch job of 11.4 reuses the same request builder.
- `narrations` table (migration 0004): one row per place and language with the three lines, the model, and a hash of the place's identity and facts. A place is polished once; it is polished again when its facts or the model change, or on request (`--force`).
- `applyNarrations(place, rows)` puts the polished lines into a place's `en` and `translations` fields, which is what the pack chunks carry to the phone.

```
 place facts + Wikipedia text ──▶ buildPolishRequest ──▶ { system (cached), user JSON }
        ──▶ client.messages.parse(claude-opus-5-6, output_config.format = zod schema)
        ──▶ parsed_output { en, hi, mr, confidence, notes } ──▶ narrations table ──▶ applyNarrations ──▶ pack chunk
```

## Why

- **Structured outputs, not "please answer in JSON".** The response is parsed against the schema by the SDK; a malformed answer is a typed failure, never a half-parsed string in a pack.
- **A stable system prompt first, the place last.** Prompt caching is a prefix match; with the voice and rules in a cached system block, each place costs only its own facts. The order of fields in the user message is fixed for the same reason.
- **Only from the text we give.** The prompt forbids facts that are not in the input and asks the model to say so in `notes`. A spoken guide that invents a date is worse than one that says less.
- **Hindi and Marathi from the same call** as the plan says: the model sees the English it just wrote, so the three versions agree, and it is one request per place instead of three.
- **Opus 5.6 because this is written once and read aloud thousands of times**; the cost per place is cents, and the Batches API in 11.4 halves it. Opus 5.6 needs 30-day data retention on the account; this project's places are public facts, so that is fine.
- **No key on this machine**, so there is no live sample in this sub-task; the request builder, the parse path and the table are tested with a fake client, and the first real run is the batch job once the key exists (PENDING).

## What I learned

- No `ant` CLI and no `ANTHROPIC_API_KEY` on this machine, so no live sample; the PENDING row says how to get one and the first command to run.
- The first input hash covered the text the model saw. That is wrong by construction: after a polish the pack carries the polished lines, so every polished place would have hashed as stale and been polished again on the next run (the batch test caught it). The hash now covers identity and facts only; `--force` re-polishes on demand.
- `@anthropic-ai/sdk` 1.25's `zodOutputFormat` builds the `json_schema` output format from the Zod schema and `messages.parse` returns a typed `parsed_output`; the schema stays to objects, strings and one enum, which is the subset structured outputs accept.
