// Calls the configured OpenAI-compatible API. Never logs credentials or prompts.
export async function askJson(system, user) {
  const key = process.env.AI_API_KEY?.trim();
  if (!key) throw new Error("AI_API_KEY is missing in server/.env. Save it and restart the server.");
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").trim().replace(/\/+$/, "");
  const model = (process.env.AI_MODEL || "gpt-4o-mini").trim();
  const endpoint = `${base}/chat/completions`;
  const safe = (value) => String(value).split(key).join("[redacted]").slice(0, 1500);
  let res;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, response_format: { type: "json_object" },
        messages: [{ role: "system", content: system + " Reply with a single JSON object only." }, { role: "user", content: user }] }),
    });
  } catch {
    console.error("[AI] Connection failed. Check AI_BASE_URL and your internet connection.");
    throw new Error("Could not reach the AI provider. Check AI_BASE_URL and your internet connection.");
  }
  const raw = await res.text();
  if (!res.ok) {
    let detail = "";
    try {
      const error = JSON.parse(raw)?.error;
      detail = typeof error === "string" ? error : error?.message || "";
    } catch { /* Non-JSON error: do not print potentially sensitive HTML. */ }
    const message = `AI request failed (${res.status})${detail ? `: ${safe(detail)}` : ": provider returned no JSON error detail"}`;
    console.error(`[AI] ${message}`);
    throw new Error(message);
  }
  try {
    const data = JSON.parse(raw);
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("Missing content");
    return JSON.parse(content);
  } catch {
    console.error("[AI] Provider returned an unexpected response instead of valid JSON.");
    throw new Error("AI returned an unexpected response. Your input is preserved; check the configured model supports JSON output.");
  }
}
