import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    MAX_DOC_CHARS,
    GEMINI_MODELS,
    isSupportedStudocuUrl,
    truncateDocumentText,
    callAiApi
} from '../js/ai.js';
import {
    escapeHtml,
    renderCleanMarkdown,
    renderCleanMarkdownToFragment
} from '../js/markdown.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

test('escapeHtml neutralizes HTML injection vectors', () => {
    const out = escapeHtml('<script>alert("xss")</script> & \'test\'');
    assert.equal(out, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;');
});

test('renderCleanMarkdown escapes tags before applying formatting and preserves inline code', () => {
    const rendered = renderCleanMarkdown('## Title\n**bold** `a * b * c` <img src=x onerror=alert(1)>');
    assert.ok(rendered.includes('<h3 '));
    assert.ok(rendered.includes('<strong '));
    assert.ok(rendered.includes('a * b * c</code>'));
    assert.ok(rendered.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(!rendered.includes('<img'));
});

test('renderCleanMarkdownToFragment builds safe DOM nodes without innerHTML', () => {
    const makeNode = (tag) => ({
        tag,
        style: {},
        textContent: '',
        childNodes: [],
        appendChild(child) {
            this.childNodes.push(child);
            return child;
        }
    });
    const fakeDoc = {
        createDocumentFragment: () => makeNode('#fragment'),
        createElement: (tag) => makeNode(tag),
        createTextNode: (text) => ({ tag: '#text', textContent: text })
    };

    const frag = renderCleanMarkdownToFragment('# Heading\n- Item **bold** <script>x</script>', fakeDoc);
    assert.equal(frag.childNodes.length, 2);
    assert.equal(frag.childNodes[0].tag, 'h2');
    assert.equal(frag.childNodes[1].tag, 'div');
    const serializedText = frag.childNodes[1].childNodes.map((n) => n.textContent).join('');
    assert.ok(serializedText.includes('<script>x</script>'));
});

test('isSupportedStudocuUrl enforces exact studocu.com / studocu.vn hostnames', () => {
    assert.equal(isSupportedStudocuUrl('https://www.studocu.com/vn/document/test'), true);
    assert.equal(isSupportedStudocuUrl('https://studocu.vn/document/123'), true);
    assert.equal(isSupportedStudocuUrl('https://evil.example.com/?next=studocu.com'), false);
    assert.equal(isSupportedStudocuUrl('https://notstudocu.com/document/123'), false);
    assert.equal(isSupportedStudocuUrl('javascript:studocu.com'), false);
    assert.equal(isSupportedStudocuUrl(''), false);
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

test('callAiApi fails fast on 401 and aborts cleanly on timeout', async () => {
    let authAttempts = 0;
    await assert.rejects(
        () => callAiApi({
            provider: 'gemini',
            apiKey: 'bad-key',
            prompt: 'Hello',
            fetchImpl: async () => {
                authAttempts += 1;
                return {
                    ok: false,
                    status: 401,
                    statusText: 'Unauthorized',
                    json: async () => ({ error: { message: 'Invalid key' } })
                };
            }
        }),
        /Lỗi Gemini \(401\)/
    );
    assert.equal(authAttempts, 1, 'Must not retry other Gemini models on 401');

    await assert.rejects(
        () => callAiApi({
            provider: 'groq',
            apiKey: 'gsk_test',
            prompt: 'Hello',
            timeoutMs: 25,
            fetchImpl: (_url, opts) => new Promise((_resolve, reject) => {
                opts.signal.addEventListener('abort', () => {
                    const err = new Error('Aborted');
                    err.name = 'AbortError';
                    reject(err);
                });
            })
        }),
        /Hết thời gian chờ/
    );
});

test('manifest.json declares valid MV3 fields, HTTPS AI hosts, and existing files', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'manifest.json'), 'utf8'));
    assert.equal(manifest.manifest_version, 3);
    assert.ok(manifest.host_permissions.includes('https://generativelanguage.googleapis.com/*'));
    assert.ok(manifest.host_permissions.includes('https://api.groq.com/*'));

    const declaredFiles = [
        manifest.action?.default_popup,
        ...Object.values(manifest.icons || {}),
        ...Object.values(manifest.action?.default_icon || {}),
        ...(manifest.content_scripts || []).flatMap((cs) => [...(cs.css || []), ...(cs.js || [])]),
        ...(manifest.web_accessible_resources || [])
            .flatMap((war) => war.resources || [])
            .filter((r) => !r.includes('*'))
    ].filter(Boolean);

    for (const relPath of declaredFiles) {
        assert.equal(fs.existsSync(path.join(REPO_ROOT, relPath)), true, `Missing manifest asset: ${relPath}`);
    }
});


test('renderCleanMarkdown and renderCleanMarkdownToFragment support numbered lists safely', async () => {
  const { readFileSync } = await import('node:fs');
  const html = renderCleanMarkdown('1. **Core Topic**\n2. `Formula` <script>x</script>');
  assert.ok(html.includes('>1.<'));
  assert.ok(html.includes('>2.<'));
  assert.ok(!html.includes('<script>'));

  const popupHtml = readFileSync(new URL('../popup.html', import.meta.url), 'utf8');
  assert.ok(popupHtml.includes('id="toggleApiKeyBtn"'));
  assert.ok(popupHtml.includes('id="downloadAiResultBtn"'));

  const popupJs = readFileSync(new URL('../popup.js', import.meta.url), 'utf8');
  assert.equal(/\binnerHTML\b/.test(popupJs), false);
});
