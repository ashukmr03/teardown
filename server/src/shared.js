export const POST_FORMATS = ["Text post", "Carousel", "Video"];
export const FORMAT_GUIDE = {
  "Text post": { template: "Format: a plain LinkedIn text post.", draft: "Format: a plain LinkedIn text post." },
  Carousel: {
    template: "Format: a LinkedIn carousel (PDF slides). Lay the template out as 'Slide 1 — Cover: [Hook]', 'Slide 2 — ...' through 6-10 slides, each a short headline placeholder plus at most 1-2 lines, ending with a CTA slide. Then 'Caption:' with a short caption template.",
    draft: "Format: a LinkedIn carousel. Keep the slide-by-slide flow (6-10 short sections ending with the CTA) but output ready-to-publish text: never write labels like 'Slide 1', 'Cover', 'Hook', 'Conclusion', 'CTA' or 'Caption:'. Separate sections with a blank line.",
  },
  Video: {
    template: "Format: a short LinkedIn video (30-90s). Lay out a script: 'Hook (0-3s): [...]', 3-5 timed beats with 'On screen:' and 'Say:' placeholders, then 'CTA:'. Then 'Caption:' with a short caption template.",
    draft: "Format: a short LinkedIn video post. Follow the flow (opening, 3-5 beats, closing CTA) but output ready-to-publish text: never write labels or timings like 'Hook (0-3s)', 'On screen:', 'Say:', 'Beat', 'CTA:' or 'Caption:'. Separate sections with a blank line.",
  },
};
export const normalizeFormat = (v) => (POST_FORMATS.includes(v) ? v : "Text post");
export function tasteBrief(t) {
  if (!t) return "No taste profile: use a clear, professional, plain voice.";
  return `Niche: ${t.niche}. Audience: ${t.targetAudience}. Tone: ${t.tone}. Length: ${t.length}. CTA style: ${t.ctaStyle}. Never use: ${(t.bannedPhrases || []).join(", ") || "none"}.${t.samplePosts?.length ? `\nVoice samples:\n${t.samplePosts.join("\n---\n")}` : ""}`;
}
// Scraping a public LinkedIn post page (JSON-LD) — the "extraction" module.
export const isLinkedInPostUrl = (u) => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)linkedin\.com$/.test(x.hostname) && /^\/(posts|feed\/update|pulse)\//.test(x.pathname); } catch { return false; } };
export const isLinkedInShortUrl = (u) => { try { return new URL(u).hostname === "lnkd.in"; } catch { return false; } };
export function parseLinkedInPostHtml(html) {
  let text = "", creator = "";
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const d = JSON.parse(m[1]); const body = d.articleBody ?? d.text; if (typeof body === "string" && body.length > text.length) { text = body; creator = d.author?.name ?? ""; } } catch {}
  }
  if (!text) { const og = html.match(/<meta property="og:description" content="([^"]*)"/); text = og ? og[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'") : ""; }
  if (!text.trim()) return null;
  const format = /VideoObject|<video|og:video/i.test(html) ? "Video" : /native-document|feed-shared-document|\/document\//i.test(html) ? "Carousel" : "Text post";
  return { text: text.trim(), creator, format };
}
