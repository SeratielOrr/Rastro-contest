# C4 · Household read (EXPLORATION, not a confirmed result)

bolsillo-a rows with household id, relation and who decides the money; rows in LC-2 hash order (members far apart). Key: 93 households (script).

| Cond | Valid | Recall | Precision | Households listed |
|---|---|---:|---:|---:|
| L | 2/3 | 0.097 | 0.861 | 10.5 |
| R | 2/3 | 0.005 | 0.083 | 5.5 |
| S | 2/3 | 0.016 | 0.5 | 2 |
| M | 3/3 | 0 | 0 | 0.333 |

A group-by on household_id computes this key exactly; listed here to show where a full read stands against a one-line script.
