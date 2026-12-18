# Models: who reads, who decides, and where your key lives

Rastro uses a model in two roles. You can keep the defaults or point either role at any compatible chat-completions endpoint.

| Role | Default | What it does |
|---|---|---|
| **Reader** | `subq-savant-1.4` at `https://api.subq.ai/v1`, 4,000,000 tokens of context | Reads your whole project in one request (intake) and, later, the whole simulation (sector read). |
| **Decider** | `subq-snap-1.3` at `https://api.subq.ai/v1`, 32,000 tokens | Decides, for each simulated person, how they react, choosing from your project's catalogues. |

## Setting a role

Open the **Model settings** panel (in `/project`; the onboarding reuses it). For each role:

- **Base URL:** any endpoint that speaks `POST {base}/chat/completions`. It must use `https`, except `http://localhost` or `http://127.0.0.1` for a local server. URLs with user names, passwords, queries or fragments are refused.
- **Model:** the exact model id on that endpoint.
- **Context (tokens):** the model's context size. Rastro uses it to decide whether your project fits in one request.
- **Key:** type it, **or** give the name of an environment variable (for example `SUBQ_API_KEY`) that the server reads when it needs it.

**Test connection** makes one tiny request: it lists the endpoint's models (no generation). If the endpoint has no model list, it sends a one-token chat. It reports whether the key works and whether the model exists.

## Where the key lives

- A typed key is held **in the server's memory for this session only**. Restarting the server forgets it.
- An environment-variable key is read from the environment each time it is used. Only the variable's **name** is kept.
- The key is **never written** to disk, logs, receipts, `proposal.json`, recorded reads or the bundle. The settings API returns only `hasKey: true/false`. Before any run file is written, the server refuses to write it if a known key appears in the text.
- A test (`tests/intake.test.ts`, "a full flow never writes, logs or returns the key") sets a sentinel key, runs a full flow (load, test connection, live read, replay, save), then searches every file in the run folder, the console output and every API response for the sentinel. It must find nothing.

## When there is no key, or the model is small

- **No key:** the live read button is off. You can still use the **manual form**, or **Replay** a bundled example. Both are labelled on screen.
- **Reader context smaller than the project:** the room says so and lists exactly what would be left out. The read is **tiered**: files are kept whole in priority order (README, landing, pricing, FAQ, terms, onboarding, other text), and the first file that does not fit is cut at a line. It only runs after you confirm. The proposal is marked "Sampled read" and lists what was left out.

## Notes for non-Savant endpoints

The request asks for structured output (`response_format: json_schema`). Temperature and reasoning effort are sent only to Savant (`temperature 1`, `reasoning_effort low`, as SubQ requires). If your endpoint ignores the schema and returns other JSON, the answer is checked against the schema and marked invalid. It is never repaired.