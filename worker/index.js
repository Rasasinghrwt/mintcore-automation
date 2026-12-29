const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-app-token',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

async function handleGemini(messages, system, env) {
  const model = (env.AI_MODEL || 'gemini-2.5-flash').trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const contents = messages
    .filter((m) => m && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const body = { contents };
  if (typeof system === 'string' && system.trim()) {
    body.systemInstruction = { parts: [{ text: system.trim() }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': env.AI_API_KEY,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: data?.error?.message || `Gemini API error (${res.status})`,
    };
  }

  const parts = data?.candidates?.[0]?.content?.parts;
  const reply = Array.isArray(parts)
    ? parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
    : '';

  if (!reply) {
    return {
      ok: false,
      status: 502,
      error: 'Gemini API returned an empty response.',
    };
  }

  return { ok: true, status: 200, reply };
}

async function handleOpenAICompatible(messages, system, env) {
  const endpoint = (env.AI_ENDPOINT || '').trim();
  const model = (env.AI_MODEL || '').trim();

  if (!endpoint || !model) {
    return {
      ok: false,
      status: 503,
      error: 'AI_ENDPOINT and AI_MODEL must be configured for openai-compatible provider.',
    };
  }

  const upstreamMessages =
    typeof system === 'string' && system.trim()
      ? [{ role: 'system', content: system.trim() }, ...messages]
      : messages;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.AI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: upstreamMessages,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: data?.error?.message || `Upstream AI error (${res.status})`,
    };
  }

  const reply = data?.choices?.[0]?.message?.content;
  if (typeof reply !== 'string' || !reply.trim()) {
    return {
      ok: false,
      status: 502,
      error: 'Upstream AI returned an empty response.',
    };
  }

  return { ok: true, status: 200, reply: reply.trim() };
}

async function handleGeminiTTS(text, voice, env) {
  const model = (env.AI_TTS_MODEL || 'gemini-2.5-flash-preview-tts').trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': env.AI_API_KEY,
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: voice || 'Kore',
            },
          },
        },
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: data?.error?.message || `Gemini TTS error (${res.status})`,
    };
  }

  const parts = data?.candidates?.[0]?.content?.parts;
  const audioPart = Array.isArray(parts)
    ? parts.find((p) => p?.inlineData?.data)
    : null;

  if (!audioPart?.inlineData?.data) {
    return {
      ok: false,
      status: 502,
      error: 'Gemini TTS returned no audio data.',
    };
  }

  return {
    ok: true,
    status: 200,
    audioBase64: audioPart.inlineData.data,
    mimeType: audioPart.inlineData.mimeType || 'audio/L16;rate=24000',
  };
}

const PLAN_SYSTEM_PROMPT = [
  'You are an Android autonomous task planner.',
  'Understand messy Hindi, Hinglish, or English commands, fix spelling/intent, and output ONLY valid JSON (no markdown, no explanation).',
  'Schema: { "understood": "short 1-line summary", "steps": [ { "action": "launch_app" | "wait" | "click_text" | "type_text" | "open_url" | "global_action" | "speak", "value": "string", "ms": number } ] }',
  'Rules:',
  '- launch_app: value is the app name (e.g., "VPN", "WhatsApp", "YouTube"). Follow with a wait step (e.g. ms: 3500) before interacting with that app.',
  '- wait: ms is milliseconds (e.g. 1500, 3500, 4000).',
  '- click_text: value is visible button/label text to tap (e.g., "USA", "Connect").',
  '- type_text: value is text to type into the active input field.',
  '- open_url: value is a full https:// URL (e.g., "https://www.youtube.com/results?search_query=online+earning").',
  '- global_action: value is "home", "back", or "recents".',
  '- speak: value is a short spoken confirmation or answer.',
].join('\n');

