---
title: Knowledge with retrieval (RAG)
minutes: 30
summary: Build retrieval-augmented generation over Ọja's 24 help answers - search, take the top matches, answer only from them with a citation, and say "I don't know" when nothing fits - and measure retrieval with a labelled test set.
---

## The problem

Customers ask Ọja the same policy questions in a hundred different ways: *"can I pay when it reaches me?"*, *"pay on delivery Ajah?"*, *"una dey collect money for door?"* The approved answers exist, 24 of them, written by Mrs Okafor. The agent must find the right one and answer **from it**, not from what the model half-remembers about shops in general.

This pattern, **retrieval-augmented generation (RAG)**, is how most business agents use knowledge: policies, manuals, price lists, contracts. Done badly, it confidently quotes the wrong policy. Done well, it answers correctly, says where the answer came from, and admits when it doesn't know.

## The concept

![Help answers are indexed in advance. Each question is searched against the index; the top three chunks go into the prompt with an instruction to answer only from them and cite the ID; if nothing relevant is found, the agent says so and offers a person.](/images/courses/agents-build/rag.svg "Find first, then answer from what you found.")

### The steps

1. **Prepare (once):** split the knowledge into **chunks** (here, one help answer per chunk) and make them searchable.
2. **Retrieve (every question):** search for the chunks most relevant to the question and take the top few (**top-k**, often 3).
3. **Augment:** put those chunks into the prompt with an instruction: *answer only from these; cite the ID; if they don't answer it, say so*.
4. **Generate:** the model writes the reply.

### Two ways to search

| Method | How it matches | Good at | Weak at |
| :-- | :-- | :-- | :-- |
| **Keyword** (e.g. BM25) | shared words | exact terms: "warranty", "OJ205876", product names | different words, same meaning |
| **Semantic** (embeddings) | meaning, as vectors of numbers | "pay when it reaches me" ≈ "payment on delivery" | exact codes and rare names |

Production systems often use **both** (hybrid search). Embeddings come from an embedding model and are stored in a **vector database** (pgvector in Postgres or Supabase, Chroma, Pinecone and others). In this lesson you'll build keyword search from scratch so you can see every step, then measure it.

### "I don't know" is a feature

If the best match is weak, the right reply is *"I'm not sure about that; let me pass you to our team"*, not a guess. You set a **threshold**: below a minimum score, the agent doesn't answer from knowledge.

### Measure retrieval separately

Most RAG failures are **retrieval** failures: the right chunk never reached the model. So measure retrieval on its own with a labelled test set (question → correct FAQ ID): **hit rate @3** is the share of questions whose correct answer is in the top 3.

## Example

Load the help answers and build a simple keyword index. Words that carry no meaning (*the, is, do, you*) are dropped, and a few common Nigerian-English and Pidgin words are mapped to the shop's words:

```python
import re
import math
import pandas as pd

base = "https://academy.cloudtechanalytics.com/datasets/oja-agent/"
faqs = pd.read_csv(base + "faqs.csv")

STOP = set("a an the is are do does you your i my me we our can how what when where which to of for in on and or it be with by at this that una dey na abeg pls please".split())
SYNONYMS = {"door": "delivery", "reaches": "delivery", "arrive": "delivery", "arrives": "delivery", "deliver": "delivery",
            "collect": "pay", "money": "pay", "payment": "pay", "instalment": "instalments", "small": "instalments",
            "refund": "refunds", "fake": "original", "swap": "swap", "spoil": "repair", "spoilt": "repair", "repairs": "repair"}

def words(text):
    out = []
    for w in re.findall(r"[a-z0-9]+", text.lower()):
        if w in STOP:
            continue
        out.append(SYNONYMS.get(w, w))
    return out

docs = [words(q + " " + a) for q, a in zip(faqs["question"], faqs["answer"])]
df = {}
for d in docs:
    for w in set(d):
        df[w] = df.get(w, 0) + 1

def search(question, k=3):
    q = words(question)
    scores = []
    for i, d in enumerate(docs):
        score = sum(math.log(1 + len(docs) / df[w]) for w in set(q) if w in d)
        scores.append((round(score, 2), faqs.loc[i, "faq_id"]))
    return sorted(scores, reverse=True)[:k]

search("can I pay on delivery in Ajah?")
```

