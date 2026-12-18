# Repeat the Savant readings

Run these commands from the app root with Node 24.12 or later in the 24.x series. The city simulation uses the project's installed dependencies, including Ajv. If necessary, install the locked dependencies once with `npm ci --ignore-scripts`. Installation may require network access.

## Preview without OpenCode

```sh
node scripts/savant.mjs all .private/preview-419
node --test tests/runner.mjs
```

The preview regenerates the Spanish prompts from the local Nimbo fixtures. It writes the inputs and `manifest.json` with UTF-8 byte counts and SHA-256 hashes. No client starts. The offline test checks the seven hashes against the recorded run and exercises the response parser using synthetic events.

| Suite | Prompts | OpenCode sessions with `--send` |
| --- | --- | ---: |
| `audit` | All public messages in a simulated city, then 12 selected messages per world with linked context | 2 |
| `mesa` | Full case file, 12 BM25 records, then 12 records selected by expanding public links | 3 |
| `notes` | 1,815 unlinked notes, then 115 distinct texts | 2 |
| `all` | All three suites in the order above | 7 |

The city uses 10,000 synthetic residents, the original Nimbo headlines and seed 419. The separate case file uses two scripted discussion threads and fictitious follow-ups. The runner fixes these settings for comparison. Inspect the generated `.txt` files before deciding whether to send.

## Run with your own account

You need a trusted OpenCode installation with access to `subq/subq-savant-1.4` and a sufficient context window. The executable must be on PATH as `opencode` or `opencode.exe` on Windows. Configure authentication in OpenCode. Keep credentials out of commands, prompts and the repository.

**Only add `--send` when ready to contact the provider and incur possible charges.** Pick one command. Every invocation requires a new directory. A live run regenerates its inputs and ignores prior preview files.

```sh
node scripts/savant.mjs audit .private/city-419 --send
node scripts/savant.mjs mesa .private/case-419 --send
node scripts/savant.mjs notes .private/notes-419 --send
node scripts/savant.mjs all .private/all-419 --send
```

Each condition launches its own process sequentially in a fresh temporary folder. The runner sends just that prompt on standard input. It keeps the answer key and metadata outside the working folder. A temporary OpenCode config requests denied tool permissions and disabled sharing. Use a clean client profile with no extra instructions, plugins or external integrations. The child inherits the local environment and client configuration. The working directory provides no operating system sandbox. OpenCode or the provider may retain session data or add context.

## Read the results

For each condition, inspect `<name>-response.txt`, `<name>-result.json` and `<name>-receipt.json`. Receipts record hashes of the prompt, returned text and score file on successful runs. Token and cost fields come from the client when available. They are estimates. Hashes identify local bytes and cannot attest to provider execution. Keep the folder private and review generated text before sharing.

- In `audit-result.json` and `retrieval-result.json`, check `eligiblePairs`, `verifiedPair`, `abstained`, `exact` and `total`. A justified abstention can be valid with zero citations. The checker verifies references and links. Read the interpretation yourself.
- In `full-result.json`, `short-result.json` and `expanded-result.json`, compare `completeChains` with `availableChains` and `correct` with `available`. Retrieval can omit a required record. Each complete chain requires the verdict and five exact citations. Inspect `falsePositives` and `errors` as well.

- In `blind-result.json` and `compact-result.json`, inspect literal citations and read the supporting and conflicting statements. See [the notebook](NOTEBOOK.md) for the limitations of this comparison.

The original collection used OpenCode 2.5.1. The runner accepts a single JSON event sequence of `step_start`, `text`, `step_finish` with finish reason `stop`. A client error, another event format, a 1,000-second timeout or more than 4 MiB of stdout stops the suite. No automatic retry occurs. Check the last receipt before repeating any potentially billable call. Raw event logs and stderr are discarded. The status `scored` means the response reached the verifier, including malformed model answers.

Identical input hashes do not guarantee identical model responses. These three cases illustrate specific retrieval choices on synthetic data. They cannot establish a general model ranking or predict customer behavior.
