import test from 'node:test';
import assert from 'node:assert/strict';

import {
    MAX_DOC_CHARS,
    GEMINI_MODELS,
    truncateDocumentText,
    callAiApi
} from '../js/ai.js';
import { escapeHtml, renderCleanMarkdown } from '../js/markdown.js';

test('escapeHtml neutralizes HTML injection vectors', () => {
    const out = escapeHtml('<script>alert("xss")</script> & \'test\'');
    assert.equal(out, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
});

test('renderCleanMarkdown escapes tags before applying formatting', () => {
    const rendered = renderCleanMarkdown('## Title\n**bold** <img src=x onerror=alert(1)>');
    assert.ok(rendered.includes('<h3 '));
    assert.ok(rendered.includes('<strong '));
    assert.ok(rendered.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(!rendered.includes('<img'));
});

test('truncateDocumentText flags long documents accurately', () => {
    const shortRes = truncateDocumentText('hello world', 20);
    assert.equal(shortRes.truncated, false);
    assert.equal(shortRes.text, 'hello world');

    const longRes = truncateDocumentText('a'.repeat(50), 20, 120);
    assert.equal(longRes.truncated, true);
    assert.equal(longRes.text.length, 20);
    assert.equal(longRes.originalLength, 120);
    assert.equal(MAX_DOC_CHARS, 35000);
});

test('callAiApi sends Gemini key via x-goog-api-key header and falls back on 404', async () => {
    const calls = [];
    const mockFetch = async (url, opts) => {
        calls.push({ url, opts });
        if (url.includes(GEMINI_MODELS[0])) {
            return {
                ok: false,
                status: 404,
                statusText: 'Not Found',
                json: async () => ({ error: { message: 'Model not found' } })
            };
        }
        return {
            ok: true,
            status: 200,
            json: async () => ({
                candidates: [{ content: { parts: [{ text: 'Summary OK' }] } }]
            })
        };
    };

    const reply = await callAiApi({
        provider: 'gemini',
        apiKey: 'AIzaTestSecret123',
        prompt: 'Summarize',
        fetchImpl: mockFetch
    });

    assert.equal(reply, 'Summary OK');
    assert.equal(calls.length, 2);
    for (const c of calls) {
        assert.ok(!c.url.includes('?key='), 'API key must not appear in URL query string');
        assert.equal(c.opts.headers['x-goog-api-key'], 'AIzaTestSecret123');
    }
});
