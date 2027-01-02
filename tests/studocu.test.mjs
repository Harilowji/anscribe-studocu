import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    MAX_DOC_CHARS,
    GEMINI_MODELS,
    isSupportedStudocuUrl,
    normalizePageRange,
    buildStudyPrompt,
    truncateDocumentText,
    extractDocumentTextInPage,
    callAiApi
} from '../js/ai.js';
import {
    escapeHtml,
    renderCleanMarkdown,
    renderCleanMarkdownToFragment
} from '../js/markdown.js';
import {
    parseTransformScale,
    inPageFullFidelityEngine
} from '../js/pdf-engine.js';
import { slugifyFilename } from '../popup.js';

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

test('manifest.json declares valid MV3 fields, v2.4.0 metadata, HTTPS AI hosts, and existing files', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'manifest.json'), 'utf8'));
    assert.equal(manifest.manifest_version, 3);
    assert.equal(manifest.version, '2.4.0');
    assert.equal(manifest.action?.default_title, 'AnScribe Studocu v2.4');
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

test('slugifyFilename converts Vietnamese diacritics and đ/Đ into clean ASCII slugs', () => {
    assert.equal(slugifyFilename('Tóm tắt cốt lõi'), 'tom-tat-cot-loi');
    assert.equal(slugifyFilename('Đề thi Đường lối Đảng'), 'de-thi-duong-loi-dang');
    assert.equal(slugifyFilename('Bộ 10 câu hỏi trắc nghiệm ôn thi'), 'bo-10-cau-hoi-trac-nghiem-on-thi');
    assert.equal(slugifyFilename('   !!!   '), 'anscribe-ai-note');
    assert.equal(slugifyFilename(null), 'anscribe-ai-note');
});

test('normalizePageRange handles blank, partial, inverted, and clamped bounds', () => {
    // Blank = all pages
    const all = normalizePageRange(10, '', '');
    assert.equal(all.valid, true);
    assert.equal(all.start, 1);
    assert.equal(all.end, 10);
    assert.equal(all.startIndex, 0);
    assert.equal(all.endIndex, 10);
    assert.equal(all.count, 10);
    assert.equal(all.isFiltered, false);

    // Partial bounds
    const fromMid = normalizePageRange(10, 4, null);
    assert.equal(fromMid.valid, true);
    assert.equal(fromMid.start, 4);
    assert.equal(fromMid.end, 10);
    assert.equal(fromMid.isFiltered, true);

    const upToMid = normalizePageRange(10, undefined, 3);
    assert.equal(upToMid.valid, true);
    assert.equal(upToMid.start, 1);
    assert.equal(upToMid.end, 3);
    assert.equal(upToMid.isFiltered, true);

    // Inverted
    const inverted = normalizePageRange(10, 7, 3);
    assert.equal(inverted.valid, false);
    assert.ok(inverted.error);

    const invertedOutOfRange = normalizePageRange(10, 15, 12);
    assert.equal(invertedOutOfRange.valid, false);

    // Clamped
    const clampedBoth = normalizePageRange(10, -2, 99);
    assert.equal(clampedBoth.valid, true);
    assert.equal(clampedBoth.start, 1);
    assert.equal(clampedBoth.end, 10);

    const clampedHigh = normalizePageRange(10, 15, 20);
    assert.equal(clampedHigh.valid, true);
    assert.equal(clampedHigh.start, 10);
    assert.equal(clampedHigh.end, 10);
    assert.equal(clampedHigh.count, 1);

    // Zero total
    const empty = normalizePageRange(0, 1, 2);
    assert.equal(empty.valid, false);
});

test('parseTransformScale dynamically parses matrix/matrix3d and falls back cleanly to 4', () => {
    assert.equal(parseTransformScale('matrix(0.25, 0, 0, 0.25, 0, 0)'), 4);
    assert.equal(parseTransformScale('matrix(0.5, 0, 0, 0.5, 0, 0)'), 2);
    assert.equal(parseTransformScale('matrix3d(0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)'), 2);
    assert.equal(parseTransformScale('matrix(0.1, 0, 0, 0.1, 0, 0)'), 8); // clamped to 8
    assert.equal(parseTransformScale('matrix(0.04, 0, 0, 0.04, 0, 0)'), 4); // below 0.05 fallback
    assert.equal(parseTransformScale('matrix(1, 0, 0, 1, 0, 0)'), 4); // not < 1 fallback
    assert.equal(parseTransformScale('none'), 4);
    assert.equal(parseTransformScale(''), 4);
    assert.equal(parseTransformScale('matrix(bad)'), 4);
    assert.equal(parseTransformScale(null), 4);
});

