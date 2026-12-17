// Supabase Edge Function: Secure Gemini AI Proxy for MarksBoard
// Deploy:
//   1. supabase secrets set GEMINI_API_KEY=your_google_ai_studio_key
//   2. supabase functions deploy gemini-scan --no-verify-jwt

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface ModelCandidate {
  model: string;
  apiVersion: 'v1beta' | 'v1';
}

const FALLBACK_CANDIDATES: ModelCandidate[] = [
  { model: 'gemini-2.0-flash', apiVersion: 'v1beta' },
  { model: 'gemini-2.0-flash-lite', apiVersion: 'v1beta' },
  { model: 'gemini-2.5-flash', apiVersion: 'v1beta' },
  { model: 'gemini-1.5-flash-latest', apiVersion: 'v1beta' },
  { model: 'gemini-1.5-flash-002', apiVersion: 'v1beta' },
  { model: 'gemini-2.0-flash-exp', apiVersion: 'v1beta' },
  { model: 'gemini-2.5-pro', apiVersion: 'v1beta' },
];

function scoreModel(name: string): number {
  let score = 0;
  const lower = name.toLowerCase();
  if (lower.includes('gemini')) score += 100;
  if (lower.includes('flash')) score += 60;
  if (lower.includes('2.0')) score += 50;
  else if (lower.includes('2.5')) score += 45;
  else if (lower.includes('1.5')) score += 20;
  if (lower.includes('lite')) score += 15;
  if (lower.includes('latest')) score += 12;
  if (lower.includes('002')) score += 10;
  if (lower.includes('exp') || lower.includes('preview')) score -= 5;
  if (lower.includes('pro')) score += 25;
  return score;
}

async function discoverSupportedModels(
  apiKey: string,
  hasPdf: boolean
): Promise<ModelCandidate[]> {
  const discovered: ModelCandidate[] = [];
  const versions: Array<'v1beta' | 'v1'> = hasPdf ? ['v1beta'] : ['v1beta', 'v1'];

  for (const ver of versions) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/${ver}/models`, {
        headers: { 'x-goog-api-key': apiKey },
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data?.models)) {
        for (const m of data.models) {
          const methods = m.supportedGenerationMethods;
          if (Array.isArray(methods) && methods.includes('generateContent')) {
            const cleanName = String(m.name || '').replace(/^models\//, '');
            if (cleanName === 'gemini-1.5-flash' && ver === 'v1beta') continue;
            if (
              cleanName &&
              !discovered.some((d) => d.model === cleanName && d.apiVersion === ver)
            ) {
              discovered.push({ model: cleanName, apiVersion: ver });
            }
          }
        }
      }
    } catch {
      // ignore discovery errors and use fallbacks
    }
  }

  discovered.sort((a, b) => scoreModel(b.model) - scoreModel(a.model));
  return discovered;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const apiKey = (Deno.env.get('GEMINI_API_KEY') || '').trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'Server GEMINI_API_KEY secret is not configured yet. Add it in Supabase Edge Function secrets.',
      },
      500
    );
  }

  try {
    const body = await req.json();
    const parts = Array.isArray(body?.parts) ? body.parts : [];
    if (parts.length === 0) {
      return jsonResponse({ error: 'Missing Gemini request parts.' }, 400);
    }

    const hasPdf = parts.some(
      (p: any) => p?.inlineData?.mimeType === 'application/pdf'
    );

    let candidates = await discoverSupportedModels(apiKey, hasPdf);
    const availableFallbacks = hasPdf
      ? FALLBACK_CANDIDATES.filter((c) => c.apiVersion === 'v1beta')
      : FALLBACK_CANDIDATES;

    if (candidates.length === 0) {
      candidates = availableFallbacks;
    } else {
      for (const fb of availableFallbacks) {
        if (!candidates.some((c) => c.model === fb.model)) {
          candidates.push(fb);
        }
      }
    }

    let lastError = 'Failed to invoke Gemini AI.';

    for (const candidate of candidates) {
      const { model, apiVersion } = candidate;
      try {
        const payload: any = {
          contents: [{ parts }],
          generationConfig: { temperature: 0.1 },
        };
        if (apiVersion === 'v1beta') {
          payload.generationConfig.responseMimeType = 'application/json';
        }

        const res = await fetch(
          `https://generativelanguage.googleapis.com/${apiVersion}/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify(payload),
          }
        );

        if (!res.ok) {
          const errText = await res.text();
          try {
            const parsed = JSON.parse(errText);
            lastError = parsed?.error?.message || `Gemini API error (${res.status})`;
          } catch {
            lastError = `Gemini API error (${res.status})`;
          }
          continue;
        }

        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          lastError = 'Gemini returned an empty response.';
          continue;
        }

        return jsonResponse({ rawText, modelUsed: model }, 200);
      } catch (err: any) {
        lastError = err?.message || lastError;
      }
    }

    return jsonResponse({ error: lastError }, 502);
  } catch (err: any) {
    return jsonResponse({ error: err?.message || 'Invalid request body' }, 400);
  }
});
