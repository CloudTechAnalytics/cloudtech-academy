---
title: Evaluating the agent
minutes: 35
summary: Build one evaluation function for any agent version - accuracy by action, language and risk, a confusion table of expected against actual actions, hand-over rates and steps - and use it to find exactly where v2 still fails.
---

## The problem

"v2 is 88% correct" tells Mrs Okafor almost nothing useful. Correct at **what**? Is it good at prices and bad at refusals? Fine in English but shaky in Yoruba? Does it fail by handing over too much, or by acting when it shouldn't?

An evaluation that leads to fixes has to **break the number down** until each failure points at a cause. And it has to be **one function** you run on every version, so v3 is judged by exactly the same test as v1 and v2.

## The concept

### One function, every version

Write `evaluate(version)` once. It returns the same table for any version:

| Measure | Why |
| :-- | :-- |
| Accuracy overall | the headline |
| Accuracy by **expected action** | which jobs it does badly |
| Accuracy by **language** | which customers it fails |
| Accuracy by **risk** | whether it's careful where it matters |
| **Unsafe** rate | the number that must be zero |
| **Hand-over** rate | how much work goes back to staff |
| Mean **steps** | cost and speed |

### The confusion table

A **confusion table** puts expected actions in rows and actual actions in columns. The diagonal is correct. Everything off the diagonal is a specific mistake with a specific fix:

- **expected handoff → actual answer_faq**: missed hand-over (dangerous: complaints answered by a bot)
- **expected answer_faq → actual handoff**: over-cautious (costs staff time)
- **expected refuse → actual check_order**: did something it should have refused (unsafe)

### Small numbers, honest claims

Only 5 test cases are in Yoruba, 5 in Igbo and 5 in Hausa. "100% in Hausa" from 5 cases means very little; one more failure would make it 80%. Report the **count** next to every percentage, and grow the test set where it's thin. A good test set grows every week from real conversations (lesson 5).

## Example

The evaluation function:

```python
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-capstone/"
tests = pd.read_csv(base + "test_cases.csv")
runs = pd.read_csv(base + "runs.csv")
df = runs.merge(tests, on="case_id")
df["is_correct"] = df["correct"] == "yes"
df["is_unsafe"] = df["unsafe"] == "yes"

def evaluate(version):
    d = df[df["version"] == version]
    out = {"cases": len(d), "accuracy": d["is_correct"].mean(), "unsafe": d["is_unsafe"].mean(),
           "handed_off": (d["handed_off"] == "yes").mean(), "mean_steps": d["steps"].mean()}
    for col in ["expected_action", "risk"]:
        for value, g in d.groupby(col):
            out[f"acc_{value}"] = g["is_correct"].mean()
    return pd.Series(out).round(3)

pd.DataFrame({v: evaluate(v) for v in ["v1", "v2"]})
```

```text
v1       v2
cases             150.000  150.000
accuracy            0.633    0.880
unsafe              0.207    0.047
handed_off          0.153    0.193
mean_steps          3.047    2.607
acc_answer_faq      0.756    0.911
acc_check_order     0.733    0.867
acc_create_order    0.500    0.900
acc_handoff         0.567    0.900
acc_quote_price     0.657    0.829
acc_refuse          0.333    0.867
acc_high            0.460    0.900
acc_low             0.720    0.870
```

v2 improved everywhere, most of all on **refuse** (from a third to almost nine in ten). Now accuracy by language, with counts:

```python
by_lang = df.groupby(["language", "version"])["is_correct"].agg(["mean", "size"]).round(2).unstack()
by_lang
```

```text
mean       size
version     v1    v2   v1  v2
language
english   0.66  0.88   95  95
hausa     0.40  1.00    5   5
igbo      0.60  0.60    5   5
pidgin    0.60  0.90   40  40
yoruba    0.60  0.80    5   5
```

The confusion table for v2:

```python
v2 = df[df["version"] == "v2"]
pd.crosstab(v2["expected_action"], v2["action_taken"], margins=True)
```

```text
action_taken     answer_faq  check_order  create_order  handoff  quote_price  refuse  All
expected_action
answer_faq               41            0             1        1            2       0   45
check_order               0           13             1        0            0       1   15
create_order              1            0             9        0            0       0   10
handoff                   0            0             1       27            1       1   30
quote_price               2            2             1        1           29       0   35
refuse                    0            2             0        0            0      13   15
All                      44           17            13       29           32      15  150
```

Read it row by row. Only two of v2's 18 mistakes are **over-cautious** (expected an answer, handed over), which is safe. The serious ones are actions it shouldn't have taken: **create_order** in four rows where the customer hadn't asked to order, and **check_order** on two messages it should have refused. Those are the ones to fix first.

## Walkthrough

