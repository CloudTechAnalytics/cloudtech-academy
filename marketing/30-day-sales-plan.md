# 30-day sales plan: from attention to enrolments

The funnel for the month:

1. An **ad or post** sends people to the free live class page.
2. People **save a seat** on `academy.cloudtechanalytics.com/live`. They give their name, email and WhatsApp number.
3. They **join the class WhatsApp group**, where you send reminders and the link.
4. At the **free live class** (one a week, 60 minutes), you teach something useful, then show the programme.
5. You make an **offer with a deadline**: the Early Bird price ends on a set date. The two-part payment plan makes it affordable.
6. People **apply** at `/apply/<programme>`, and you confirm their payment.
7. **Referrals** bring in more people: students share their `/refer` link and earn the reward you set.

Everything below uses assets you already have:

- **Ad film:** `Downloads/CloudTech-Academy-Ad-Real-People/` (16x9 and 9x16).
- **Conversation film:** `Downloads/CloudTech-Academy-Conversations/` (16x9 and 9x16).
- **Programme flyers:** `Downloads/CloudTech-Programme-Flyers-Bold/`.
- **Short voice videos:** `marketing/ads/voice/out/` (30 of them).
- **Daily post images:** `marketing/posts/png/`, with their captions in `marketing/posts/captions.md`.

Ad copy is in [ad-copy.md](ad-copy.md).

---

## Before day 1 (setup, about two hours)

- [ ] **Run the database migration** `supabase/migrations/0028_promotions_and_referrals.sql`, then deploy the site. Do this in that order: the programme editor saves the new promotion fields.
- [ ] **Measure the ads.** Add your Meta Pixel ID (and Google Ads ID if you use it) in **Admin → Settings → Tracking**. A class sign-up is reported as a *Lead*, so ask Meta to optimise for Leads.
- [ ] **Create the first free class** in **Admin → Events**:
  - type *Masterclass*;
  - **Registration required** on;
  - **Featured** on;
  - status *Registration open*;
  - a few "What you'll learn" points;
  - the **WhatsApp group link** for that class.

  `/live` always shows the next featured class, so it never goes stale.
- [ ] **Set the next batch for each programme** in **Admin → Applications → Batches**: the start date, class times, the last day to apply, and seats (for example 30).
- [ ] **Set the Early Bird** in **Admin → Programmes → (programme)**:
  - switch on "Discount is available now";
  - name the promotion *Early Bird*;
  - set the **end date** (suggested: day 28 at 11:59pm);
  - turn on two-part payment.

  The programme page and the enrolment form then show the deadline, with a countdown in its final week.
- [ ] **Switch on referrals** in **Admin → Referrals**. Write the reward exactly as you'll pay it, for example: "NGN 10,000 for every friend who enrolls in a Professional Programme". Learners then see *Refer a friend* in their menu and dashboard.
- [ ] **Do one real test** from your phone:
  1. save a seat on `/live`;
  2. apply for a programme;
  3. record the payment in Admin;
  4. check that the classroom opens.

## The weekly rhythm (repeat four times)

| Day | What | Where |
|---|---|---|
| Mon | Announce this week's class. Post the 9x16 **ad film** with the class caption. | Reels, TikTok, Status, Facebook |
| Tue | Post a voice tip video on the class topic (list below). | Reels, TikTok |
| Wed | **Reminder 1** to the class group: "Tomorrow, 7pm." Post a **conversation film** clip. | WhatsApp group, Status, Reels |
| Thu | **Class day.** Send reminders in the morning and 1 hour before, then teach live at 7pm WAT. | WhatsApp group, Zoom/Meet |
| Fri | **Follow-up 1:** the replay or key slides, plus the programme offer and the Early Bird date. | WhatsApp group, email |
| Sat | Post a programme flyer from `CloudTech-Programme-Flyers-Bold/`, with the deadline in the caption. | Instagram feed, Facebook, Status |
| Sun | **Follow-up 2:** answer the week's questions, share a student win, and remind people of the deadline. | WhatsApp group, Status |

On top of this, keep one organic post a day from `marketing/posts/posting-plan.md`.

## The four classes

Each class teaches something real for 40 minutes, then spends 10 minutes on the programme and 10 on questions.

| Week | Class title | Leads to | Tip videos to post that week |
|---|---|---|---|
| 1 | **From Excel to Dashboard in 60 Minutes** | Professional Data Analytics | `16-xlookup`, `13-dashboard-question`, `27-excel-duplicates` |
| 2 | **Build a WhatsApp AI Assistant for Your Business** | Professional AI Agents | `22-automation-weekly`, `17-ai-changes-job`, `09-sell-online` |
| 3 | **Your First Machine Learning Model, Live** | Professional Data Science / AI Engineering | `23-python-three-lines`, `24-median-not-mean`, `28-students-ai` |
| 4 | **How to Get Hired as a Business Analyst** | Professional Business Analysis | `14-start-as-analyst`, `18-cv-achievements`, `20-five-questions` |

## The deadline arc

| Days | Focus |
|---|---|
| 1–7 | Fill the first class. No hard selling yet. |
| 8–21 | After every class, make the offer: "Early Bird ends [date]. Pay half to start." |
| 22–28 | Deadline week. The countdown is on the programme pages. Post about it on days 22, 25, 27 and 28. |
| 28 | Early Bird closes at 11:59pm. Message only the people who applied but haven't paid. |
| 29–30 | Welcome the new students and announce the next class. |

When the Early Bird ends, it really ends. A deadline that keeps moving stops working.

## WhatsApp messages to copy

**When someone joins the class group**
> Welcome! 🎉 You're in for **[class title]** on **Thursday at 7pm WAT**. The link will be posted here 1 hour before we start. Bring a laptop if you can.

**Morning of the class**
> Today's the day! **[class title]** starts at **7pm WAT**. Set a reminder now. See you there.

**1 hour before**
> We start in 1 hour. Here's your link: [link]. Come a few minutes early.

**The day after (the offer)**
> Thanks for joining last night! 🙌 If you want to go from here to job-ready, **[programme]** starts on **[batch date]**.
> ✅ Live classes and real projects
> ✅ A professional certificate
> ✅ Pay in two parts
> The **Early Bird price ends [date]**. Apply here: academy.cloudtechanalytics.com/apply/[programme-slug]

**Deadline week**
> Quick reminder: the Early Bird for **[programme]** ends **[day] at midnight**. After that it goes back to the full price. Questions? Reply here.

## What to watch every Monday

Write these four numbers down every week, from Meta Ads Manager and Admin → Events / Applications / Payments:

| Number | Where to find it | What it tells you |
|---|---|---|
| **Cost per class sign-up** | Meta Ads Manager | Which ad to keep and which to switch off |
| **Show-up rate** (attended ÷ signed up) | Admin → Events → Registrations (mark attendance) | Whether reminders work |
| **Applications** | Admin → Applications | Whether the class sells the programme |
| **Paid enrolments** | Admin → Payments | The only number that pays the bills |

After week 1:

- Keep the ad with the lowest cost per sign-up and pause the rest.
- If sign-ups are good but applications are low, change the class ending (the offer), not the ads.
