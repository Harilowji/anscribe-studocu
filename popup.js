// AnScribe Studocu v2.3 (Full-Fidelity Engine)
// Preserves 100% of Vector Text, Math Formulas, and Background Images
// Developed by Harilowji

import {
    PROVIDER_CONFIG,
    isSupportedStudocuUrl,
    truncateDocumentText,
    extractDocumentTextInPage,
    callAiApi
} from './js/ai.js';
import { renderCleanMarkdownToFragment } from './js/markdown.js';
import { runPdfExport } from './js/pdf-engine.js';

// --- DOM References ---
const statusText = document.getElementById('status-text');
const statusBar = document.getElementById('status');
const progressContainer = document.getElementById('progress-container');
const progressLabel = document.getElementById('progress-label');
const progressPercent = document.getElementById('progress-percent');
const progressBar = document.getElementById('progress-bar');

// Action Buttons
const directDownloadBtn = document.getElementById('directDownloadBtn');
const cleanPrintBtn = document.getElementById('cleanPrintBtn');
const clearCookiesBtn = document.getElementById('clearCookiesBtn');

// AI Elements
const aiProviderSelect = document.getElementById('aiProvider');
const apiKeyGroup = document.getElementById('apiKeyGroup');
const apiKeyInput = document.getElementById('apiKeyInput');
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn');
const getKeyLink = document.getElementById('getKeyLink');
const aiSummarizeBtn = document.getElementById('aiSummarizeBtn');
const aiQuizBtn = document.getElementById('aiQuizBtn');
const aiCopyDocBtn = document.getElementById('aiCopyDocBtn');
const aiResultBox = document.getElementById('aiResultBox');
const aiResultTitle = document.getElementById('aiResultTitle');
const aiResultContent = document.getElementById('aiResultContent');
const copyAiResultBtn = document.getElementById('copyAiResultBtn');
const downloadAiResultBtn = document.getElementById('downloadAiResultBtn');

// --- Initialization & Tab Switching ---
const VALID_TABS = new Set(['tab-download', 'tab-ai']);

function activateTab(targetId, persist = true) {
    if (!VALID_TABS.has(targetId)) return;
    document.querySelectorAll('.tab-btn').forEach(b => {
        const isActive = b.getAttribute('data-tab') === targetId;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
    });
    document.querySelectorAll('.tab-panel').forEach(p => {
        p.classList.toggle('active', p.id === targetId);
    });
    if (persist) {
        chrome.storage.local.set({ 'last_active_tab': targetId });
    }
}

document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-tab');
        activateTab(targetId, true);
    });
});

// --- Theme Switcher Logic ---
function applyTheme(themeName) {
    const validTheme = ['emerald', 'cyan', 'amber', 'nordic'].includes(themeName) ? themeName : 'emerald';
    document.documentElement.setAttribute('data-theme', validTheme);
    document.querySelectorAll('.theme-dot').forEach(dot => {
        dot.classList.toggle('active', dot.getAttribute('data-theme') === validTheme);
    });
}

document.querySelectorAll('.theme-dot').forEach(dot => {
    dot.addEventListener('click', () => {
        const theme = dot.getAttribute('data-theme');
        applyTheme(theme);
        chrome.storage.local.set({ 'app_theme': theme });
    });
});

chrome.storage.local.get(['ai_provider', 'gemini_api_key', 'groq_api_key', 'last_active_tab', 'app_theme'], (data) => {
    if (chrome.runtime.lastError || !data) {
        applyTheme('emerald');
        updateAiProviderUI();
        return;
    }
    applyTheme(data.app_theme || 'emerald');

    if (
        data.ai_provider &&
        aiProviderSelect &&
        Object.prototype.hasOwnProperty.call(PROVIDER_CONFIG, data.ai_provider)
    ) {
        aiProviderSelect.value = data.ai_provider;
    }
    if (VALID_TABS.has(data.last_active_tab)) {
        activateTab(data.last_active_tab, false);
    }
    updateAiProviderUI();
});

aiProviderSelect.addEventListener('change', () => {
    const provider = aiProviderSelect.value;
    chrome.storage.local.set({ 'ai_provider': provider });
    updateAiProviderUI();
});

let keySaveTimer = null;

function persistActiveApiKey() {
    if (keySaveTimer) {
        clearTimeout(keySaveTimer);
        keySaveTimer = null;
    }
    const provider = aiProviderSelect.value;
    const config = PROVIDER_CONFIG[provider];
    if (config && config.storageKey) {
        chrome.storage.local.set({ [config.storageKey]: apiKeyInput.value.trim() });
    }
}

