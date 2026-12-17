// Cloudflare Worker: Secure Gemini AI Proxy for MarksBoard
// Quick Deploy (100% Free, No Credit Card Needed):
//   1. Go to https://dash.cloudflare.com -> Workers & Pages -> Create Worker
//   2. Paste this entire file and click Deploy
//   3. Go to Worker Settings -> Variables & Secrets -> Add Secret named: GEMINI_API_KEY
//   4. Copy your Worker URL (e.g. https://marksboard-ai.your-name.workers.dev)
//   5. Add it as GitHub Secret VITE_GEMINI_PROXY_URL in your MarksBoard repo!

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const FALLBACK_CANDIDATES = [
  { model: 'gemini-2.0-flash', apiVersion: 'v1beta' },
  { model: 'gemini-2.0-flash-lite', apiVersion: 'v1beta' },
  { model: 'gemini-2.5-flash', apiVersion: 'v1beta' },
  { model: 'gemini-1.5-flash-latest', apiVersion: 'v1beta' },
  { model: 'gemini-1.5-flash-002', apiVersion: 'v1beta' },
  { model: 'gemini-2.0-flash-exp', apiVersion: 'v1beta' },
  { model: 'gemini-2.5-pro', apiVersion: 'v1beta' },
];

function scoreModel(name) {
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

async function discoverSupportedModels(apiKey, hasPdf) {
  const discovered = [];
  const versions = hasPdf ? ['v1beta'] : ['v1beta', 'v1'];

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
      // ignore and fall back
    }
  }

  discovered.sort((a, b) => scoreModel(b.model) - scoreModel(a.model));
  return discovered;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response('ok', { headers: CORS_HEADERS });
    }

    if (request.method === 'GET') {
      return jsonResponse({
        status: 'ok',
        service: 'MarksBoard Gemini AI Proxy',
        keyConfigured: Boolean(String(env.GEMINI_API_KEY || '').trim()),
      });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    const apiKey = String(env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResponse(
        { error: 'Worker secret GEMINI_API_KEY is missing in Cloudflare dashboard.' },
        500
      );
    }

    try {
      const body = await request.json();
      const parts = Array.isArray(body?.parts) ? body.parts : [];
      if (parts.length === 0) {
        return jsonResponse({ error: 'Missing Gemini request parts.' }, 400);
      }

      const hasPdf = parts.some((p) => p?.inlineData?.mimeType === 'application/pdf');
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
          const payload = {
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
        } catch (err) {
          lastError = err?.message || lastError;
        }
      }

      return jsonResponse({ error: lastError }, 502);
    } catch (err) {
      return jsonResponse({ error: err?.message || 'Invalid request payload' }, 400);
    }
  },
};
