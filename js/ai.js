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
 * Normalizes optional 1-based page range inputs against total page count.
 * Blank bounds default to 1..total; out-of-range bounds clamp to [1, total];
 * inverted ranges (start > end) return valid: false.
 */
export function normalizePageRange(total, startPage = null, endPage = null) {
    const safeTotal = Number.isFinite(Number(total)) ? Math.max(0, Math.floor(Number(total))) : 0;

    const parseBound = (val) => {
        if (val === null || val === undefined) return null;
        if (typeof val === 'string' && val.trim() === '') return null;
        const num = Number(val);
        if (!Number.isFinite(num)) return NaN;
        return Math.floor(num);
    };

    const rawStart = parseBound(startPage);
    const rawEnd = parseBound(endPage);

    if (Number.isNaN(rawStart) || Number.isNaN(rawEnd)) {
        return {
            valid: false,
            start: 0,
            end: 0,
            startIndex: 0,
            endIndex: 0,
            count: 0,
            total: safeTotal,
            isFiltered: false,
            error: 'Số trang không hợp lệ.'
        };
    }

    if (rawStart !== null && rawEnd !== null && rawStart > rawEnd) {
        return {
            valid: false,
            start: 0,
            end: 0,
            startIndex: 0,
            endIndex: 0,
            count: 0,
            total: safeTotal,
            isFiltered: false,
            error: 'Trang bắt đầu không thể lớn hơn trang kết thúc.'
        };
    }

    if (safeTotal === 0) {
        return {
            valid: false,
            start: 0,
            end: 0,
            startIndex: 0,
            endIndex: 0,
            count: 0,
            total: 0,
            isFiltered: false,
            error: 'Không tìm thấy trang tài liệu nào.'
        };
    }

    const start = rawStart === null ? 1 : Math.min(safeTotal, Math.max(1, rawStart));
    const end = rawEnd === null ? safeTotal : Math.min(safeTotal, Math.max(1, rawEnd));

    return {
        valid: true,
        start,
        end,
        startIndex: start - 1,
        endIndex: end,
        count: end - start + 1,
        total: safeTotal,
        isFiltered: start > 1 || end < safeTotal,
        error: null
    };
}

/**
 * Wraps extracted document text in a concise Vietnamese exam-prep prompt
 * ready to paste into Gemini / ChatGPT web (Zero-Key workflow).
 */
export function buildStudyPrompt(docText, rangeMeta = null) {
    const rangeLabel = rangeMeta && rangeMeta.startPage && rangeMeta.endPage
        ? (rangeMeta.totalPages
            ? ` (Trang ${rangeMeta.startPage}–${rangeMeta.endPage}/${rangeMeta.totalPages})`
            : ` (Trang ${rangeMeta.startPage}–${rangeMeta.endPage})`)
        : '';

    return [
        `Bạn là trợ lý học tập đại học. Dựa vào tài liệu Studocu${rangeLabel} dưới đây, hãy giúp tôi ôn thi bằng Tiếng Việt gồm 3 phần:`,
        '1. TÓM TẮT TRỌNG TÂM: Các ý cốt lõi cần nắm vững nhất (ngắn gọn, dễ học).',
        '2. CÔNG THỨC & THUẬT NGỮ: Liệt kê các khái niệm, định nghĩa, công thức quan trọng kèm giải thích súc tích.',
        '3. 10 CÂU TRẮC NGHIỆM ÔN THI: Mỗi câu gồm 4 lựa chọn A, B, C, D, chỉ rõ đáp án đúng và giải thích ngắn gọn.',
        '',
        'Nội dung tài liệu:',
        '"""',
        String(docText || '').trim(),
        '"""'
    ].join('\n');
}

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
export function extractDocumentTextInPage(startPage = null, endPage = null) {
    const MAX_CAPTURE_CHARS = 40000;
    const SCANNED_TEXT_THRESHOLD = 30;
    const viewerEl = document.getElementById('clean-viewer-container');

    const parseBound = (val) => {
        if (val === null || val === undefined) return null;
        if (typeof val === 'string' && val.trim() === '') return null;
        const num = Number(val);
        if (!Number.isFinite(num)) return NaN;
        return Math.floor(num);
    };

    const rawStart = parseBound(startPage);
    const rawEnd = parseBound(endPage);
    if (Number.isNaN(rawStart) || Number.isNaN(rawEnd)) {
        return {
            text: '',
            originalLength: 0,
            scannedPageCount: 0,
            pageCount: 0,
            totalPages: 0,
            startPage: null,
            endPage: null,
            error: 'Số trang không hợp lệ.'
        };
    }
    if (rawStart !== null && rawEnd !== null && rawStart > rawEnd) {
        return {
            text: '',
            originalLength: 0,
            scannedPageCount: 0,
            pageCount: 0,
            totalPages: 0,
            startPage: null,
            endPage: null,
            error: 'Trang bắt đầu không thể lớn hơn trang kết thúc.'
        };
    }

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
    let scannedPageCount = 0;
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

    const totalPages = pages.length;
    let rangeStart = null;
    let rangeEnd = null;
    let selectedPages = [];

    if (totalPages > 0) {
        rangeStart = rawStart === null ? 1 : Math.min(totalPages, Math.max(1, rawStart));
        rangeEnd = rawEnd === null ? totalPages : Math.min(totalPages, Math.max(1, rawEnd));
        selectedPages = pages.slice(rangeStart - 1, rangeEnd);

        for (let i = 0; i < selectedPages.length; i++) {
            const page = selectedPages[i];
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

            const cleanPageText = pageText.replace(/\s+/g, ' ').trim();
            const hasImage = Boolean(page.querySelector('img.bi, img'));
            if (hasImage && cleanPageText.length < SCANNED_TEXT_THRESHOLD) {
                scannedPageCount++;
            }
            appendChunk(cleanPageText);
        }
    }

    const isFiltered = totalPages > 0 && (rangeStart > 1 || rangeEnd < totalPages);
    if (captured.trim() || (totalPages > 0 && (scannedPageCount > 0 || isFiltered))) {
        return {
            text: captured.trim(),
            originalLength,
            scannedPageCount,
            pageCount: selectedPages.length,
            totalPages,
            startPage: rangeStart,
            endPage: rangeEnd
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
        originalLength: fallbackText.length,
        scannedPageCount: 0,
        pageCount: 0,
        totalPages: 0,
        startPage: null,
        endPage: null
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