function updateAiProviderUI() {
    const provider = aiProviderSelect.value;
    const config = PROVIDER_CONFIG[provider] || PROVIDER_CONFIG.gemini;

    // Clear immediately so a previous provider's key never leaks across providers
    apiKeyInput.value = '';
    apiKeyInput.type = 'password';
    if (toggleApiKeyBtn) {
        toggleApiKeyBtn.setAttribute('aria-pressed', 'false');
        toggleApiKeyBtn.textContent = '👁';
    }

    if (provider === 'zero-key' || !config) {
        apiKeyGroup.style.display = 'none';
    } else {
        apiKeyGroup.style.display = 'block';
        getKeyLink.href = config.url;
        getKeyLink.innerText = config.hint;
        apiKeyInput.placeholder = config.placeholder;

        if (config.storageKey) {
            chrome.storage.local.get([config.storageKey], (res) => {
                if (chrome.runtime.lastError || !res) return;
                if (aiProviderSelect.value === provider) {
                    apiKeyInput.value = res[config.storageKey] || '';
                }
            });
        }
    }
}

apiKeyInput.addEventListener('input', () => {
    if (keySaveTimer) clearTimeout(keySaveTimer);
    keySaveTimer = setTimeout(persistActiveApiKey, 180);
});
apiKeyInput.addEventListener('blur', persistActiveApiKey);

if (toggleApiKeyBtn) {
    toggleApiKeyBtn.addEventListener('click', () => {
        const showing = apiKeyInput.type === 'text';
        apiKeyInput.type = showing ? 'password' : 'text';
        toggleApiKeyBtn.setAttribute('aria-pressed', String(!showing));
        toggleApiKeyBtn.textContent = showing ? '👁' : '🙈';
    });
}

// Status & Progress Helpers
function setStatus(msg, type = 'normal') {
    if (statusText) statusText.innerText = msg;
    if (statusBar) {
        statusBar.classList.remove('processing', 'error');
        if (type === 'processing') statusBar.classList.add('processing');
        if (type === 'error') statusBar.classList.add('error');
    }
}

function showProgress(label, percent) {
    if (progressContainer) progressContainer.classList.remove('hidden');
    if (progressLabel) progressLabel.innerText = label;
    const p = Math.round(Math.min(100, Math.max(0, percent)));
    if (progressPercent) progressPercent.innerText = `${p}%`;
    if (progressBar) progressBar.style.width = `${p}%`;
}

function hideProgress() {
    if (progressContainer) progressContainer.classList.add('hidden');
}

function setButtonsDisabled(disabled) {
    const btns = [directDownloadBtn, cleanPrintBtn, clearCookiesBtn, aiSummarizeBtn, aiQuizBtn, aiCopyDocBtn];
    btns.forEach(b => { if (b) b.disabled = disabled; });
}

async function getActiveTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
        throw new Error("Không tìm thấy tab hiện tại.");
    }
    if (!isSupportedStudocuUrl(tab.url)) {
        throw new Error("Vui lòng mở trang tài liệu trên Studocu để sử dụng.");
    }
    return tab;
}

// 1. FULL-FIDELITY VECTOR PDF EXPORT
directDownloadBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang tự động nạp 100% trang tài liệu...", "processing");
        showProgress("Bắt đầu nạp trang...", 15);

        const res = await runPdfExport(tab.id, true);

        showProgress("Hoàn tất! Mở hộp thoại in...", 100);
        setStatus(`Thành công! Đã nạp đầy đủ ${res.pageCount} trang.`, "normal");
        setTimeout(hideProgress, 4000);
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
        hideProgress();
    } finally {
        setButtonsDisabled(false);
    }
});

// 2. CLEAN PRINT VIEWER (Reader Mode)
cleanPrintBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang nạp và mở chế độ đọc sạch...", "processing");

        const res = await runPdfExport(tab.id, false);
        setStatus(`Đã mở chế độ đọc sạch (${res.pageCount} trang).`, "normal");
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

// 3. TARGETED COOKIE RESET & UNBLUR (2-step confirmation to prevent accidental session wipe)
let clearCookiesArmed = false;
let clearCookiesTimer = null;

function disarmClearCookies() {
    clearCookiesArmed = false;
    if (clearCookiesTimer) {
        clearTimeout(clearCookiesTimer);
        clearCookiesTimer = null;
    }
    const labelNode = clearCookiesBtn?.lastChild;
    if (labelNode && labelNode.nodeType === Node.TEXT_NODE) {
        labelNode.textContent = ' Làm mới phiên';
    }
}

