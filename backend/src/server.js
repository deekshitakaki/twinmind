const express = require('express');
const cors = require('cors');
const multer = require('multer');

const { GROQ_BASE_URL, requireGroqKey, groqHeaders, groqJson } = require('./groq');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // keep under common gateway limits
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/transcribe', upload.single('audio'), async (req, res, next) => {
  try {
    const apiKey = requireGroqKey(req);
    if (!req.file) {
      return res.status(400).json({ error: 'Missing audio file.' });
    }

    const blob = new Blob([req.file.buffer], { type: req.file.mimetype || 'audio/webm' });
    const form = new FormData();
    form.append('model', 'whisper-large-v3');
    form.append('file', blob, req.file.originalname || 'audio.webm');
    form.append('response_format', 'json');
    form.append('temperature', '0');

    const upstream = await fetch(`${GROQ_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: groqHeaders(apiKey),
      body: form,
    });

    const text = await upstream.text();
    if (!upstream.ok) {
      return res.status(502).json({ error: `Transcription failed: ${text}` });
    }

    const json = JSON.parse(text);
    res.json({ text: json.text || '' });
  } catch (err) {
    next(err);
  }
});

app.post('/api/suggest', async (req, res, next) => {
  try {
    const apiKey = requireGroqKey(req);
    let { transcriptExcerpt, suggestionPrompt } = req.body || {};

    if (typeof transcriptExcerpt !== 'string' || transcriptExcerpt.trim().length < 1) {
      return res.status(400).json({ error: 'transcriptExcerpt must be a non-empty string.' });
    }
    if (typeof suggestionPrompt !== 'string' || suggestionPrompt.trim().length < 1) {
      return res.status(400).json({ error: 'suggestionPrompt must be a non-empty string.' });
    }

    transcriptExcerpt = transcriptExcerpt.trim().slice(-5000);
    const system = `${suggestionPrompt.trim()}

FORMAT RULES (non-negotiable):
- Return ONLY a valid JSON array
- Exactly 3 objects
- Each object fields: type, preview, detailPrompt, contextTag
- type must be one of: "Question", "Fact Check", "Talking Point", "Insight", "Clarify"
- All 3 types must be different
- preview under 15 words
- detailPrompt under 30 words (keep it short)
- contextTag under 20 characters
- No markdown, no explanations, no surrounding text
- If you cannot comply, return []`;

    const body = {
      model: 'openai/gpt-oss-120b',
      temperature: 0.2,
      max_tokens: 900,
      messages: [
        { role: 'system', content: system },
        {
          role: 'user',
          content:
            `Transcript:\n${transcriptExcerpt}\n\n` +
            `Now produce the JSON array. Do not add any other text.`,
        },
      ],
    };

    // eslint-disable-next-line no-console
    console.log('[/api/suggest] request', {
      model: body.model,
      max_tokens: body.max_tokens,
      temperature: body.temperature,
      prompt: system,
    });

    async function runOnce(extraUserHint) {
      const runBody = extraUserHint
        ? {
            ...body,
            messages: [
              body.messages[0],
              {
                role: 'user',
                content:
                  body.messages[1].content +
                  `\n\nIMPORTANT: Your previous output was cut off. ` +
                  `Return the JSON array again, shorter, valid, and complete.`,
              },
            ],
          }
        : body;

      const completion = await groqJson(apiKey, '/chat/completions', runBody);
      const choice0 = completion?.choices?.[0];
      const finishReason = choice0?.finish_reason ?? null;
      const message0 = choice0?.message ?? null;
      const content0 = message0?.content;
      const raw =
        typeof content0 === 'string'
          ? content0
          : message0
            ? JSON.stringify({ message: message0, finish_reason: finishReason })
            : '';
      const trimmed = typeof raw === 'string' ? raw.trim() : '';

      let parsed = null;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        try {
          const arrMatch = trimmed.match(/\[[\s\S]*\]/);
          if (arrMatch?.[0]) parsed = JSON.parse(arrMatch[0]);
        } catch {
          parsed = null;
        }
      }

      const suggestions = Array.isArray(parsed) ? parsed : [];
      return {
        completion,
        finishReason,
        hasContent: typeof content0 === 'string' && content0.trim().length > 0,
        raw: trimmed,
        suggestions,
      };
    }

    // First attempt
    let out = await runOnce(false);

    // If truncated and we couldn't parse suggestions, retry once with a stronger hint.
    if (out.finishReason === 'length' && out.suggestions.length === 0) {
      out = await runOnce(true);
    }

    res.json({
      raw: out.raw,
      suggestions: out.suggestions,
      debug: {
        finishReason: out.finishReason,
        hasContent: out.hasContent,
        usage: out.completion?.usage ?? null,
      },
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[/api/suggest] error', err?.message || err);
    next(err);
  }
});

app.post('/api/chat-stream', async (req, res, next) => {
  try {
    const apiKey = requireGroqKey(req);
    const { messages, chatPrompt } = req.body || {};

    if (!Array.isArray(messages)) {
      return res.status(400).json({ error: 'messages must be an array.' });
    }
    if (typeof chatPrompt !== 'string' || chatPrompt.trim().length < 1) {
      return res.status(400).json({ error: 'chatPrompt must be a non-empty string.' });
    }

    const upstream = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: groqHeaders(apiKey, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        temperature: 0.3,
        stream: true,
        messages: [{ role: 'system', content: chatPrompt }, ...messages],
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => '');
      return res.status(502).json({ error: `Chat upstream failed: ${errText}` });
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const decoder = new TextDecoder();
    let buffer = '';

    const send = (event, data) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    send('meta', { ok: true });

    for await (const chunk of upstream.body) {
      buffer += decoder.decode(chunk, { stream: true });

      // SSE framing from upstream: lines that begin with "data: "
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx).trimEnd();
        buffer = buffer.slice(idx + 1);

        if (!line.startsWith('data:')) continue;
        const payload = line.slice('data:'.length).trim();
        if (!payload) continue;
        if (payload === '[DONE]') {
          send('done', {});
          res.end();
          return;
        }

        try {
          const parsed = JSON.parse(payload);
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta.length) {
            send('delta', { text: delta });
          }
        } catch {
          // ignore malformed upstream chunk
        }
      }
    }

    send('done', {});
    res.end();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[/api/chat-stream] error', err?.message || err);
    next(err);
  }
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err?.statusCode || 500;
  // eslint-disable-next-line no-console
  console.error('[backend] request failed', { status, message: err?.message });
  res.status(status).json({ error: err?.message || 'Server error' });
});

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Backend listening on http://localhost:${port}`);
});

