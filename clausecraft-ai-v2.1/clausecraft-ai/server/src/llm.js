// Optional LLM layer. Everything in the app works without it; with a key it adds AI-written alternatives and explanations.
const provider = () => {
  const p = (process.env.LLM_PROVIDER || '').toLowerCase();
  if ((p === 'gemini' || !p) && process.env.GEMINI_API_KEY) return 'gemini';
  if ((p === 'openai' || !p) && process.env.OPENAI_API_KEY) return 'openai';
  return null;
};

export const llmStatus = () => ({ enabled: !!provider(), provider: provider() });

export async function askJSON(system, user, timeoutMs = 25000) {
  const p = provider();
  if (!p) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let raw;
    if (p === 'gemini') {
      const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
        }),
      });
      if (!res.ok) throw new Error(`Gemini ${res.status}`);
      raw = (await res.json()).candidates?.[0]?.content?.parts?.[0]?.text;
    } else {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini', temperature: 0.3, response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      });
      if (!res.ok) throw new Error(`OpenAI ${res.status}`);
      raw = (await res.json()).choices?.[0]?.message?.content;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.warn('[llm] falling back to rules:', e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const SYSTEM = `You are a contract drafting assistant for non-lawyers (India-first). You never give legal advice, never claim legal compliance, and never invent statutes or case law. Keep wording plain and concrete. Return only JSON.`;
