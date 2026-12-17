"""Builds the Data Challenge flyer from a settings file, in the sizes each place needs.

Run:  python marketing/challenges/build_flyer.py marketing/challenges/january-2027.json
Output: marketing/challenges/<settings name>/flyer-feed.png  (1080x1350: Instagram, Facebook, WhatsApp)
                                            flyer-story.png (1080x1920: Status, Stories, Reels)
                                            flyer-link.png  (1200x630: the campaign's cover image and link previews)
        and the HTML each one was rendered from.

For the next challenge, copy the .json, change the dates, prices and wording, and run it again.
Needs Chrome or Chromium (set CHROME to its path if it isn't found) and the fonts in marketing/ads/fonts.
"""
import html
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
FONTS = (HERE.parent / "ads" / "fonts").resolve().as_uri()


def find_chrome():
    if os.environ.get("CHROME"):
        return os.environ["CHROME"]
    for p in [
        Path(os.environ.get("PROGRAMFILES", "C:/Program Files")) / "Google/Chrome/Application/chrome.exe",
        Path(os.environ.get("PROGRAMFILES(X86)", "C:/Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe",
    ]:
        if p.exists():
            return str(p)
    found = sorted((Path(os.environ.get("LOCALAPPDATA", "")) / "ms-playwright").glob("chromium-*/chrome-win*/chrome.exe"))
    return str(found[-1]) if found else "chrome"


LOGO = (
    '<svg viewBox="0 0 682 682" class="mark"><rect width="170" height="170" rx="30" fill="#C9A45C"/><g fill="#F8F5EF" fill-opacity=".22">'
    '<rect x="256" width="170" height="170" rx="30"/><rect x="512" width="170" height="170" rx="30"/><rect y="256" width="170" height="170" rx="30"/>'
    '<rect y="512" width="170" height="170" rx="30"/><rect x="256" y="256" width="426" height="426" rx="44"/></g></svg>'
)
ICON = {
    "cal": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>',
    "clock": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    "pin": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    "users": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.7.8 2.8 2.6 3 5.2"/></svg>',
}

# Size presets: canvas, padding and a scale for type.
SIZES = {
    "feed": dict(w=1080, h=1350, pad=80, s=1.0, layout="stack"),
    "story": dict(w=1080, h=1920, pad=84, s=1.08, layout="stack", top=200, bottom=300),
    "link": dict(w=1200, h=630, pad=56, s=0.62, layout="split"),
}


def page(c, size):
    z = SIZES[size]
    s = z["s"]
    e = {k: html.escape(v) if isinstance(v, str) else v for k, v in c.items()}
    px = lambda n: f"{round(n * s)}px"  # noqa: E731
    facts = [("cal", e["dates"]), ("clock", e["sessions"]), ("pin", e["format"])] + ([("users", e["places"])] if e.get("places") else [])
    facts_html = "".join(f'<div class="fact"><span class="ic">{ICON[i]}</span>{t}</div>' for i, t in facts)
    phases = "".join(
        f'<div class="ph"><div class="d">{html.escape(p["days"])}</div><div class="n serif">{html.escape(p["name"])}</div><div class="o">{html.escape(p["note"])}</div></div>'
        for p in c["phases"]
    )
    price = (
        f'<div class="price"><span class="serif big">{e["early_price"]}</span><span class="was">{e["price"]}</span><span class="tag">{e["early_note"]}</span></div>'
        if c.get("early_price")
        else f'<div class="price"><span class="serif big">{e["price"]}</span></div>'
    )
    brand = f'<div class="logo">{LOGO}<div><div class="w serif">CloudTech</div><div class="s">ACADEMY</div></div></div>'
    cta = f'<div class="cta"><span class="btn">{e["cta"]} →</span><span class="url">{e["url"]}</span></div>'

    if z["layout"] == "split":
        body = f"""
<div class="pad split">
  <div class="left">
    {brand}
    <div class="kick" style="margin-top:{px(46)}">{e["kicker"]}</div>
    <div class="serif title">{e["title"]}</div>
    <div class="head">{e["headline"]}</div>
    <div class="facts">{facts_html}</div>
  </div>
  <div class="right">
    <div class="phases">{phases}</div>
    {price}
    {cta}
  </div>
</div>"""
    else:
        top = z.get("top", 0)
        bottom = z.get("bottom", 0)
        body = f"""
<div class="pad" style="padding-top:{z["pad"] + top}px;padding-bottom:{z["pad"] + bottom}px">
  <div class="row">{brand}<span class="chip">Live · Online</span></div>
  <div class="kick" style="margin-top:{px(64)}">{e["kicker"]}</div>
  <div class="serif title">{e["title"]}</div>
  <div class="head">{e["headline"]}</div>
  <div class="phases">{phases}</div>
  <div class="facts">{facts_html}</div>
  <div style="flex:1"></div>
  <div class="foot">{price}{cta}</div>
</div>"""

    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face {{ font-family: PF; src: url('{FONTS}/playfair-700.woff2'); font-weight: 700; }}
@font-face {{ font-family: PF; src: url('{FONTS}/playfair-600.woff2'); font-weight: 600; }}
@font-face {{ font-family: IN; src: url('{FONTS}/inter.woff2'); font-weight: 100 900; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{ width: {z["w"]}px; height: {z["h"]}px; overflow: hidden; }}
body {{ font-family: IN, 'Segoe UI', Arial, sans-serif; color: #F8F5EF; background: #171717; position: relative; }}
body::before {{ content: ""; position: absolute; inset: 0; background:
  radial-gradient({px(900)} {px(620)} at 92% 2%, rgba(201,164,92,.26), transparent 62%),
  radial-gradient({px(700)} {px(500)} at 0% 100%, rgba(201,164,92,.10), transparent 60%),
  linear-gradient(115deg, transparent 62%, rgba(255,255,255,.025) 62%); }}
body::after {{ content: ""; position: absolute; inset: 0; opacity: .5;
  background-image: linear-gradient(rgba(201,164,92,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(201,164,92,.07) 1px, transparent 1px);
  background-size: {px(90)} {px(90)}; mask-image: linear-gradient(180deg, #000 0%, transparent 55%); }}
.serif {{ font-family: PF, Georgia, serif; font-weight: 700; letter-spacing: -0.015em; font-variant-numeric: lining-nums; }}
.pad {{ position: absolute; inset: 0; padding: {z["pad"]}px; display: flex; flex-direction: column; z-index: 1; }}
.row {{ display: flex; justify-content: space-between; align-items: center; }}
.logo {{ display: flex; align-items: center; gap: {px(18)}; }}
.mark {{ width: {px(64)}; height: {px(64)}; }}
.logo .w {{ font-size: {px(38)}; line-height: 1; }}
.logo .s {{ font-size: {px(15)}; letter-spacing: .34em; color: #C9A45C; font-weight: 600; margin-top: {px(6)}; }}
.chip {{ border: 1.5px solid rgba(201,164,92,.5); color: #E9D7AE; border-radius: 999px; padding: {px(12)} {px(24)}; font-size: {px(22)}; font-weight: 600; }}
.kick {{ font-size: {px(24)}; letter-spacing: .28em; text-transform: uppercase; font-weight: 700; color: #C9A45C; }}
.title {{ font-size: {px(128)}; line-height: .98; margin-top: {px(18)}; }}
.head {{ font-size: {px(34)}; line-height: 1.35; color: rgba(248,245,239,.78); margin-top: {px(26)}; max-width: {px(880)}; }}
.phases {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: {px(14)}; margin-top: {px(52)}; }}
.ph {{ border-radius: {px(20)}; padding: {px(22)} {px(20)}; background: rgba(248,245,239,.05); border: 1.5px solid rgba(248,245,239,.10); }}
.ph:last-child {{ background: #C9A45C; color: #171717; border-color: #C9A45C; }}
.ph .d {{ font-size: {px(19)}; font-weight: 600; opacity: .7; }}
.ph .n {{ font-size: {px(38)}; margin-top: {px(8)}; }}
.ph .o {{ font-size: {px(19)}; margin-top: {px(6)}; opacity: .75; line-height: 1.3; }}
.facts {{ display: grid; grid-template-columns: 1fr 1fr; gap: {px(16)} {px(28)}; margin-top: {px(40)}; font-size: {px(27)}; color: rgba(248,245,239,.9); }}
.fact {{ display: flex; align-items: center; gap: {px(14)}; }}
.ic {{ width: {px(46)}; height: {px(46)}; flex: none; border-radius: {px(12)}; background: rgba(201,164,92,.16); color: #C9A45C; display: grid; place-items: center; }}
.ic svg {{ width: {px(24)}; height: {px(24)}; }}
.foot {{ margin-top: {px(44)}; border-top: 1.5px solid rgba(248,245,239,.14); padding-top: {px(34)}; display: flex; flex-direction: column; gap: {px(26)}; }}
.price {{ display: flex; align-items: baseline; gap: {px(18)}; flex-wrap: wrap; }}
.price .big {{ font-size: {px(84)}; line-height: 1; color: #F8F5EF; }}
.price .was {{ font-size: {px(36)}; text-decoration: line-through; opacity: .5; }}
.price .tag {{ font-size: {px(22)}; font-weight: 700; color: #171717; background: #C9A45C; border-radius: 999px; padding: {px(8)} {px(18)}; align-self: center; }}
.cta {{ display: flex; align-items: center; gap: {px(24)}; flex-wrap: wrap; }}
.btn {{ background: #C9A45C; color: #171717; font-weight: 800; font-size: {px(32)}; border-radius: {px(18)}; padding: {px(22)} {px(38)}; }}
.url {{ font-size: {px(25)}; font-weight: 600; color: #E9D7AE; }}
.split {{ flex-direction: row; gap: {px(70)}; }}
.split .left {{ flex: 1.15; display: flex; flex-direction: column; }}
.split .right {{ flex: 1; display: flex; flex-direction: column; justify-content: center; gap: {px(34)}; }}
.split .title {{ font-size: {px(118)}; }}
.split .phases {{ grid-template-columns: 1fr 1fr; margin-top: 0; }}
.split .facts {{ grid-template-columns: 1fr; gap: {px(12)}; font-size: {px(26)}; }}
.split .url {{ display: none; }}
</style></head><body>{body}</body></html>"""


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage: python marketing/challenges/build_flyer.py <settings.json>")
    cfg_path = Path(sys.argv[1])
    c = json.loads(cfg_path.read_text(encoding="utf-8"))
    out = HERE / cfg_path.stem
    out.mkdir(exist_ok=True)
    chrome = find_chrome()
    for size, z in SIZES.items():
        h = out / f"flyer-{size}.html"
        png = out / f"flyer-{size}.png"
        h.write_text(page(c, size), encoding="utf-8")
        subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
             f"--window-size={z['w']},{z['h']}", f"--screenshot={png.resolve()}", h.resolve().as_uri()],
            check=True, capture_output=True, timeout=90,
        )
        print(f"wrote {png.relative_to(HERE.parent.parent)}")


if __name__ == "__main__":
    main()
