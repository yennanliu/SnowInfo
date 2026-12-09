/**
 * A small JSON-only LLM client for the data scripts: Gemini when
 * GEMINI_API_KEY is set, else OpenAI when OPENAI_API_KEY is set, else none.
 * LLM_PROVIDER (gemini | openai) picks one when both are set, and LLM_MODEL
 * overrides the model. Keys come from the environment only (CI secrets or a
 * local `node --env-file`), never from the repo.
 */

export interface Llm {
  name: string;
  /** Sends one prompt and returns the reply parsed as JSON. */
  json<T>(prompt: string): Promise<T>;
}

type Env = Record<string, string | undefined>;
type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

export const DEFAULT_MODELS = { gemini: 'gemini-flash-latest', openai: 'gpt-5-mini' } as const;

/** Pulls the JSON out of a reply, also when a model wraps it in a ``` fence. */
export function parseJsonReply<T>(text: string): T {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  return JSON.parse((fenced?.[1] ?? text).trim()) as T;
}

export function llmFromEnv(env: Env = process.env, fetchFn: FetchFn = (u, i) => fetch(u, i)): Llm | null {
  const wanted = env.LLM_PROVIDER;
  const provider = wanted === 'openai' || wanted === 'gemini' ? wanted : env.GEMINI_API_KEY ? 'gemini' : env.OPENAI_API_KEY ? 'openai' : null;
  if (provider === 'gemini' && env.GEMINI_API_KEY) {
    const key = env.GEMINI_API_KEY;
    const model = env.LLM_MODEL ?? DEFAULT_MODELS.gemini;
    return {
      name: `Gemini (${model})`,
      async json<T>(prompt: string) {
        const res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0 },
          }),
          signal: AbortSignal.timeout(120_000),
        });
        if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
        const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        return parseJsonReply<T>(data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '');
      },
    };
  }
  if (provider === 'openai' && env.OPENAI_API_KEY) {
    const key = env.OPENAI_API_KEY;
    const model = env.LLM_MODEL ?? DEFAULT_MODELS.openai;
    return {
      name: `OpenAI (${model})`,
      async json<T>(prompt: string) {
        const res = await fetchFn('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], response_format: { type: 'json_object' } }),
          signal: AbortSignal.timeout(120_000),
        });
        if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
        const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
        return parseJsonReply<T>(data.choices?.[0]?.message?.content ?? '');
      },
    };
  }
  return null;
}