clearCookiesBtn.addEventListener('click', async () => {
    if (!clearCookiesArmed) {
        clearCookiesArmed = true;
        const labelNode = clearCookiesBtn.lastChild;
        if (labelNode && labelNode.nodeType === Node.TEXT_NODE) {
            labelNode.textContent = ' Xác nhận xóa?';
        }
        setStatus("Bấm lại 'Xác nhận xóa?' trong 4 giây để xóa cookies Studocu.", "normal");
        clearCookiesTimer = setTimeout(disarmClearCookies, 4000);
        return;
    }
    disarmClearCookies();
    setButtonsDisabled(true);
    try {
        setStatus("Đang xóa cookies Studocu...", "processing");

        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const studocuTabId = activeTab && isSupportedStudocuUrl(activeTab.url) ? activeTab.id : null;

        const [cCom, cVn] = await Promise.all([
            chrome.cookies.getAll({ domain: "studocu.com" }),
            chrome.cookies.getAll({ domain: "studocu.vn" })
        ]);

        const allCookies = [...cCom, ...cVn];
        const removePromises = allCookies.map(cookie => {
            const cleanDomain = cookie.domain.replace(/^\./, '');
            const path = cookie.path.startsWith('/') ? cookie.path : '/' + cookie.path;
            const protocol = cookie.secure ? "https:" : "http:";
            const url = `${protocol}//${cleanDomain}${path}`;
            return chrome.cookies.remove({ url, name: cookie.name, storeId: cookie.storeId })
                .then(() => 1)
                .catch(() => 0);
        });

        const results = await Promise.all(removePromises);
        const count = results.reduce((acc, v) => acc + v, 0);

        if (studocuTabId !== null) {
            setStatus(`Đã xóa ${count} cookies. Đang tải lại...`, "normal");
            setTimeout(() => {
                chrome.tabs.reload(studocuTabId).catch(() => {});
            }, 600);
        } else {
            setStatus(`Đã xóa ${count} cookies Studocu.`, "normal");
        }
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

// 4. AI STUDY CO-PILOT
async function extractDocumentText() {
    const tab = await getActiveTab();
    const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractDocumentTextInPage
    });

    const payload = results && results[0] ? results[0].result : null;
    const rawText = payload && typeof payload === 'object' ? payload.text : (payload || '');
    const reportedLength = payload && typeof payload === 'object' ? payload.originalLength : null;
    const result = truncateDocumentText(rawText, undefined, reportedLength);

    if (!result.text || result.text.length < 50) {
        throw new Error("Không trích xuất được đủ văn bản từ trang này.");
    }
    return result;
}

function displayAiResult(title, rawContent) {
    if (aiResultBox) aiResultBox.classList.remove('hidden');
    if (aiResultTitle) aiResultTitle.textContent = title;
    if (aiResultContent) {
        aiResultContent.setAttribute('data-raw', rawContent);
        aiResultContent.replaceChildren(renderCleanMarkdownToFragment(rawContent));
    }
}

aiSummarizeBtn.addEventListener('click', async () => {
    try {
        setButtonsDisabled(true);
        setStatus("Đang trích xuất nội dung...", "processing");

        const { text: docText, truncated, originalLength, maxChars } = await extractDocumentText();
        setStatus(
            truncated
                ? `Tài liệu dài (${originalLength.toLocaleString()} ký tự), AI đang tóm tắt ${maxChars.toLocaleString()} ký tự đầu...`
                : "AI đang phân tích & tóm tắt...",
            "processing"
        );

        const prompt = `Dưới đây là tài liệu trích xuất từ Studocu:\n\n"""\n${docText}\n"""\n\nHãy tóm tắt nội dung bằng Tiếng Việt theo cấu trúc sau:\n1. CHỦ ĐỀ & MỤC TIÊU CỐT LÕI\n2. 5 LUẬN ĐIỂM CHÍNH CẦN NẮM VỮNG\n3. CÔNG THỨC / THUẬT NGỮ QUAN TRỌNG NHẤT`;

        const summary = await callAiApi({
            provider: aiProviderSelect.value,
            apiKey: apiKeyInput.value,
            prompt,
            systemInstruction: "Bạn là trợ lý học tập xuất sắc, phân tích cô đọng, súc tích."
        });
        displayAiResult("Tóm tắt cốt lõi", summary);
        setStatus(
            truncated
                ? `Đã tóm tắt xong (${maxChars.toLocaleString()}/${originalLength.toLocaleString()} ký tự đầu).`
                : "Đã hoàn tất tóm tắt.",
            "normal"
        );
    } catch (e) {
        setStatus("Lỗi AI: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

aiQuizBtn.addEventListener('click', async () => {
    try {
        setButtonsDisabled(true);
        setStatus("Đang đọc nội dung biên soạn...", "processing");

        const { text: docText, truncated, originalLength, maxChars } = await extractDocumentText();
        setStatus(
            truncated
                ? `Tài liệu dài (${originalLength.toLocaleString()} ký tự), AI đang tạo đề từ ${maxChars.toLocaleString()} ký tự đầu...`
                : "AI đang tạo 10 câu trắc nghiệm...",
            "processing"
        );

        const prompt = `Dựa trên tài liệu sau:\n\n"""\n${docText}\n"""\n\nHãy biên soạn 10 câu hỏi trắc nghiệm ôn tập (mỗi câu gồm 4 lựa chọn A, B, C, D), có chỉ rõ đáp án đúng và giải thích ngắn gọn bằng Tiếng Việt.`;

        const quiz = await callAiApi({
            provider: aiProviderSelect.value,
            apiKey: apiKeyInput.value,
            prompt,
            systemInstruction: "Bạn là giảng viên đại học chuyên biên soạn đề thi trắc nghiệm khách quan."
        });
        displayAiResult("Bộ 10 câu hỏi trắc nghiệm ôn thi", quiz);
        setStatus(
            truncated
                ? `Đã tạo đề ôn thi (${maxChars.toLocaleString()}/${originalLength.toLocaleString()} ký tự đầu).`
                : "Đã tạo đề ôn thi xong.",
            "normal"
        );
    } catch (e) {
        setStatus("Lỗi AI: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

async function copyToClipboardSafe(text) {
    if (!text) return false;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fallback below
    }

    try {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "fixed";
        textArea.style.top = "0";
        textArea.style.left = "0";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const success = document.execCommand("copy");
        document.body.removeChild(textArea);
        return success;
    } catch {
        return false;
    }
}

aiCopyDocBtn.addEventListener('click', async () => {
    setButtonsDisabled(true);
    try {
        setStatus("Đang sao chép văn bản...", "processing");
        const { text: docText, truncated, originalLength, maxChars } = await extractDocumentText();
        const copied = await copyToClipboardSafe(docText);
        if (!copied) {
            throw new Error("Không thể truy cập Clipboard trình duyệt.");
        }

        const truncNote = truncated
            ? `\n\n⚠️ Lưu ý: Tài liệu dài (${originalLength.toLocaleString()} ký tự), đã cắt ở ${maxChars.toLocaleString()} ký tự đầu để phù hợp giới hạn prompt.`
            : '';
        displayAiResult(
            "Đã chép vào Clipboard",
            `Đã copy thành công ${docText.length.toLocaleString()} ký tự!${truncNote}\n\n👉 Bạn có thể mở ChatGPT (chatgpt.com) hoặc Gemini (gemini.google.com), nhấn Ctrl + V để dán và bắt đầu học tập.`
        );
        setStatus(
            truncated
                ? `Đã chép ${maxChars.toLocaleString()}/${originalLength.toLocaleString()} ký tự (có cắt ngắn).`
                : "Đã sao chép vào Clipboard.",
            "normal"
        );
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

if (downloadAiResultBtn) {
    downloadAiResultBtn.addEventListener('click', () => {
        if (!aiResultContent) return;
        const raw = aiResultContent.getAttribute('data-raw') || aiResultContent.innerText;
        if (!raw) return;
        const titleSlug = (aiResultTitle?.textContent || 'anscribe-ai-note')
            .toLowerCase()
            .replace(/[^a-z0-9]+/gi, '-')
            .replace(/^-+|-+$/g, '') || 'anscribe-ai-note';
        const blob = new Blob([raw], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${titleSlug}-${new Date().toISOString().slice(0, 10)}.md`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setStatus("Đã tải xuống ghi chú Markdown (.md).", "normal");
    });
}

if (copyAiResultBtn) {
    copyAiResultBtn.addEventListener('click', async () => {
        if (!aiResultContent) return;
        const textToCopy = aiResultContent.getAttribute('data-raw') || aiResultContent.innerText;
        if (textToCopy) {
            const copied = await copyToClipboardSafe(textToCopy);
            if (copied) {
                copyAiResultBtn.innerText = "Đã chép ✓";
                setTimeout(() => { copyAiResultBtn.innerText = "Sao chép"; }, 2000);
            }
        }
    });
}
