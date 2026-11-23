---
title: Voice agents
minutes: 40
summary: Build the picture of a phone voice agent - telephony, speech-to-text, the agent, text-to-speech - work out a latency budget, design for interruptions, Nigerian accents and noisy lines, and handle WhatsApp voice notes.
---

## The problem

Not every Ọja customer types. Older customers and busy traders **call** the shop line, and many WhatsApp customers send **voice notes**: *"Good afternoon o, I wan ask about that inverter wey una post yesterday…"*. When the shop is busy, calls ring out and voice notes wait for hours.

A **voice agent** answers the phone and voice notes with the same brain as the WhatsApp agent. But voice is harder than text: people talk over each other, lines are noisy, accents vary, and a two-second silence on a phone call feels like the line has dropped. In this lesson you'll design a voice agent that customers don't hang up on.

## The concept

![The caller speaks; a telephony provider such as Twilio or Africa's Talking carries the call as audio to your server; speech-to-text turns audio into words in about 300 ms; the agent decides in about 500 ms; text-to-speech turns the reply into audio in about 200 ms; the caller hears the answer about a second after they stop speaking.](/images/courses/whatsapp-agents/voice-pipeline.svg "Every stage has a time budget, and they add up.")

### The pipeline

1. **Telephony.** A provider gives you a phone number and carries the call to your server as audio. **Twilio** and **Africa's Talking** (Kenya-founded, strong across Africa including Nigerian numbers) are common choices; local SIP providers work too.
2. **Speech-to-text (STT).** Turns the caller's audio into words as they speak (*streaming*). Options include Deepgram, AssemblyAI, Google Cloud Speech and OpenAI's transcription models. Test them on Nigerian English, Pidgin and the local languages you need; accuracy varies a lot.
3. **The agent.** The same tools, rules and knowledge as the WhatsApp agent, with instructions for speech: short sentences, no lists, numbers said naturally.
4. **Text-to-speech (TTS).** Turns the reply into natural audio, streamed as it's generated. Options include ElevenLabs, Cartesia, Google and Azure; some offer Nigerian-accented English voices.

There are also **speech-to-speech** models (such as realtime voice APIs) that listen and speak directly, with lower latency but less control over each step. Voice-agent platforms (Vapi, Retell, LiveKit Agents, Pipecat) assemble the pipeline for you.

### Latency is everything

People expect a reply within about **a second** of finishing their sentence. Add up the budget:

| Stage | Budget |
| :-- | --: |
| Detecting the caller has stopped speaking (end of turn) | 200–300 ms |
| Speech-to-text final words | 100–300 ms |
| Agent: first words of the reply (small, fast model) | 300–600 ms |
| Text-to-speech: first audio | 100–200 ms |
| Network | 50–150 ms |

Tricks that make it feel faster: **stream** every stage (start speaking the first sentence while the rest is generated), use a **small model** for the conversation, play a short natural filler (*"Let me check that for you…"*) before slow tool calls, and keep replies to one or two sentences.

### Interruptions (barge-in)

Callers interrupt: *"No no, the 2.5kVA one."* The agent must **stop talking at once** when the caller speaks, and treat what they said as the new input. Without barge-in, customers shout over a robot, and hang up.

### Voice-specific design

- **Say who and what** in the first five seconds: *"Ọja Electronics, this is Ada, the virtual assistant. How can I help?"*
- **Confirm what matters out loud:** *"That's the Felicity 2.5kVA inverter, six hundred and ninety thousand naira, delivered to Ikorodu. Shall I text you the payment link?"*
- **Never collect card details by voice.** Send a payment link by SMS or WhatsApp instead.
- **Spell-safe inputs:** order numbers are hard to hear; ask the caller to send them by WhatsApp, or read them back digit by digit.
- **Easy escape:** *"Say 'agent' or press 0 at any time to speak to a person."*
- **Recording notice:** tell callers if calls are recorded or transcribed, and why (NDPA).

### WhatsApp voice notes

Voice notes are simpler: no live latency. The webhook gives you a media ID; download the audio, transcribe it, run the agent as if the customer had typed, and reply in text (or a voice note). Show the transcription to staff on hand-overs, so they can check what the customer actually said.

## Example

Work out the latency budget for two designs, using measured times in milliseconds:

```python
import pandas as pd

designs = pd.DataFrame({
    "stage": ["end of turn", "speech-to-text", "agent first words", "tool call (check_stock)", "text-to-speech first audio", "network"],
    "basic": [600, 700, 1800, 900, 800, 150],
    "tuned": [250, 150, 450, 0, 120, 100],
})
designs.loc[len(designs)] = ["TOTAL", designs["basic"].sum(), designs["tuned"].sum()]
designs
```

```text
stage  basic  tuned
0                 end of turn    600    250
1              speech-to-text    700    150
2           agent first words   1800    450
3     tool call (check_stock)    900      0
4  text-to-speech first audio    800    120
5                     network    150    100
6                       TOTAL   4950   1070
```

The basic design waits for each stage to finish and uses a large model: callers hear nothing for over five seconds. The tuned design streams, uses a small model, and speaks a short filler while `check_stock` runs (so the tool's time is hidden behind speech).

Now the WhatsApp voice notes in Ọja's data. They're counted inside each conversation's language, but you can estimate how many customers would need transcription in each language from a sample the team tagged:

```python
voice_share = {"english": 0.08, "pidgin": 0.22, "yoruba": 0.30, "igbo": 0.25, "hausa": 0.35}  # tagged sample of 200 chats
conv = pd.read_csv("https://academy.cloudtechanalytics.com/datasets/oja-whatsapp/conversations.csv")
counts = conv["language"].value_counts()
estimate = (counts * pd.Series(voice_share)).round().astype(int).sort_values(ascending=False)
print(estimate)
print("total conversations with a voice note (estimate):", estimate.sum())
```

```text
language
pidgin     68
english    57
yoruba     30
igbo       12
hausa      11
dtype: int64
total conversations with a voice note (estimate): 178
```

Voice notes are far more common outside English, exactly where text models are weakest. Transcription quality in Pidgin and Yoruba is therefore the first thing to test.

## Walkthrough

1. Run the cells in Colab.
2. Add a row for "filler phrase" to the tuned design and decide which stages it overlaps.
3. Write the voice agent's **opening line** and its **confirmation** for an order, as they would be spoken (numbers in words).
4. Record yourself saying three typical requests in Pidgin or a Nigerian language, transcribe them with any free speech-to-text tool, and count the words it got wrong.
5. Sketch what happens when a caller says *"I want to talk to a person"*: the transfer, what the person sees, and the message if nobody picks up.

## Practice

```dataset
{"dataset": "oja-whatsapp", "files": ["conversations"]}
```

```answer
{
  "id": "wva-06-p1",
  "prompt": "What is the **total latency in milliseconds** of the **tuned** design?",
  "answer": 1070,
  "format": "number",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "int(designs.loc[designs['stage'] == 'TOTAL', 'tuned'].iloc[0])",
  "hint": "The TOTAL row of the tuned column.",
  "explanation": "About a second: what a natural phone conversation needs. The basic design's 5 seconds would lose most callers.",
  "required": true
}
```

```answer
{
  "id": "wva-06-p2",
  "prompt": "About how many conversations had a voice note in **Pidgin**, by the estimate?",
  "answer": 68,
  "format": "number",
  "dataset": "oja-whatsapp",
  "files": ["conversations"],
  "pyVerify": "int(estimate['pidgin'])",
  "hint": "The pidgin value in the estimate.",
  "required": true
}
```

```task
{
  "id": "wva-06-t1",
  "prompt": "Write the **design brief** for Ọja's phone voice agent: the **providers** you'd shortlist for telephony, STT and TTS (and how you'd choose), the **latency target**, how it handles **interruptions**, **payment**, the **hand-over to a person**, and the **recording notice**.",
  "minutes": 10,
  "rows": 12,
  "placeholder": "Telephony: ...\nSpeech-to-text: ...",
  "rules": [
    { "label": "Names telephony (Twilio, Africa's Talking, SIP…)", "pattern": "twilio|africa's talking|africas talking|sip|telephony" },
    { "label": "Names speech-to-text and text-to-speech", "pattern": "speech-to-text|stt|transcri[\\s\\S]*(text-to-speech|tts|voice)" },
    { "label": "Sets a latency target", "pattern": "\\d+(\\.\\d+)?\\s*(ms|second|s\\b)" },
    { "label": "Handles interruptions (barge-in)", "pattern": "interrupt|barge" },
    { "label": "Payment by link, never card by voice", "pattern": "link|sms|whatsapp" },
    { "label": "Hand-over and recording notice", "pattern": "(person|agent|human|transfer)[\\s\\S]*record|record[\\s\\S]*(person|human|transfer)" }
  ],
  "sample": "Telephony: shortlist Africa's Talking and Twilio for a Lagos number; choose on Nigerian call quality, per-minute price and how easily calls transfer to staff phones.\nSpeech-to-text: test Deepgram, AssemblyAI and Google on 50 recorded calls in Nigerian English and Pidgin; pick the lowest word error rate on product names and numbers.\nText-to-speech: ElevenLabs or Cartesia with a warm Nigerian-English voice; streaming.\nLatency: under 1.2 seconds from the end of the caller's sentence to the first audio, measured on every call; small model, everything streamed, filler phrases during tool calls.\nInterruptions: barge-in on; the agent stops speaking as soon as the caller talks.\nPayment: never by voice; the agent texts a Paystack link by SMS or WhatsApp and confirms when the verified payment arrives.\nHand-over: 'say agent or press 0' at any time; the call transfers to the shop line with a summary on the staff screen; if nobody answers in 30 seconds, the agent apologises, promises a callback within an hour and logs it.\nRecording notice: 'This call may be recorded and transcribed to help us serve you.' in the opening line, with recordings deleted after 30 days.",
  "note": "Testing speech-to-text on your own customers' real audio is the single most important step.",
  "required": true
}
```

## Check your understanding

```quiz
[
  {
    "prompt": "About how fast should a voice agent start replying after the caller stops speaking?",
    "options": ["5 seconds", "About 1 second", "10 seconds", "It doesn't matter"],
    "answer": 1,
    "explanation": "Longer silences feel like a dropped line."
  },
  {
    "prompt": "The caller interrupts: 'No, the 2.5kVA one.' What should happen?",
    "options": ["Finish the sentence, then listen", "Stop speaking at once and treat the interruption as the new input (barge-in)", "Hang up", "Repeat the question"],
    "answer": 1,
    "explanation": "Barge-in makes voice agents feel natural."
  },
  {
    "prompt": "How should a voice agent take payment?",
    "options": ["Ask for the card number by voice", "Send a secure payment link by SMS or WhatsApp", "Ask for the OTP", "Take a bank login"],
    "answer": 1,
    "explanation": "Never collect card details by voice."
  },
  {
    "prompt": "Which step most affects a voice agent's accuracy for Ọja's customers?",
    "options": ["The ringtone", "Speech-to-text quality on Nigerian accents, Pidgin and local languages, tested on real audio", "The colour of the dashboard", "The number of tools"],
    "answer": 1,
    "explanation": "If the words are heard wrong, everything after is wrong."
  }
]
```