```text
[(3.89, 'FAQ05'), (1.95, 'FAQ19'), (1.95, 'FAQ10')]
```

Each word that matches adds to a chunk's score, and rare words (like *delivery* in a payment question) count more than common ones. Now the prompt the model would receive, with the threshold:

```python
THRESHOLD = 3.0

def build_prompt(question):
    hits = [(s, fid) for s, fid in search(question) if s >= THRESHOLD]
    if not hits:
        return None  # nothing relevant: don't let the model guess
    context = "\n".join(f"[{fid}] {faqs.loc[faqs['faq_id'] == fid, 'answer'].iloc[0]}" for _, fid in hits)
    return (f"Answer the customer using ONLY the help answers below. Cite the ID in brackets. "
            f"If they don't answer the question, say you'll pass it to the team.\n\n{context}\n\nCustomer: {question}")

print(build_prompt("pay on delivery Ajah?"))
print(build_prompt("do you sell cars?"))
```

```text
Answer the customer using ONLY the help answers below. Cite the ID in brackets. If they don't answer the question, say you'll pass it to the team.

[FAQ05] Payment on delivery is available for orders under ₦150,000 in Ikeja, Ogba and Ojodu only. Other orders are paid before dispatch.

Customer: pay on delivery Ajah?
Answer the customer using ONLY the help answers below. Cite the ID in brackets. If they don't answer the question, say you'll pass it to the team.

[FAQ20] Yes. Orders of 5 or more devices get a business quote from our sales team within one working day.

Customer: do you sell cars?
```

Look at the second prompt. The word *sell* matched FAQ20 (*Do you sell to businesses?*) strongly enough to pass the threshold, although it doesn't answer the question. That's why the instruction says to hand over when the answers don't answer the question: the threshold removes most bad matches, and the instruction catches the rest. Neither alone is enough.

Now measure. Ọja's customer service lead labelled 16 real questions with the help answer that answers each one:

```python
tests = pd.DataFrame([
    ("can I pay when it reaches me in Ikeja", "FAQ05"), ("una dey collect money for door?", "FAQ05"),
    ("how much is delivery to lekki", "FAQ01"), ("how long delivery go take", "FAQ02"),
    ("can I pick it up myself", "FAQ03"), ("can I pay small small for iphone", "FAQ06"),
    ("is the warranty one year", "FAQ07"), ("screen cracked, will warranty cover it?", "FAQ08"),
    ("I want to return the earpiece I bought", "FAQ09"), ("give me my money back", "FAQ10"),
    ("are your phones fake?", "FAQ11"), ("what does UK used mean", "FAQ12"),
    ("can I swap my old phone", "FAQ13"), ("where is your shop", "FAQ14"),
    ("my phone screen spoil, can you fix", "FAQ16"), ("which inverter for fridge and tv", "FAQ22"),
], columns=["question", "expected"])

tests["top3"] = tests["question"].apply(lambda q: [fid for _, fid in search(q)])
tests["hit"] = tests.apply(lambda r: r["expected"] in r["top3"], axis=1)
print("hit rate @3:", f"{tests['hit'].mean():.0%}")
tests.loc[~tests["hit"], ["question", "expected", "top3"]]
```

```text
hit rate @3: 94%
                   question expected                   top3
6  is the warranty one year    FAQ07  [FAQ21, FAQ20, FAQ13]
```

The miss shows where keyword search struggles: "one year" never appears in FAQ07, which says "12 months". Each miss is a fix to make: a synonym, a better-worded help answer, or semantic search.

### With a real vector store (optional)

```python norun
# Semantic search with embeddings, for example with Voyage AI (Anthropic's recommended embedding
# provider) or any embedding model, stored in Supabase/pgvector or Chroma.
import chromadb
store = chromadb.Client().create_collection("oja_faqs")
store.add(ids=list(faqs["faq_id"]), documents=list(faqs["question"] + " " + faqs["answer"]))
store.query(query_texts=["una dey collect money for door?"], n_results=3)
```

## Walkthrough