async function handleGeminiPlan(command, env) {
  const model = (env.AI_MODEL || 'gemini-3.5-flash-lite').trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': env.AI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: PLAN_SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: command }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: data?.error?.message || `Gemini Plan API error (${res.status})`,
    };
  }

  const parts = data?.candidates?.[0]?.content?.parts;
  const rawText = Array.isArray(parts)
    ? parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
    : '';

  if (!rawText) {
    return { ok: false, status: 502, error: 'Gemini Plan API returned empty response.' };
  }

  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    const steps = Array.isArray(parsed?.steps) ? parsed.steps : [];
    return {
      ok: true,
      status: 200,
      understood: typeof parsed?.understood === 'string' ? parsed.understood : command,
      steps,
    };
  } catch {
    return { ok: false, status: 502, error: 'Planner returned invalid JSON.' };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        configured: Boolean(env.AI_API_KEY),
        provider: env.AI_PROVIDER || 'unconfigured',
      });
    }

    if (url.pathname === '/api/plan' && request.method === 'POST') {
      if (env.APP_ACCESS_TOKEN) {
        const provided = request.headers.get('x-app-token') || '';
        if (provided !== env.APP_ACCESS_TOKEN) {
          return jsonResponse(
            { ok: false, error: 'Unauthorized: invalid x-app-token' },
            401
          );
        }
      }

      if (!env.AI_API_KEY) {
        return jsonResponse(
          { ok: false, error: 'AI_API_KEY not configured on server' },
          503
        );
      }

      let payload;
      try {
        payload = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'Invalid JSON request body' }, 400);
      }

      const command = typeof payload?.command === 'string' ? payload.command.trim() : '';
      if (!command) {
        return jsonResponse({ ok: false, error: 'Request body must include non-empty command.' }, 400);
      }

      try {
        const result = await handleGeminiPlan(command, env);
        if (!result.ok) {
          return jsonResponse({ ok: false, error: result.error }, result.status || 502);
        }
        return jsonResponse({
          ok: true,
          understood: result.understood,
          steps: result.steps,
        });
      } catch (err) {
        return jsonResponse(
          {
            ok: false,
            error: err instanceof Error ? err.message : 'Unexpected Worker Plan error',
          },
          500
        );
      }
    }

    if (url.pathname === '/api/tts' && request.method === 'POST') {
      if (env.APP_ACCESS_TOKEN) {
        const provided = request.headers.get('x-app-token') || '';
        if (provided !== env.APP_ACCESS_TOKEN) {
          return jsonResponse(
            { ok: false, error: 'Unauthorized: invalid x-app-token' },
            401
          );
        }
      }

      if (!env.AI_API_KEY) {
        return jsonResponse(
          { ok: false, error: 'AI_API_KEY not configured on server' },
          503
        );
      }

      let payload;
      try {
        payload = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'Invalid JSON request body' }, 400);
      }

      const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
      const voice = typeof payload?.voice === 'string' ? payload.voice.trim() : 'Kore';

      if (!text) {
        return jsonResponse({ ok: false, error: 'Request body must include non-empty text.' }, 400);
      }

      try {
        const result = await handleGeminiTTS(text, voice, env);
        if (!result.ok) {
          return jsonResponse({ ok: false, error: result.error }, result.status || 502);
        }
        return jsonResponse(
          {
            ok: true,
            audioBase64: result.audioBase64,
            mimeType: result.mimeType,
          },
          200
        );
      } catch (err) {
        return jsonResponse(
          {
            ok: false,
            error: err instanceof Error ? err.message : 'Unexpected Worker TTS error',
          },
          500
        );
      }
    }

    if (url.pathname === '/api/ai' && request.method === 'POST') {
      if (env.APP_ACCESS_TOKEN) {
        const provided = request.headers.get('x-app-token') || '';
        if (provided !== env.APP_ACCESS_TOKEN) {
          return jsonResponse(
            { ok: false, error: 'Unauthorized: invalid x-app-token' },
            401
          );
        }
      }

      if (!env.AI_API_KEY) {
        return jsonResponse(
          { ok: false, error: 'AI_API_KEY not configured on server' },
          503
        );
      }

      let payload;
      try {
        payload = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'Invalid JSON request body' }, 400);
      }

      const { messages, system } = payload || {};
      if (!Array.isArray(messages) || messages.length === 0) {
        return jsonResponse(
          { ok: false, error: 'Request body must include non-empty messages array.' },
          400
        );
      }

      const providerMode = (env.AI_PROVIDER || '').trim().toLowerCase();

      try {
        let result;
        if (providerMode === 'gemini') {
          result = await handleGemini(messages, system, env);
        } else if (providerMode === 'openai-compatible') {
          result = await handleOpenAICompatible(messages, system, env);
        } else {
          return jsonResponse(
            {
              ok: false,
              error: `AI_PROVIDER "${env.AI_PROVIDER || 'unconfigured'}" is not supported. Use "gemini" or "openai-compatible".`,
            },
            503
          );
        }

        if (!result.ok) {
          return jsonResponse({ ok: false, error: result.error }, result.status || 502);
        }

        return jsonResponse({ ok: true, reply: result.reply }, 200);
      } catch (err) {
        return jsonResponse(
          {
            ok: false,
            error: err instanceof Error ? err.message : 'Unexpected Worker AI error',
          },
          500
        );
      }
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ ok: false, error: 'Not found' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
