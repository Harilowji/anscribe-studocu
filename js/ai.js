/**
 * AI provider configuration, document text truncation, and API client.
 */

export const MAX_DOC_CHARS = 35000;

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
    const textNodes = document.querySelectorAll('.t, .pc span, [class*="text"]');
    let fullText = '';
    for (let i = 0; i < textNodes.length; i++) {
        const s = textNodes[i].innerText || textNodes[i].textContent || '';
        if (s.trim()) {
            fullText += s + ' ';
            if (fullText.length > 40000) break;
        }
    }

    const trimmed = fullText.trim();
    if (trimmed) {
        return {
            text: trimmed,
            originalLength: trimmed.length
        };
    }

    const bodyText = document.body && document.body.innerText ? document.body.innerText.trim() : '';
    return {
        text: bodyText.substring(0, 40000),
        originalLength: bodyText.length
    };
}

/**
 * Calls the configured AI provider API.
 * Gemini passes the API key in the x-goog-api-key header rather than the URL query string.
 */
export async function callAiApi({ provider, apiKey, prompt, systemInstruction = '', fetchImpl = fetch }) {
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
                const resp = await fetchImpl(url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': key
                    },
                    body: payload
                });

                if (resp.ok) {
                    const data = await resp.json();
                    return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Không nhận được phản hồi từ AI.';
                }

                const errJson = await resp.json().catch(() => ({}));
                lastError = new Error(`Lỗi Gemini (${resp.status}): ${errJson.error?.message || resp.statusText}`);
                if (resp.status === 401 || resp.status === 403) {
                    lastError.fatal = true;
                    throw lastError;
                }
            } catch (err) {
                if (err && err.fatal) {
                    throw err;
                }
                lastError = err instanceof Error ? err : new Error(String(err));
            }
        }

        throw lastError || new Error('Không thể kết nối tới Gemini API.');
    }

    if (provider === 'groq') {
        const url = 'https://api.groq.com/openai/v1/chat/completions';
        const resp = await fetchImpl(url, {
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
        });

        if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({}));
            throw new Error(`Lỗi Groq (${resp.status}): ${errJson.error?.message || resp.statusText}`);
        }

        const data = await resp.json();
        return data.choices?.[0]?.message?.content || 'Không nhận được phản hồi từ Groq.';
    }

    throw new Error(`Nhà cung cấp AI không được hỗ trợ: ${provider}`);
}
