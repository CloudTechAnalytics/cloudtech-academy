// Serves /challenges/:slug: the app shell with the campaign's own title, description and image in the head, so search
// engines and link previews (WhatsApp, Facebook, X, LinkedIn) see the campaign. Campaigns are made in the admin after a
// deploy, so they can't be prerendered at build time like the course pages. Falls back to the plain shell on any problem.
import fs from "node:fs";
import path from "node:path";

const SITE_URL = "https://academy.cloudtechanalytics.com";

/** VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from the environment, else from the committed .env.production. */
function supabaseConfig() {
  let url = process.env.VITE_SUPABASE_URL;
  let key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    try {
      const env = fs.readFileSync(path.join(process.cwd(), ".env.production"), "utf8");
      url ||= env.match(/^VITE_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
      key ||= env.match(/^VITE_SUPABASE_ANON_KEY=(.+)$/m)?.[1]?.trim();
    } catch {
      /* no file */
    }
  }
  return url && key ? { url: url.replace(/\/$/, ""), key } : null;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function setMeta(html, attr, name, content) {
  const tag = `<meta ${attr}="${name}" content="${esc(content)}" />`;
  const re = new RegExp(`<meta ${attr}="${name.replace(/[:.]/g, "\\$&")}"[^>]*>`);
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `${tag}</head>`);
}

export default async function handler(req, res) {
  const slug = String(req.query.slug ?? "").toLowerCase();
  const host = req.headers["x-forwarded-host"] ?? req.headers.host;
  const proto = req.headers["x-forwarded-proto"] ?? "https";
  let html;
  try {
    const shell = await fetch(`${proto}://${host}/app`);
    html = await shell.text();
  } catch {
    res.statusCode = 502;
    return res.end("The page couldn't load. Please refresh.");
  }

  try {
    const cfg = supabaseConfig();
    if (cfg && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 100) {
      const r = await fetch(`${cfg.url}/rest/v1/rpc/get_campaign`, {
        method: "POST",
        headers: { apikey: cfg.key, authorization: `Bearer ${cfg.key}`, "content-type": "application/json" },
        body: JSON.stringify({ p_slug: slug }),
        signal: AbortSignal.timeout(2500),
      });
      const c = r.ok ? await r.json() : null;
      if (c && c.slug) {
        const title = `${c.title} | CloudTech Academy`;
        const description = c.short_description || c.headline || "A live, project-based challenge from CloudTech Academy.";
        const url = `${SITE_URL}/challenges/${c.slug}`;
        const image = c.cover_image && /^https?:\/\//.test(c.cover_image) ? c.cover_image : `${SITE_URL}/og-image.png`;
        const indexable = c.status === "published" && c.visibility === "public";
        html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
        html = setMeta(html, "name", "description", description);
        html = setMeta(html, "name", "robots", indexable ? "index, follow" : "noindex, follow");
        html = html.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(url)}" />`);
        for (const [k, v] of [["og:title", title], ["og:description", description], ["og:url", url], ["og:image", image]]) html = setMeta(html, "property", k, v);
        for (const [k, v] of [["twitter:title", title], ["twitter:description", description], ["twitter:image", image]]) html = setMeta(html, "name", k, v);
        res.setHeader("cache-control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
      } else {
        res.setHeader("cache-control", "public, max-age=0, s-maxage=60");
      }
    }
  } catch {
    /* serve the plain shell */
  }
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.end(html);
}
