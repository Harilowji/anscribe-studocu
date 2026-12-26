/**
 * AI provider configuration, document text truncation, and API client.
 */

export const MAX_DOC_CHARS = 35000;
export const DEFAULT_AI_TIMEOUT_MS = 30000;

const STUDOCU_HOST_RE = /(?:^|\.)studocu\.(?:com|vn)$/i;

/**
 * Validates that a URL is an HTTP(S) page hosted on studocu.com or studocu.vn.
 */
export function isSupportedStudocuUrl(rawUrl) {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
        return false;
    }
    try {
        const parsed = new URL(rawUrl);
        return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && STUDOCU_HOST_RE.test(parsed.hostname);
    } catch {
        return false;
    }
}

export const GEMINI_MODELS = [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite'
];

export const GROQ_MODEL = 'llama-3.3-70b-versatile';

export const PROVIDER_CONFIG = {
    'gemini': {
        url: 'https://aistudio.google.com/app/apikey',
        hint: 'Nhận Gemini Key miễn phí ↗',
        placeholder: 'Dán Gemini API Key (AIzaSy...)',
        storageKey: 'gemini_api_key'
    },
    'groq': {
        url: 'https://console.groq.com/keys',
        hint: 'Nhận Groq Key miễn phí ↗',
        placeholder: 'Dán Groq API Key (gsk_...)',
        storageKey: 'groq_api_key'
    },
    'zero-key': {
        url: '',
        hint: '',
        placeholder: '',
        storageKey: ''
    }
};

/**
 * Truncates extracted document text to maxChars and reports whether truncation occurred.
 */
export function truncateDocumentText(rawText, maxChars = MAX_DOC_CHARS, reportedLength = null) {
    const normalized = typeof rawText === 'string' ? rawText : String(rawText || '');
    const originalLength = (typeof reportedLength === 'number' && Number.isFinite(reportedLength) && reportedLength > normalized.length)
        ? reportedLength
        : normalized.length;
    const truncated = originalLength > maxChars || normalized.length > maxChars;
    const text = normalized.length > maxChars ? normalized.substring(0, maxChars) : normalized;

    return {
        text,
        truncated,
        originalLength,
        maxChars
    };
}

/**
 * Self-contained page function passed to chrome.scripting.executeScript.
 * Must not reference any external module bindings.
 */
export function extractDocumentTextInPage() {
    const MAX_CAPTURE_CHARS = 40000;
    const viewerEl = document.getElementById('clean-viewer-container');

    const collectUnique = (selector) => {
        const raw = Array.from(document.querySelectorAll(selector)).filter(
            (el) => !viewerEl || !viewerEl.contains(el)
        );
        return raw.filter((el, idx, arr) =>
            arr.indexOf(el) === idx && !arr.some((other) => other !== el && other.contains(el))
        );
    };

    const pageSelectors = [
        'div[data-page-index]',
        'section[data-page-index]',
        '[data-test-selector="document-page"]',
        '.pf[id^="pf"]',
        '.pf',
        '.page'
    ];

    let pages = [];
    for (const sel of pageSelectors) {
        const found = collectUnique(sel);
        if (found.length > 0) {
            pages = found;
            break;
        }
    }

    let captured = '';
    let originalLength = 0;
    const appendChunk = (chunk) => {
        const clean = chunk ? chunk.replace(/\s+/g, ' ').trim() : '';
        if (!clean) return;
        const sep = originalLength > 0 ? '\n' : '';
        originalLength += sep.length + clean.length;
        if (captured.length < MAX_CAPTURE_CHARS) {
            const remaining = MAX_CAPTURE_CHARS - captured.length;
            captured += (sep + clean).slice(0, remaining);
        }
    };

    if (pages.length > 0) {
        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];
            const pc = page.querySelector('.pc');
            let pageText = '';
            if (pc) {
                const tNodes = pc.querySelectorAll('.t');
                if (tNodes.length > 0) {
                    const parts = [];
                    for (let j = 0; j < tNodes.length; j++) {
                        const s = (tNodes[j].innerText || tNodes[j].textContent || '').trim();
                        if (s) parts.push(s);
                    }
                    pageText = parts.join(' ');
                } else {
                    pageText = pc.innerText || pc.textContent || '';
                }
            } else {
                pageText = page.innerText || page.textContent || '';
            }
            appendChunk(pageText);
        }
    }

    if (captured.trim()) {
        return {
            text: captured.trim(),
            originalLength
        };
    }

    const fallbackRoot =
        document.querySelector('#document-wrapper, [data-test-selector*="document"], main, article') ||
        document.body;
    const fallbackText = fallbackRoot && (fallbackRoot.innerText || fallbackRoot.textContent)
        ? (fallbackRoot.innerText || fallbackRoot.textContent).trim()
        : '';

    return {
        text: fallbackText.substring(0, MAX_CAPTURE_CHARS),
        originalLength: fallbackText.length
    };
}