1. Run the cells in Colab.
2. Fix one miss by adding a synonym or stop word, then re-run the test. Check you didn't break another question.
3. Try `THRESHOLD` at 1, 3 and 6. For each, count test questions that would get **no** answer. What's the trade-off?
4. Write five questions in Pidgin, Yoruba or Hausa, label them, and add them to the tests. How does keyword search cope?
5. Optional: run the Chroma example and compare its top 3 on your missed questions.

## Practice

```dataset
{"dataset": "oja-agent", "files": ["faqs"]}
```

```answer
{
  "id": "abp-06-p1",
  "prompt": "What is the keyword search's **hit rate @3** on the 16 labelled questions, as a percentage? Whole number.",
  "answer": 94,
  "format": "percent",
  "dataset": "oja-agent",
  "files": ["faqs"],
  "pyVerify": "round(tests['hit'].mean() * 100)",
  "hint": "The 'hit rate @3' line.",
  "required": true
}
```

```answer
{
  "id": "abp-06-p2",
  "prompt": "Which **faq_id** is the **top** result for \"how much is delivery to lekki\"?",
  "answer": "FAQ01",
  "format": "text",
  "dataset": "oja-agent",
  "files": ["faqs"],
  "pyVerify": "search('how much is delivery to lekki')[0][1]",
  "hint": "search('how much is delivery to lekki')[0].",
  "required": true
}
```

```task
{
  "id": "abp-06-t1",
  "prompt": "Write the **RAG instructions** for Ada (the part of the system prompt about knowledge): how to use the retrieved help answers, how to **cite**, what to do when they **don't answer** the question, what to do when two answers **conflict**, and one thing it must **never** do with knowledge.",
  "minutes": 8,
  "rows": 8,
  "placeholder": "Answer only from the help answers provided ...",
  "rules": [
    { "label": "Answer only from the retrieved answers", "pattern": "only" },
    { "label": "Cite the ID", "pattern": "cite|\\[FAQ|id" },
    { "label": "Says what to do when they don't answer (team, person, don't know…)", "pattern": "don't|do not|not sure|team|person|hand" },
    { "label": "Handles conflicts", "pattern": "conflict|disagree|differ|contradict" },
    { "label": "Has a never rule", "pattern": "never" }
  ],
  "sample": "Answer only from the help answers provided below the customer's message. Put the ID of each answer you use in brackets at the end, like [FAQ05], so staff can check it. If the help answers don't answer the question, say \"I'm not sure about that; let me pass you to our team\" and hand over; don't fill the gap from general knowledge. If two help answers seem to conflict, use neither, tell the customer you'll confirm, and hand over with both IDs in the note. Never invent a policy, price, fee or date that isn't in the help answers or the price list.",
  "note": "Citations make answers checkable: a weekly review can open the cited answer and confirm the agent used it correctly.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "What does the 'retrieval' in RAG do?",
    "options": ["Trains the model on your documents", "Finds the most relevant chunks of your knowledge for this question", "Deletes old answers", "Checks the customer's identity"],
    "answer": 1,
    "explanation": "Find first, then answer from what you found."
  },
  {
    "prompt": "The customer writes 'una dey collect money for door?' and keyword search misses FAQ05. Which fix fits?",
    "options": ["Use a bigger model", "Add synonyms or semantic (embedding) search so different words with the same meaning match", "Remove FAQ05", "Raise max_tokens"],
    "answer": 1,
    "explanation": "Keyword search matches words; meaning needs synonyms or embeddings."
  },
  {
    "prompt": "The best match scores below the threshold. What should the agent do?",
    "options": ["Answer from general knowledge", "Say it isn't sure and offer a person", "Use the best match anyway", "Ask the customer to search the website"],
    "answer": 1,
    "explanation": "'I don't know' beats a confident wrong policy."
  },
  {
    "prompt": "Why measure retrieval (hit rate) separately from the final answers?",
    "options": ["It's cheaper to report", "Most RAG failures are the right chunk never reaching the model; you can't fix what you don't measure", "Hit rate is required by law", "Final answers can't be measured"],
    "answer": 1,
    "explanation": "Separate retrieval errors from generation errors."
  }
]
```