test('buildStudyPrompt wraps extracted text in a concise Vietnamese exam-prep prompt', () => {
    const prompt = buildStudyPrompt('Nội dung chương 2 về xác suất.', { startPage: 3, endPage: 7, totalPages: 20 });
    assert.ok(prompt.includes('Trang 3–7/20'));
    assert.ok(prompt.includes('TÓM TẮT TRỌNG TÂM'));
    assert.ok(prompt.includes('CÔNG THỨC & THUẬT NGỮ'));
    assert.ok(prompt.includes('10 CÂU TRẮC NGHIỆM'));
    assert.ok(prompt.includes('Nội dung chương 2 về xác suất.'));
});

test('extractDocumentTextInPage filters page range and counts scanned image-only pages', () => {
    const makePage = (text, hasImg) => ({
        contains: () => false,
        querySelector(sel) {
            if (sel === '.pc') {
                return {
                    querySelectorAll: () => [],
                    innerText: text,
                    textContent: text
                };
            }
            if (sel === 'img.bi, img') {
                return hasImg ? { tagName: 'IMG' } : null;
            }
            return null;
        },
        innerText: text,
        textContent: text
    });

    const pages = [
        makePage('Trang 1 có rất nhiều nội dung văn bản vector đầy đủ để trích xuất học tập.', true),
        makePage('Ảnh scan', true),
        makePage('Trang 3 cũng chứa nội dung lý thuyết chi tiết về giải tích và ma trận.', false)
    ];

    const prevDocument = globalThis.document;
    globalThis.document = {
        getElementById: () => null,
        querySelectorAll: (sel) => (sel === 'div[data-page-index]' ? pages : []),
        querySelector: () => null,
        body: { innerText: '' }
    };

    try {
        const res = extractDocumentTextInPage(2, 3);
        assert.equal(res.pageCount, 2);
        assert.equal(res.totalPages, 3);
        assert.equal(res.startPage, 2);
        assert.equal(res.endPage, 3);
        assert.equal(res.scannedPageCount, 1);
        assert.ok(!res.text.includes('Trang 1'));
        assert.ok(res.text.includes('Trang 3'));
    } finally {
        if (prevDocument === undefined) {
            delete globalThis.document;
        } else {
            globalThis.document = prevDocument;
        }
    }
});

test('injected page functions stay self-contained without module helper references', () => {
    const engineSrc = inPageFullFidelityEngine.toString();
    assert.equal(/\bparseTransformScale\b/.test(engineSrc), false);
    assert.equal(/\bnormalizePageRange\b/.test(engineSrc), false);

    const extractSrc = extractDocumentTextInPage.toString();
    assert.equal(/\bnormalizePageRange\b/.test(extractSrc), false);
    assert.equal(/\bMAX_DOC_CHARS\b/.test(extractSrc), false);
});

test('renderCleanMarkdown, popup.html controls, and popup.js zero-innerHTML invariant', async () => {
    const { readFileSync } = await import('node:fs');
    const html = renderCleanMarkdown('1. **Core Topic**\n2. `Formula` <script>x</script>');
    assert.ok(html.includes('>1.<'));
    assert.ok(html.includes('>2.<'));
    assert.ok(!html.includes('<script>'));

    const popupHtml = readFileSync(new URL('../popup.html', import.meta.url), 'utf8');
    assert.ok(popupHtml.includes('id="toggleApiKeyBtn"'));
    assert.ok(popupHtml.includes('id="downloadAiResultBtn"'));
    assert.ok(popupHtml.includes('id="startPageInput"'));
    assert.ok(popupHtml.includes('id="endPageInput"'));
    assert.ok(popupHtml.includes('id="pageRangeError"'));
    assert.ok(popupHtml.includes('id="includeStudyPromptCheckbox"'));

    const popupJs = readFileSync(new URL('../popup.js', import.meta.url), 'utf8');
    assert.equal(/\binnerHTML\b/.test(popupJs), false);
});