async function fetchWithTimeout(fetchImpl, url, options, timeoutMs) {
    const hasTimeout = typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0;
    if (!hasTimeout || typeof AbortController === 'undefined') {
        return fetchImpl(url, options);
    }

    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetchImpl(url, { ...options, signal: controller.signal });
    } catch (err) {
        if (controller.signal.aborted || (err && err.name === 'AbortError')) {
            const timeoutErr = new Error('Hết thời gian chờ phản hồi từ AI. Vui lòng thử lại.');
            timeoutErr.isTimeout = true;
            throw timeoutErr;
        }
        throw err;
    } finally {
        clearTimeout(timerId);
    }
}

/**
 * Calls the configured AI provider API.
 * Gemini passes the API key in the x-goog-api-key header rather than the URL query string.
 */
export async function callAiApi({
    provider,
    apiKey,
    prompt,
    systemInstruction = '',
    fetchImpl = fetch,
    timeoutMs = DEFAULT_AI_TIMEOUT_MS
}) {
    if (provider === 'zero-key') {
        throw new Error("Chế độ Zero-Key không gọi API. Vui lòng bấm 'Chép văn bản' để dán vào web AI.");
    }

    const key = typeof apiKey === 'string' ? apiKey.trim() : '';
    if (!key) {
        throw new Error(`Vui lòng nhập ${provider === 'gemini' ? 'Gemini' : 'Groq'} API Key.`);
    }

    if (provider === 'gemini') {
        const combinedPrompt = (systemInstruction ? `${systemInstruction}\n\n` : '') + prompt;
        const payload = JSON.stringify({
            contents: [{ parts: [{ text: combinedPrompt }] }]
        });
        let lastError = null;

        for (const model of GEMINI_MODELS) {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
            try {
                const resp = await fetchWithTimeout(fetchImpl, url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': key
                    },
                    body: payload
                }, timeoutMs);

                if (resp.ok) {
                    const data = await resp.json();
                    return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Không nhận được phản hồi từ AI.';
                }

                const errJson = await resp.json().catch(() => ({}));
                lastError = new Error(`Lỗi Gemini (${resp.status}): ${errJson.error?.message || resp.statusText}`);
                if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
                    lastError.fatal = true;
                    throw lastError;
                }
            } catch (err) {
                if (err && (err.fatal || err.isTimeout)) {
                    throw err;
                }
                lastError = err instanceof Error ? err : new Error(String(err));
            }
        }

        throw lastError || new Error('Không thể kết nối tới Gemini API.');
    }

    if (provider === 'groq') {
        const url = 'https://api.groq.com/openai/v1/chat/completions';
        const resp = await fetchWithTimeout(fetchImpl, url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
                model: GROQ_MODEL,
                messages: [
                    ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
                    { role: 'user', content: prompt }
                ],
                temperature: 0.3
            })
        }, timeoutMs);

        if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({}));
            throw new Error(`Lỗi Groq (${resp.status}): ${errJson.error?.message || resp.statusText}`);
        }

        const data = await resp.json();
        return data.choices?.[0]?.message?.content || 'Không nhận được phản hồi từ Groq.';
    }

    throw new Error(`Nhà cung cấp AI không được hỗ trợ: ${provider}`);
}