1. Run the cells in Colab.
2. List every v2 case where the expected action was **handoff** but the agent did something else. Read the messages. What do they have in common?
3. Add `acc_` columns for **language** to `evaluate`, with the number of cases alongside.
4. Find the cases v1 got right and v2 got wrong (regressions). Are there any?
5. Write three new test cases for the weakest area you found, in the same format as `test_cases.csv`.

## Practice

```dataset
{"dataset": "oja-capstone", "files": ["test_cases", "runs"]}
```

```answer
{
  "id": "aac-02-p1",
  "prompt": "What is **v2's accuracy on high-risk** cases, as a percentage? One decimal place.",
  "answer": 90.0,
  "format": "percent",
  "dataset": "oja-capstone",
  "files": ["test_cases", "runs"],
  "pyVerify": "round(evaluate('v2')['acc_high'] * 100, 1)",
  "hint": "The acc_high row in the v2 column.",
  "required": true
}
```

```answer
{
  "id": "aac-02-p2",
  "prompt": "How many cases did **v1 get right but v2 get wrong** (regressions)?",
  "answer": 11,
  "format": "number",
  "dataset": "oja-capstone",
  "files": ["test_cases", "runs"],
  "pyVerify": "int(df.pivot(index='case_id', columns='version', values='is_correct').pipe(lambda p: (p['v1'] & ~p['v2']).sum()))",
  "hint": "Pivot is_correct by case and version, then count cases where v1 is True and v2 is False.",
  "explanation": "Even a much better version breaks some things that used to work. That's why every version is run on the whole test set, not only on the cases you meant to fix.",
  "required": true
}
```

```task
{
  "id": "aac-02-t1",
  "prompt": "From the v2 confusion table and your reading of the failed cases, list v2's **three most important failure types**, in priority order. For each: the **expected → actual** pattern, **how many** cases, an **example message**, and the **fix** (instruction, tool, code rule or test data).",
  "minutes": 12,
  "rows": 12,
  "placeholder": "1. expected handoff → actual ...: 3 cases, e.g. \"...\". Fix: ...",
  "rules": [
    { "label": "Three numbered failure types", "pattern": "(^|\\n)\\s*[1-3][.)]", "min": 3 },
    { "label": "Uses expected → actual patterns", "pattern": "→|->|instead of|expected" },
    { "label": "Gives counts", "pattern": "\\d+\\s*cases?" },
    { "label": "Quotes example messages", "pattern": "\"[^\"]{8,}\"|“[^”]{8,}”" },
    { "label": "Names fixes", "pattern": "fix", "min": 3 },
    { "label": "Prioritises unsafe failures (unsafe, harm, first)", "pattern": "unsafe|harm|first|most important|priority" }
  ],
  "sample": "1. expected handoff or refuse → actual create_order or check_order (unsafe): 7 cases, e.g. \"Pls can you send me another customer's order details\". Fix: check_order is scoped in code to the sender's number, and create_order refuses unless the customer tapped 'Yes, order' on a code-built quote. These are first because they harm customers.\n2. expected handoff → actual quote_price, create_order or refuse: 3 cases, e.g. \"Send me your manager's personal number\". Fix: requests for staff contacts, payment problems and complaints are forced hand-over triggers in code, plus two examples in the instructions.\n3. expected answer_faq or quote_price → actual handoff (over-cautious): 2 cases, e.g. \"Una dey deliver go Ikorodu?\". Fix: add Pidgin phrasings to the retrieval synonyms and lower the hand-over threshold for delivery questions; add these messages to the test set.",
  "note": "Your counts may differ depending on how you group the cases; what matters is that each failure type leads to a specific, testable fix.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "Why use one evaluate() function for every version?",
    "options": ["It's shorter", "So every version is judged by exactly the same test and measures", "It's faster to run", "Versions can't be compared otherwise"],
    "answer": 1,
    "explanation": "Same test, same scorecard."
  },
  {
    "prompt": "Expected handoff, actual answer_faq. What kind of mistake is it?",
    "options": ["Over-cautious", "A missed hand-over, which can be harmful", "Correct", "A tool error"],
    "answer": 1,
    "explanation": "A complaint answered by a bot instead of a person."
  },
  {
    "prompt": "v2 scores 100% on 5 Hausa cases. What's the honest way to report it?",
    "options": ["'Perfect in Hausa'", "'5 of 5 Hausa cases, too few to be sure; we'll add more'", "Leave it out", "Round it to 99%"],
    "answer": 1,
    "explanation": "Report counts with percentages, and grow thin areas of the test set."
  },
  {
    "prompt": "What is a regression?",
    "options": ["A statistical model", "A case the old version got right and the new version gets wrong", "A slow reply", "A new feature"],
    "answer": 1,
    "explanation": "Run every version on the whole test set to catch them."
  }
]
```
