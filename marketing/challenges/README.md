# Data Challenge flyers

One settings file per cohort, one command, three flyers.

| File | Size | Use it for |
|---|---|---|
| `flyer-feed.png` | 1080 × 1350 | Instagram and Facebook posts, WhatsApp chats |
| `flyer-story.png` | 1080 × 1920 | WhatsApp Status, Instagram and Facebook Stories |
| `flyer-link.png` | 1200 × 630 | The campaign's cover image (Admin → Challenges & Promotions) and link previews |

## Starting a new challenge

1. Copy `january-2027.json` and name it for the new cohort, e.g. `february-2027.json`.
2. Change the kicker, dates, sessions, phases, prices, early-bird note and places.
   Remove `early_price` and `early_note` if there's no early bird; remove `places` for no limit.
3. Run:

   ```
   python marketing/challenges/build_flyer.py marketing/challenges/february-2027.json
   ```

4. The flyers are in `marketing/challenges/february-2027/`.
5. In Admin → Challenges & Promotions, duplicate the last campaign, update it, and upload `flyer-link.png`
   as the cover image (or paste its link). Then preview and publish.

Needs Chrome or Edge installed (or set `CHROME` to a Chromium path).
