# What is not proven

This list is required by the contest criteria. The README shows a short version; this is the full one. Items come from the Mins reports and from the LC-2 results, and each one is kept even when it is uncomfortable.

## About the people

- **Not validated against real people.** All comparisons of decisions are against another model, never against a survey or a pilot with people. Nothing here proves that real people would adopt in the same proportion.
- **One gate, one campaign.** The acceptance gate was measured on Bolsillo messages. A new proposal gets the automatic health checks, not the full gate.
- **One world seed** in the shipped runs. A second seed was not run for the contest bundles.
- **Small segments are noisy.** Many schools and pharmacies are attended by few Mins; segments under the minimum size are marked.
- **Some official values are typed literals** in the measuring scripts, and the position share does not match ENOE even though it matches ENIGH.
- **Three calibration checks are just outside tolerance** under rules 1.1c: zone by income decile, insecure neighbourhood in a small city, and TikTok use among young adults in the low zone. They are shown in red and none was moved.

## About the model

- **Network closeness and ad exposure are assumptions.** There is no public data on who sees which ad, and the weight of a recommendation is supposed.
- **Agreement with Savant is not accuracy.** The calibration index compares the Mins with a model reading, not with people.
- **The sector reading is not better at fine segment numbers.** It did not beat the overall-mean baseline on adoption error; it is useful for gaps, changes and citations.
- **The interface language is English, but the Mins read Spanish.** Model-facing prompts were not translated, because that would invalidate the pre-registered gate.

## About the long-context control (LC-2)

- **K1 (rare segments) did not pass.** The long read did not answer rare cells with enough valid members compared with twice the better short condition, and its adoption error was worse than the overall-mean baseline.
- **The tier comes from several tests without correction.** Each task has its own pass mark; the tier rule counts tasks, not corrected p-values.
- **K3 seams stand out by their words.** A purpose-built filter with a policy-word list finds some of them, so the task shows finding contradictions without being told the topics, not a general advantage.
- **No tool-using agent was tested**, no other model, and no tiered or compact ledger as the long condition.
- **Country tables were not in the long context**, so "uses the country tables" could not be observed in the control.
- **Reader stability was not measured** (five repeats of the same read).
- **Two versions are published.** The first run reached Tier B and is not valid because a control was incomplete; the second reached Tier A and is valid. The proof room shows both, the valid run first.
- **What LC-2 does not test:** an agent with tools and many short calls, other models, other products.

## About scale

- The no-network build was measured at ten thousand and one hundred thousand Mins. A million is an extrapolation with prototype fixes, not a claim: the README does not say "scales to a million".
- Model calls at a million are not possible before the close and are not claimed.

## About the user test

- No person outside the team has tried the flow yet. If that stays true, the README says it was not tested with outside users.
