// AnScribe Studocu v2.4 (Full-Fidelity Engine)
// Preserves 100% of Vector Text, Math Formulas, and Background Images
// Developed by Harilowji

import {
    PROVIDER_CONFIG,
    isSupportedStudocuUrl,
    normalizePageRange,
    buildStudyPrompt,
    truncateDocumentText,
    extractDocumentTextInPage,
    callAiApi
} from './js/ai.js';
import { renderCleanMarkdownToFragment } from './js/markdown.js';
import { runPdfExport } from './js/pdf-engine.js';

/**
 * Converts a Vietnamese/Unicode display title into a clean ASCII filename slug.
 * Example: "Tóm tắt cốt lõi" -> "tom-tat-cot-loi"
 */
export function slugifyFilename(text, fallback = 'anscribe-ai-note') {
    if (text === null || text === undefined) return fallback;
    const slug = String(text)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return slug || fallback;
}

function initPopup() {
    // --- DOM References ---
    const statusText = document.getElementById('status-text');
    const statusBar = document.getElementById('status');
    const progressContainer = document.getElementById('progress-container');
    const progressLabel = document.getElementById('progress-label');
    const progressPercent = document.getElementById('progress-percent');
    const progressBar = document.getElementById('progress-bar');

    // Page Range Filter Elements
    const startPageInput = document.getElementById('startPageInput');
    const endPageInput = document.getElementById('endPageInput');
    const clearPageRangeBtn = document.getElementById('clearPageRangeBtn');
    const pageRangeError = document.getElementById('pageRangeError');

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
    const includeStudyPromptCheckbox = document.getElementById('includeStudyPromptCheckbox');
    const aiResultBox = document.getElementById('aiResultBox');
    const aiResultTitle = document.getElementById('aiResultTitle');
    const aiResultContent = document.getElementById('aiResultContent');
    const copyAiResultBtn = document.getElementById('copyAiResultBtn');
    const downloadAiResultBtn = document.getElementById('downloadAiResultBtn');

    // --- Initialization & Tab Switching ---
    const VALID_TABS = new Set(['tab-download', 'tab-ai']);
    let keySaveTimer = null;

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

    chrome.storage.local.get(
        ['ai_provider', 'gemini_api_key', 'groq_api_key', 'last_active_tab', 'app_theme', 'include_study_prompt'],
        (data) => {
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
            if (includeStudyPromptCheckbox) {
                includeStudyPromptCheckbox.checked = Boolean(data.include_study_prompt);
            }
            if (VALID_TABS.has(data.last_active_tab)) {
                activateTab(data.last_active_tab, false);
            }
            updateAiProviderUI();
        }
    );

    if (includeStudyPromptCheckbox) {
        includeStudyPromptCheckbox.addEventListener('change', () => {
            chrome.storage.local.set({ 'include_study_prompt': includeStudyPromptCheckbox.checked });
        });
    }

    aiProviderSelect.addEventListener('change', () => {
        if (keySaveTimer) {
            clearTimeout(keySaveTimer);
            keySaveTimer = null;
        }
        const provider = aiProviderSelect.value;
        chrome.storage.local.set({ 'ai_provider': provider });
        updateAiProviderUI();
    });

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
        if (keySaveTimer) {
            clearTimeout(keySaveTimer);
            keySaveTimer = null;
        }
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

    // --- Page Range Validation Helpers ---
    function showPageRangeError(message) {
        if (pageRangeError) {
            pageRangeError.textContent = message || '';
            pageRangeError.classList.toggle('hidden', !message);
        }
        const isInvalid = Boolean(message);
        if (startPageInput) startPageInput.setAttribute('aria-invalid', String(isInvalid));
        if (endPageInput) endPageInput.setAttribute('aria-invalid', String(isInvalid));
    }

    function getValidatedPageRange() {
        const startRaw = startPageInput ? startPageInput.value.trim() : '';
        const endRaw = endPageInput ? endPageInput.value.trim() : '';

        if (!startRaw && !endRaw) {
            showPageRangeError('');
            return { valid: true, startPage: null, endPage: null };
        }

        const startNum = startRaw === '' ? null : Number(startRaw);
        const endNum = endRaw === '' ? null : Number(endRaw);

        if (
            (startNum !== null && (!Number.isInteger(startNum) || startNum < 1)) ||
            (endNum !== null && (!Number.isInteger(endNum) || endNum < 1))
        ) {
            const msg = 'Số trang phải là số nguyên từ 1 trở lên.';
            showPageRangeError(msg);
            return { valid: false, startPage: null, endPage: null, error: msg };
        }

        const check = normalizePageRange(Number.MAX_SAFE_INTEGER, startNum, endNum);
        if (!check.valid) {
            showPageRangeError(check.error);
            return { valid: false, startPage: null, endPage: null, error: check.error };
        }

        showPageRangeError('');
        return { valid: true, startPage: startNum, endPage: endNum };
    }

    if (startPageInput) {
        startPageInput.addEventListener('input', getValidatedPageRange);
    }
    if (endPageInput) {
        endPageInput.addEventListener('input', getValidatedPageRange);
    }
    if (clearPageRangeBtn) {
        clearPageRangeBtn.addEventListener('click', () => {
            if (startPageInput) startPageInput.value = '';
            if (endPageInput) endPageInput.value = '';
            showPageRangeError('');
        });
    }

    function formatRangeTag(meta) {
        if (
            meta &&
            meta.startPage &&
            meta.endPage &&
            meta.totalPages &&
            (meta.startPage > 1 || meta.endPage < meta.totalPages)
        ) {
            return ` (trang ${meta.startPage}–${meta.endPage}/${meta.totalPages})`;
        }
        return '';
    }

    function formatScannedWarning(scannedPageCount) {
        if (scannedPageCount > 0) {
            return ` • ⚠️ ${scannedPageCount} trang ảnh/scan`;
        }
        return '';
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
        const range = getValidatedPageRange();
        if (!range.valid) {
            setStatus(range.error, "error");
            return;
        }
        try {
            const tab = await getActiveTab();
            setButtonsDisabled(true);
            setStatus("Đang tự động nạp các trang tài liệu...", "processing");
            showProgress("Bắt đầu nạp trang...", 15);

            const res = await runPdfExport(tab.id, true, range.startPage, range.endPage);
            const rangeTag = formatRangeTag(res);

            showProgress("Hoàn tất! Mở hộp thoại in...", 100);
            setStatus(
                rangeTag
                    ? `Thành công! Đã nạp ${res.pageCount} trang${rangeTag}.`
                    : `Thành công! Đã nạp đầy đủ ${res.pageCount} trang.`,
                "normal"
            );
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
        const range = getValidatedPageRange();
        if (!range.valid) {
            setStatus(range.error, "error");
            return;
        }
        try {
            const tab = await getActiveTab();
            setButtonsDisabled(true);
            setStatus("Đang nạp và mở chế độ đọc sạch...", "processing");

            const res = await runPdfExport(tab.id, false, range.startPage, range.endPage);
            const rangeTag = formatRangeTag(res);
            setStatus(
                rangeTag
                    ? `Đã mở chế độ đọc sạch (${res.pageCount} trang${rangeTag}).`
                    : `Đã mở chế độ đọc sạch (${res.pageCount} trang).`,
                "normal"
            );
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
    async function extractDocumentText(range = { startPage: null, endPage: null }) {
        const tab = await getActiveTab();
        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: extractDocumentTextInPage,
            args: [range.startPage, range.endPage]
        });

        const payload = results && results[0] ? results[0].result : null;
        if (payload && typeof payload === 'object' && payload.error) {
            throw new Error(payload.error);
        }

        const rawText = payload && typeof payload === 'object' ? payload.text : (payload || '');
        const reportedLength = payload && typeof payload === 'object' ? payload.originalLength : null;
        const scannedPageCount = payload && typeof payload === 'object' ? (payload.scannedPageCount || 0) : 0;
        const pageCount = payload && typeof payload === 'object' ? (payload.pageCount || 0) : 0;
        const totalPages = payload && typeof payload === 'object' ? (payload.totalPages || 0) : 0;
        const startPage = payload && typeof payload === 'object' ? (payload.startPage ?? null) : null;
        const endPage = payload && typeof payload === 'object' ? (payload.endPage ?? null) : null;

        const result = truncateDocumentText(rawText, undefined, reportedLength);

        if (!result.text || result.text.length < 50) {
            if (scannedPageCount > 0) {
                throw new Error(`Không trích xuất được đủ văn bản (${scannedPageCount} trang có thể là ảnh/scan — hãy dùng xuất PDF).`);
            }
            throw new Error("Không trích xuất được đủ văn bản từ trang này.");
        }
        return {
            ...result,
            scannedPageCount,
            pageCount,
            totalPages,
            startPage,
            endPage
        };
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
        const range = getValidatedPageRange();
        if (!range.valid) {
            setStatus(range.error, "error");
            return;
        }
        try {
            setButtonsDisabled(true);
            setStatus("Đang trích xuất nội dung...", "processing");

            const extracted = await extractDocumentText(range);
            const { text: docText, truncated, originalLength, maxChars, scannedPageCount } = extracted;
            const rangeTag = formatRangeTag(extracted);
            const scannedWarn = formatScannedWarning(scannedPageCount);

            setStatus(
                truncated
                    ? `Tài liệu dài (${originalLength.toLocaleString()} ký tự), AI đang tóm tắt ${maxChars.toLocaleString()} ký tự đầu${rangeTag}${scannedWarn}...`
                    : `AI đang phân tích & tóm tắt${rangeTag}${scannedWarn}...`,
                "processing"
            );

            const prompt = `Dưới đây là tài liệu trích xuất từ Studocu${rangeTag}:\n\n"""\n${docText}\n"""\n\nHãy tóm tắt nội dung bằng Tiếng Việt theo cấu trúc sau:\n1. CHỦ ĐỀ & MỤC TIÊU CỐT LÕI\n2. 5 LUẬN ĐIỂM CHÍNH CẦN NẮM VỮNG\n3. CÔNG THỨC / THUẬT NGỮ QUAN TRỌNG NHẤT`;

            const summary = await callAiApi({
                provider: aiProviderSelect.value,
                apiKey: apiKeyInput.value,
                prompt,
                systemInstruction: "Bạn là trợ lý học tập xuất sắc, phân tích cô đọng, súc tích."
            });
            displayAiResult("Tóm tắt cốt lõi", summary);
            setStatus(
                (truncated
                    ? `Đã tóm tắt xong (${maxChars.toLocaleString()}/${originalLength.toLocaleString()} ký tự đầu)${rangeTag}`
                    : `Đã hoàn tất tóm tắt${rangeTag}`) + `${scannedWarn}.`,
                "normal"
            );
        } catch (e) {
            setStatus("Lỗi AI: " + e.message, "error");
        } finally {
            setButtonsDisabled(false);
        }
    });

    aiQuizBtn.addEventListener('click', async () => {
        const range = getValidatedPageRange();
        if (!range.valid) {
            setStatus(range.error, "error");
            return;
        }
        try {
            setButtonsDisabled(true);
            setStatus("Đang đọc nội dung biên soạn...", "processing");

            const extracted = await extractDocumentText(range);
            const { text: docText, truncated, originalLength, maxChars, scannedPageCount } = extracted;
            const rangeTag = formatRangeTag(extracted);
            const scannedWarn = formatScannedWarning(scannedPageCount);

            setStatus(
                truncated
                    ? `Tài liệu dài (${originalLength.toLocaleString()} ký tự), AI đang tạo đề từ ${maxChars.toLocaleString()} ký tự đầu${rangeTag}${scannedWarn}...`
                    : `AI đang tạo 10 câu trắc nghiệm${rangeTag}${scannedWarn}...`,
                "processing"
            );

            const prompt = `Dựa trên tài liệu sau${rangeTag}:\n\n"""\n${docText}\n"""\n\nHãy biên soạn 10 câu hỏi trắc nghiệm ôn tập (mỗi câu gồm 4 lựa chọn A, B, C, D), có chỉ rõ đáp án đúng và giải thích ngắn gọn bằng Tiếng Việt.`;

            const quiz = await callAiApi({
                provider: aiProviderSelect.value,
                apiKey: apiKeyInput.value,
                prompt,
                systemInstruction: "Bạn là giảng viên đại học chuyên biên soạn đề thi trắc nghiệm khách quan."
            });
            displayAiResult("Bộ 10 câu hỏi trắc nghiệm ôn thi", quiz);
            setStatus(
                (truncated
                    ? `Đã tạo đề ôn thi (${maxChars.toLocaleString()}/${originalLength.toLocaleString()} ký tự đầu)${rangeTag}`
                    : `Đã tạo đề ôn thi xong${rangeTag}`) + `${scannedWarn}.`,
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
        const range = getValidatedPageRange();
        if (!range.valid) {
            setStatus(range.error, "error");
            return;
        }
        setButtonsDisabled(true);
        try {
            setStatus("Đang sao chép văn bản...", "processing");
            const extracted = await extractDocumentText(range);
            const { text: docText, truncated, originalLength, maxChars, scannedPageCount } = extracted;
            const rangeTag = formatRangeTag(extracted);
            const scannedWarn = formatScannedWarning(scannedPageCount);
            const withStudyPrompt = Boolean(includeStudyPromptCheckbox && includeStudyPromptCheckbox.checked);
            const clipboardPayload = withStudyPrompt ? buildStudyPrompt(docText, extracted) : docText;

            const copied = await copyToClipboardSafe(clipboardPayload);
            if (!copied) {
                throw new Error("Không thể truy cập Clipboard trình duyệt.");
            }

            const truncNote = truncated
                ? `\n\n⚠️ Lưu ý: Tài liệu dài (${originalLength.toLocaleString()} ký tự), đã cắt ở ${maxChars.toLocaleString()} ký tự đầu để phù hợp giới hạn prompt.`
                : '';
            const scanNote = scannedPageCount > 0
                ? `\n\n⚠️ Phát hiện ${scannedPageCount} trang có thể là ảnh/scan (ít văn bản chọn được).`
                : '';
            const modeNote = withStudyPrompt
                ? ' (đã bọc sẵn prompt ôn thi: tóm tắt, công thức & 10 câu trắc nghiệm)'
                : '';

            displayAiResult(
                withStudyPrompt ? "Đã chép kèm prompt ôn thi" : "Đã chép vào Clipboard",
                `Đã copy thành công ${clipboardPayload.length.toLocaleString()} ký tự${rangeTag}${modeNote}!${truncNote}${scanNote}\n\n👉 Bạn có thể mở ChatGPT (chatgpt.com) hoặc Gemini (gemini.google.com), nhấn Ctrl + V để dán và bắt đầu học tập.`
            );
            setStatus(
                (truncated
                    ? `Đã chép ${maxChars.toLocaleString()}/${originalLength.toLocaleString()} ký tự${rangeTag}`
                    : (withStudyPrompt ? `Đã chép kèm prompt ôn thi${rangeTag}` : `Đã sao chép vào Clipboard${rangeTag}`)) + `${scannedWarn}.`,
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
            const titleSlug = slugifyFilename(aiResultTitle?.textContent);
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
}

if (typeof document !== 'undefined' && typeof chrome !== 'undefined' && chrome.storage) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initPopup, { once: true });
    } else {
        initPopup();
    }
}
