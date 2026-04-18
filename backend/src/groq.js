const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

function requireGroqKey(req) {
  const key = req.header('x-groq-api-key');
  if (!key || typeof key !== 'string' || key.trim().length < 10) {
    const err = new Error('Missing Groq API key. Set Settings → Groq API Key.');
    err.statusCode = 401;
    throw err;
  }
  return key.trim();
}

function groqHeaders(apiKey, extra = {}) {
  return {
    Authorization: `Bearer ${apiKey}`,
    ...extra,
  };
}

async function groqJson(apiKey, path, body) {
  const res = await fetch(`${GROQ_BASE_URL}${path}`, {
    method: 'POST',
    headers: groqHeaders(apiKey, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });

  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`Groq error (${res.status}): ${text}`);
    err.statusCode = 502;
    throw err;
  }
  return JSON.parse(text);
}

module.exports = {
  GROQ_BASE_URL,
  requireGroqKey,
  groqHeaders,
  groqJson,
};

