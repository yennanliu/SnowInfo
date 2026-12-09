import { DEFAULT_MODELS, llmFromEnv, parseJsonReply } from './llm';

function capture(reply: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(reply), { status: 200 });
  };
  return { calls, fetchFn };
}

describe('llmFromEnv', () => {
  it('is null without a key', () => {
    expect(llmFromEnv({})).toBeNull();
  });

  it('prefers Gemini, sends the key in a header and asks for JSON', async () => {
    const { calls, fetchFn } = capture({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] });
    const llm = llmFromEnv({ GEMINI_API_KEY: 'g-key', OPENAI_API_KEY: 'o-key' }, fetchFn)!;
    expect(llm.name).toBe(`Gemini (${DEFAULT_MODELS.gemini})`);
    expect(await llm.json('hi')).toEqual({ ok: true });
    expect(calls[0]!.url).toContain(`/models/${DEFAULT_MODELS.gemini}:generateContent`);
    expect(calls[0]!.url).not.toContain('g-key');
    expect((calls[0]!.init.headers as Record<string, string>)['x-goog-api-key']).toBe('g-key');
    expect(JSON.parse(calls[0]!.init.body as string).generationConfig.responseMimeType).toBe('application/json');
  });

  it('uses OpenAI when asked or when it is the only key, with the model from LLM_MODEL', async () => {
    const { calls, fetchFn } = capture({ choices: [{ message: { content: '{"n":1}' } }] });
    const llm = llmFromEnv({ GEMINI_API_KEY: 'g', OPENAI_API_KEY: 'o-key', LLM_PROVIDER: 'openai', LLM_MODEL: 'gpt-x' }, fetchFn)!;
    expect(llm.name).toBe('OpenAI (gpt-x)');
    expect(await llm.json('hi')).toEqual({ n: 1 });
    expect((calls[0]!.init.headers as Record<string, string>).authorization).toBe('Bearer o-key');
    expect(JSON.parse(calls[0]!.init.body as string).model).toBe('gpt-x');
    expect(llmFromEnv({ OPENAI_API_KEY: 'o' })!.name).toBe(`OpenAI (${DEFAULT_MODELS.openai})`);
  });

  it('reports an HTTP error without the key', async () => {
    const llm = llmFromEnv({ GEMINI_API_KEY: 'secret' }, async () => new Response('no', { status: 429 }))!;
    await expect(llm.json('hi')).rejects.toThrow('Gemini HTTP 429');
  });
});

describe('parseJsonReply', () => {
  it('reads bare and fenced JSON', () => {
    expect(parseJsonReply('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonReply('Here:\n```json\n{"a":2}\n```')).toEqual({ a: 2 });
  });
});
