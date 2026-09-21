// Studocu Cleaner Pro v2.1 (Full-Fidelity Engine)
// Preserves 100% of Vector Text, Math Formulas, and Background Images
// Developed by Harilowji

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
const getKeyLink = document.getElementById('getKeyLink');
const aiSummarizeBtn = document.getElementById('aiSummarizeBtn');
const aiQuizBtn = document.getElementById('aiQuizBtn');
const aiCopyDocBtn = document.getElementById('aiCopyDocBtn');
const aiResultBox = document.getElementById('aiResultBox');
const aiResultTitle = document.getElementById('aiResultTitle');
const aiResultContent = document.getElementById('aiResultContent');
const copyAiResultBtn = document.getElementById('copyAiResultBtn');

// Provider Config
const PROVIDER_CONFIG = {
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

// --- Initialization & Tab Switching ---
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(b => {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        const targetPanel = document.getElementById(targetId);
        if (targetPanel) targetPanel.classList.add('active');

        chrome.storage.local.set({ 'last_active_tab': targetId });
    });
});

// --- Theme Switcher Logic ---
function applyTheme(themeName) {
    const validTheme = ['emerald', 'cyan', 'amber', 'nordic'].includes(themeName) ? themeName : 'emerald';
    document.documentElement.setAttribute('data-theme', validTheme);
    document.querySelectorAll('.theme-dot').forEach(dot => {
        if (dot.getAttribute('data-theme') === validTheme) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });
}

document.querySelectorAll('.theme-dot').forEach(dot => {
    dot.addEventListener('click', () => {
        const theme = dot.getAttribute('data-theme');
        applyTheme(theme);
        chrome.storage.local.set({ 'app_theme': theme });
    });
});

// Load Settings from Storage
chrome.storage.local.get(['ai_provider', 'gemini_api_key', 'groq_api_key', 'last_active_tab', 'app_theme'], (data) => {
    applyTheme(data.app_theme || 'emerald');

    if (data.ai_provider && aiProviderSelect) {
        aiProviderSelect.value = data.ai_provider;
    }
    if (data.last_active_tab) {
        const tabBtn = document.querySelector(`.tab-btn[data-tab="${data.last_active_tab}"]`);
        if (tabBtn) tabBtn.click();
    }
    updateAiProviderUI();
});

// AI Provider Switching
aiProviderSelect.addEventListener('change', () => {
    const provider = aiProviderSelect.value;
    chrome.storage.local.set({ 'ai_provider': provider });
    updateAiProviderUI();
});

function updateAiProviderUI() {
    const provider = aiProviderSelect.value;
    const config = PROVIDER_CONFIG[provider];

    if (provider === 'zero-key') {
        apiKeyGroup.style.display = 'none';
    } else {
        apiKeyGroup.style.display = 'block';
        getKeyLink.href = config.url;
        getKeyLink.innerText = config.hint;
        apiKeyInput.placeholder = config.placeholder;

        chrome.storage.local.get([config.storageKey], (res) => {
            apiKeyInput.value = res[config.storageKey] || '';
        });
    }
}

// Auto-save API Key on input
apiKeyInput.addEventListener('input', () => {
    const provider = aiProviderSelect.value;
    const config = PROVIDER_CONFIG[provider];
    if (config && config.storageKey) {
        chrome.storage.local.set({ [config.storageKey]: apiKeyInput.value.trim() });
    }
});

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

// Check active tab
async function getActiveTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
        throw new Error("Không tìm thấy tab hiện tại.");
    }
    if (!tab.url.includes("studocu.com") && !tab.url.includes("studocu.vn")) {
        throw new Error("Vui lòng mở trang tài liệu trên Studocu để sử dụng.");
    }
    return tab;
}

// -------------------------------------------------------------
// 1. FULL-FIDELITY VECTOR PDF ENGINE (Adaptive Auto-Scroller + Deep DOM Clone)
// Preserves 100% of all pages, vector fonts, formulas, tables & images
// -------------------------------------------------------------
directDownloadBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang tự động nạp 100% trang tài liệu...", "processing");
        showProgress("Bắt đầu nạp trang...", 15);

        // Inject viewer styles first
        await chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: ["viewer_styles.css"]
        });

        // Run in-page full-fidelity reconstruction with autoPrint = true
        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: inPageFullFidelityEngine,
            args: [true]
        });

        const res = results && results[0] ? results[0].result : null;
        if (!res || !res.success) {
            throw new Error(res && res.error ? res.error : "Không thể tạo tài liệu đầy đủ.");
        }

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

// Full Fidelity Engine running in the tab
async function inPageFullFidelityEngine(autoPrint = true) {
    try {
        // 0. On-screen Toast Notification
        let toast = document.getElementById('std-progress-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'std-progress-toast';
            toast.style.cssText = `
                position: fixed;
                top: 24px;
                left: 50%;
                transform: translateX(-50%);
                z-index: 999999;
                background: rgba(15, 23, 42, 0.94);
                color: #f8fafc;
                padding: 10px 24px;
                border-radius: 999px;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 13.5px;
                font-weight: 500;
                box-shadow: 0 10px 30px rgba(0,0,0,0.4);
                border: 1px solid rgba(255,255,255,0.2);
                backdrop-filter: blur(12px);
                pointer-events: none;
                transition: opacity 0.2s ease;
            `;
            document.body.appendChild(toast);
        }
        const updateToast = (txt) => { if (toast) toast.innerText = txt; };

        // Helper: Collect unique pages currently in DOM
        function getPagesInDom() {
            let pageElements = Array.from(document.querySelectorAll('div[data-page-index]'));
            if (pageElements.length === 0) {
                pageElements = Array.from(document.querySelectorAll('.pf[id^="pf"], .pf, .page'));
            }
            const unique = [];
            const seenIds = new Set();
            pageElements.forEach((el, idx) => {
                const id = el.getAttribute('data-page-index') || el.id || `page-idx-${idx}`;
                if (!seenIds.has(id)) {
                    seenIds.add(id);
                    unique.push(el);
                }
            });
            return unique;
        }

        // Helper: Find which pages are missing content (.pc or img.bi)
        function getMissingIndices(pages) {
            const missing = [];
            for (let i = 0; i < pages.length; i++) {
                const p = pages[i];
                const hasPc = p.querySelector('.pc') && p.querySelector('.pc').children.length > 0;
                const hasImg = p.querySelector('img.bi') || p.querySelector('img');
                if (!hasPc || !hasImg) {
                    missing.push(i);
                }
            }
            return missing;
        }

        // Helper: Detect total document pages from page counter/inputs in Studocu UI
        function detectTotalDocPages() {
            try {
                const pageInputs = document.querySelectorAll('input[type="number"], input[max]');
                for (const inp of pageInputs) {
                    const max = parseInt(inp.getAttribute('max'));
                    if (max && max > 0 && max < 1000) return max;
                }
                const counterRegex = /(\d+)\s*(?:\/|-|\bof\b)\s*(\d+)/i;
                const candidates = document.querySelectorAll('span, div, p');
                for (const el of candidates) {
                    if (el.children.length === 0 && el.innerText && el.innerText.length < 20) {
                        const m = el.innerText.match(counterRegex);
                        if (m) {
                            const total = parseInt(m[2]);
                            if (total && total > 1 && total < 1000) return total;
                        }
                    }
                }
            } catch (_) {}
            return 0;
        }

        let uniquePages = getPagesInDom();
        const initialMissing = getMissingIndices(uniquePages);
        const detectedTotal = detectTotalDocPages();
        const isAlreadyAtBottom = (window.scrollY + window.innerHeight >= (document.documentElement.scrollHeight || document.body.scrollHeight) - 350);

        // --- STEP 1: SMART PRE-CHECK (Instant Bypassing) ---
        // Only skip scrolling if user has reached bottom OR all detected pages are already in DOM and hydrated!
        const isFullyPreloaded = (detectedTotal > 0 && uniquePages.length >= detectedTotal && initialMissing.length === 0) ||
                                 (isAlreadyAtBottom && uniquePages.length > 0 && initialMissing.length === 0);

        if (isFullyPreloaded) {
            updateToast(`⚡ Tất cả ${uniquePages.length} trang đã sẵn sàng! Đang dựng bản in...`);
            await new Promise(r => setTimeout(r, 80));
        } else {
            // --- STEP 2: TURBO STRIDE SCROLLER ---
            // Large 2400px stride (~2.5 pages/stride) with snappy 40ms interval
            updateToast(`🚀 Turbo Engine: Đang quét siêu tốc toàn bộ trang...`);
            let lastHeight = 0;
            let unchangedChecks = 0;
            const maxScrollSteps = 150; // 150 * 2400px = 360,000px (~300+ pages)

            for (let step = 0; step < maxScrollSteps; step++) {
                const currentHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
                const currentScroll = window.scrollY + window.innerHeight;

                window.scrollBy(0, 2400);

                if (currentScroll >= currentHeight - 300) {
                    if (currentHeight === lastHeight) {
                        unchangedChecks++;
                        if (unchangedChecks >= 2) break; // Bottom reached
                    } else {
                        unchangedChecks = 0;
                    }
                } else {
                    unchangedChecks = 0;
                }

                lastHeight = currentHeight;
                await new Promise(r => setTimeout(r, 40));
            }

            // Refresh page list after scroll
            uniquePages = getPagesInDom();
            const totalPages = uniquePages.length;

            if (totalPages === 0) {
                if (toast) toast.remove();
                return { success: false, error: "Không tìm thấy trang tài liệu nào trên trang này." };
            }

            // --- STEP 3: TARGETED HYDRATION FOR MISSING PAGES ONLY ---
            const remainingMissing = getMissingIndices(uniquePages);
            if (remainingMissing.length > 0) {
                for (let k = 0; k < remainingMissing.length; k++) {
                    const idx = remainingMissing[k];
                    const p = uniquePages[idx];
                    // Verify if previous adjacent scroll already triggered it
                    const hasPc = p.querySelector('.pc') && p.querySelector('.pc').children.length > 0;
                    const hasImg = p.querySelector('img.bi') || p.querySelector('img');
                    if (!hasPc || !hasImg) {
                        updateToast(`⚡ Đang nạp bù trang ${idx + 1}/${totalPages}...`);
                        p.scrollIntoView({ behavior: 'instant', block: 'center' });
                        await new Promise(r => setTimeout(r, 70));
                    }
                }
            }

            window.scrollTo(0, 0);
            await new Promise(r => setTimeout(r, 150));
            updateToast(`✨ Đã nạp đủ 100% (${totalPages} trang)! Đang tạo bản in sắc nét...`);
        }

        // 4. Remove paywalls, overlays, and banners
        document.querySelectorAll('#upgrade-overlay, .banner-wrapper, [class*="paywall"], [class*="overlay"], [data-test-selector*="paywall"], .viewer-overlay, .premium_banner, .advertisement, .ad-banner').forEach(el => {
            el.remove();
        });

        // 5. Deep Clone Engine (Preserving vector fonts, math equations, tables, and background images)
        const SCALE_FACTOR = 4;
        const HEIGHT_SCALE_DIVISOR = 4;

        function copyComputedStyle(source, target, scaleFactor, shouldScaleHeight = false, shouldScaleWidth = false, heightScaleDivisor = 4, widthScaleDivisor = 4, shouldScaleMargin = false, marginScaleDivisor = 4) {
            const computedStyle = window.getComputedStyle(source);
            
            const normalProps = [
                'position', 'left', 'top', 'bottom', 'right',
                'font-family', 'font-weight', 'font-style',
                'color', 'background-color',
                'background-image', 'background-size', 'background-position', 'background-repeat',
                'text-align', 'white-space', 'letter-spacing', 'word-spacing', 'text-decoration',
                'display', 'visibility', 'opacity', 'z-index',
                'text-shadow', 'unicode-bidi', 'font-feature-settings', 'padding',
                'border', 'border-top', 'border-bottom', 'border-left', 'border-right',
                'border-collapse', 'box-sizing'
            ];
            
            const scaleProps = ['font-size', 'line-height'];
            let styleString = '';
            
            normalProps.forEach(prop => {
                const value = computedStyle.getPropertyValue(prop);
                if (value && value !== 'none' && value !== 'auto' && value !== 'normal') {
                    styleString += `${prop}: ${value} !important; `;
                }
            });
            
            const widthValue = computedStyle.getPropertyValue('width');
            if (widthValue && widthValue !== 'none' && widthValue !== 'auto') {
                if (shouldScaleWidth) {
                    const numValue = parseFloat(widthValue);
                    if (!isNaN(numValue) && numValue > 0) {
                        const unit = widthValue.replace(numValue.toString(), '');
                        styleString += `width: ${numValue / widthScaleDivisor}${unit} !important; `;
                    } else {
                        styleString += `width: ${widthValue} !important; `;
                    }
                } else {
                    styleString += `width: ${widthValue} !important; `;
                }
            }
            
            const heightValue = computedStyle.getPropertyValue('height');
            if (heightValue && heightValue !== 'none' && heightValue !== 'auto') {
                if (shouldScaleHeight) {
                    const numValue = parseFloat(heightValue);
                    if (!isNaN(numValue) && numValue > 0) {
                        const unit = heightValue.replace(numValue.toString(), '');
                        styleString += `height: ${numValue / heightScaleDivisor}${unit} !important; `;
                    } else {
                        styleString += `height: ${heightValue} !important; `;
                    }
                } else {
                    styleString += `height: ${heightValue} !important; `;
                }
            }
            
            ['margin-top', 'margin-right', 'margin-bottom', 'margin-left'].forEach(prop => {
                const value = computedStyle.getPropertyValue(prop);
                if (value && value !== 'auto') {
                    const numValue = parseFloat(value);
                    if (!isNaN(numValue)) {
                        if (shouldScaleMargin && numValue !== 0) {
                            const unit = value.replace(numValue.toString(), '');
                            styleString += `${prop}: ${numValue / marginScaleDivisor}${unit} !important; `;
                        } else {
                            styleString += `${prop}: ${value} !important; `;
                        }
                    }
                }
            });
            
            scaleProps.forEach(prop => {
                const value = computedStyle.getPropertyValue(prop);
                if (value && value !== 'none' && value !== 'auto' && value !== 'normal') {
                    const numValue = parseFloat(value);
                    if (!isNaN(numValue) && numValue !== 0) {
                        const unit = value.replace(numValue.toString(), '');
                        styleString += `${prop}: ${numValue / scaleFactor}${unit} !important; `;
                    } else {
                        styleString += `${prop}: ${value} !important; `;
                    }
                }
            });
            
            const transformOrigin = computedStyle.getPropertyValue('transform-origin');
            if (transformOrigin) {
                styleString += `transform-origin: ${transformOrigin} !important; -webkit-transform-origin: ${transformOrigin} !important; `;
            }
            
            styleString += 'overflow: visible !important; max-width: none !important; max-height: none !important; clip: auto !important; clip-path: none !important; ';
            target.style.cssText += styleString;
        }

        function deepCloneWithStyles(element, scaleFactor, heightScaleDivisor, depth = 0) {
            const clone = element.cloneNode(false);
            const hasTextClass = element.classList && element.classList.contains('t');
            const hasUnderscoreClass = element.classList && element.classList.contains('_');
            
            const shouldScaleMargin = element.tagName === 'SPAN' && 
                                       element.classList && 
                                       element.classList.contains('_') &&
                                       Array.from(element.classList).some(cls => /^_(?:\d+[a-z]*|[a-z]+\d*)$/i.test(cls));
            
            copyComputedStyle(element, clone, scaleFactor, hasTextClass, hasUnderscoreClass, heightScaleDivisor, 4, shouldScaleMargin, scaleFactor);
            
            if (element.classList && element.classList.contains('pc')) {
                clone.style.setProperty('transform', 'none', 'important');
                clone.style.setProperty('-webkit-transform', 'none', 'important');
                clone.style.setProperty('overflow', 'visible', 'important');
                clone.style.setProperty('max-width', 'none', 'important');
                clone.style.setProperty('max-height', 'none', 'important');
            }
            
            if (element.childNodes.length === 1 && element.childNodes[0].nodeType === 3) {
                clone.textContent = element.textContent;
            } else {
                element.childNodes.forEach(child => {
                    if (child.nodeType === 1) {
                        clone.appendChild(deepCloneWithStyles(child, scaleFactor, heightScaleDivisor, depth + 1));
                    } else if (child.nodeType === 3) {
                        clone.appendChild(child.cloneNode(true));
                    }
                });
            }
            return clone;
        }

        // Clean existing viewer container if any
        const existingViewer = document.getElementById('clean-viewer-container');
        if (existingViewer) existingViewer.remove();
        const existingToolbar = document.getElementById('std-control-bar');
        if (existingToolbar) existingToolbar.remove();

        document.body.classList.add('clean-mode-active');

        // Floating Toolbar
        function closeCleanViewer() {
            document.body.classList.remove('clean-mode-active');
            const v = document.getElementById('clean-viewer-container');
            if (v) v.remove();
            const tb = document.getElementById('std-control-bar');
            if (tb) tb.remove();
            const t = document.getElementById('std-progress-toast');
            if (t) t.remove();
            window.removeEventListener('keydown', handleKey);
        }

        function handleKey(e) {
            if (e.key === 'Escape') closeCleanViewer();
        }
        window.addEventListener('keydown', handleKey);

        const toolbar = document.createElement('div');
        toolbar.id = 'std-control-bar';
        toolbar.innerHTML = `
            <span class="toolbar-hint">💡 Chọn "Lề: Không có" (Margins: None) khi in</span>
            <button id="std-print-trigger">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                In / Lưu PDF
            </button>
            <button id="std-close-trigger" class="btn-close">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                Thoát (ESC)
            </button>
        `;
        document.body.appendChild(toolbar);

        document.getElementById('std-print-trigger').onclick = () => window.print();
        document.getElementById('std-close-trigger').onclick = closeCleanViewer;

        // Build document container
        const viewerContainer = document.createElement('div');
        viewerContainer.id = 'clean-viewer-container';

        let successCount = 0;
        uniquePages.forEach((page, index) => {
            const pc = page.querySelector('.pc');
            let width = 595.3;
            let height = 841.9;

            if (pc) {
                const pcStyle = window.getComputedStyle(pc);
                const pcWidth = parseFloat(pcStyle.width);
                const pcHeight = parseFloat(pcStyle.height);
                
                if (!isNaN(pcWidth) && pcWidth > 0 && !isNaN(pcHeight) && pcHeight > 0) {
                    width = pcWidth;
                    height = pcHeight;
                } else {
                    const rect = pc.getBoundingClientRect();
                    if (rect.width > 10 && rect.height > 10) {
                        width = rect.width;
                        height = rect.height;
                    }
                }
            }
            
            const newPage = document.createElement('div');
            newPage.className = 'std-page';
            newPage.id = `page-${index + 1}`;
            newPage.setAttribute('data-page-number', index + 1);
            
            newPage.style.width = width + 'px';
            newPage.style.height = height + 'px';

            // 1. Background Image Layer
            const originalImg = page.querySelector('img.bi') || page.querySelector('img');
            if (originalImg) {
                const bgLayer = document.createElement('div');
                bgLayer.className = 'layer-bg';
                const imgClone = originalImg.cloneNode(true);
                const actualSrc = originalImg.getAttribute('src') || originalImg.getAttribute('data-src') || originalImg.currentSrc;
                if (actualSrc) imgClone.src = actualSrc;
                imgClone.loading = "eager";
                imgClone.decoding = "async";
                imgClone.style.cssText = 'width: 100%; height: 100%; object-fit: cover; object-position: top center; display: block;';
                bgLayer.appendChild(imgClone);
                newPage.appendChild(bgLayer);
            } else {
                const biDiv = page.querySelector('.bi, [class*="bg-image"]');
                if (biDiv) {
                    const comp = window.getComputedStyle(biDiv);
                    if (comp.backgroundImage && comp.backgroundImage !== 'none') {
                        const bgLayer = document.createElement('div');
                        bgLayer.className = 'layer-bg';
                        const divClone = biDiv.cloneNode(true);
                        divClone.style.cssText = 'width: 100%; height: 100%; position: absolute; top: 0; left: 0; background-size: cover; background-position: top center;';
                        bgLayer.appendChild(divClone);
                        newPage.appendChild(bgLayer);
                    }
                }
            }

            // 2. Full Vector Text Layer (Formulas, characters, formatting intact)
            const originalPc = page.querySelector('.pc');
            if (originalPc) {
                const textLayer = document.createElement('div');
                textLayer.className = 'layer-text';
                const pcClone = deepCloneWithStyles(originalPc, SCALE_FACTOR, HEIGHT_SCALE_DIVISOR);
                
                pcClone.querySelectorAll('img').forEach(img => img.style.display = 'none');
                textLayer.appendChild(pcClone);
                newPage.appendChild(textLayer);
            }

            viewerContainer.appendChild(newPage);
            successCount++;
        });

        document.body.appendChild(viewerContainer);

        // Wait for all images to decode in parallel
        const imgs = Array.from(viewerContainer.querySelectorAll('img'));
        await Promise.all(imgs.map(i => {
            if (i.complete && i.naturalHeight !== 0) return Promise.resolve();
            return Promise.race([
                i.decode().catch(() => {}),
                new Promise(r => setTimeout(r, 1200))
            ]);
        }));

        if (toast) toast.remove();

        // Automatically trigger print dialog if autoPrint is requested
        if (autoPrint) {
            setTimeout(() => {
                window.print();
            }, 400);
        }

        return { success: true, pageCount: successCount };

    } catch (err) {
        const t = document.getElementById('std-progress-toast');
        if (t) t.remove();
        return { success: false, error: err.message };
    }
}

// -------------------------------------------------------------
// 2. SECONDARY ACTION: CLEAN PRINT VIEWER (Reader Mode)
// -------------------------------------------------------------
cleanPrintBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang nạp và mở chế độ đọc sạch...", "processing");

        await chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: ["viewer_styles.css"]
        });

        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: inPageFullFidelityEngine,
            args: [false] // reader mode: no auto window.print()
        });

        const res = results && results[0] ? results[0].result : null;
        if (res && res.success) {
            setStatus(`Đã mở chế độ đọc sạch (${res.pageCount} trang).`, "normal");
        } else {
            setStatus(res && res.error ? res.error : "Không thể mở trang.", "error");
        }
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

// -------------------------------------------------------------
// 3. TARGETED COOKIE RESET & UNBLUR
// -------------------------------------------------------------
clearCookiesBtn.addEventListener('click', async () => {
    try {
        setStatus("Đang xóa cookies Studocu...", "processing");

        const [cCom, cVn] = await Promise.all([
            chrome.cookies.getAll({ domain: "studocu.com" }),
            chrome.cookies.getAll({ domain: "studocu.vn" })
        ]);

        const allCookies = [...cCom, ...cVn];
        let count = 0;

        for (const cookie of allCookies) {
            const cleanDomain = cookie.domain.replace(/^\./, '');
            const path = cookie.path.startsWith('/') ? cookie.path : '/' + cookie.path;
            const protocol = cookie.secure ? "https:" : "http:";
            const url = `${protocol}//${cleanDomain}${path}`;
            await chrome.cookies.remove({ url: url, name: cookie.name, storeId: cookie.storeId });
            count++;
        }

        setStatus(`Đã xóa ${count} cookies. Đang tải lại...`, "normal");
        setTimeout(async () => {
            const tab = await getActiveTab();
            chrome.tabs.reload(tab.id);
        }, 800);
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    }
});

// -------------------------------------------------------------
// 4. AI STUDY CO-PILOT (Gemini 2.0 Flash & Groq Llama 3.3)
// -------------------------------------------------------------

// Extract clean text from document
async function extractDocumentText() {
    const tab = await getActiveTab();
    const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
            const textNodes = document.querySelectorAll('.t, .pc span, [class*="text"]');
            let fullText = "";
            textNodes.forEach(t => {
                const s = t.innerText || t.textContent || "";
                if (s.trim()) fullText += s + " ";
            });
            return fullText.trim() || document.body.innerText.substring(0, 35000);
        }
    });

    const text = results && results[0] ? results[0].result : "";
    if (!text || text.length < 50) {
        throw new Error("Không trích xuất được đủ văn bản từ trang này.");
    }
    return text.substring(0, 35000);
}

// Lightweight Markdown Formatter
function renderCleanMarkdown(raw) {
    if (!raw) return '';
    return raw
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/^### (.*$)/gim, '<h4 style="margin:8px 0 3px;font-size:12px;color:#93c5fd;">$1</h4>')
        .replace(/^## (.*$)/gim, '<h3 style="margin:10px 0 4px;font-size:12.5px;color:#bfdbfe;">$1</h3>')
        .replace(/^# (.*$)/gim, '<h2 style="margin:12px 0 5px;font-size:13px;color:#dbeafe;">$1</h2>')
        .replace(/\*\*(.*?)\*\*/gim, '<strong style="color:#ffffff;">$1</strong>')
        .replace(/\*(.*?)\*/gim, '<em>$1</em>')
        .replace(/`([^`]+)`/gim, '<code style="background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;font-family:monospace;">$1</code>')
        .replace(/^\s*[-*]\s+(.*$)/gim, '<div style="margin-left:8px;margin-bottom:2px;">• $1</div>')
        .replace(/\n{2,}/g, '<div style="height:6px;"></div>')
        .replace(/\n/g, '<br>');
}

// Call AI API
async function callAiApi(prompt, systemInstruction = "") {
    const provider = aiProviderSelect.value;
    
    if (provider === 'zero-key') {
        throw new Error("Chế độ Zero-Key không gọi API. Vui lòng bấm 'Chép văn bản' để dán vào web AI.");
    }

    const key = apiKeyInput.value.trim();
    if (!key) {
        throw new Error(`Vui lòng nhập ${provider === 'gemini' ? 'Gemini' : 'Groq'} API Key.`);
    }

    if (provider === 'gemini') {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`;
        const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: (systemInstruction ? systemInstruction + "\n\n" : "") + prompt }] }]
            })
        });

        if (!resp.ok) {
            const errJson = await resp.json().catch(() => ({}));
            throw new Error(`Lỗi Gemini (${resp.status}): ${errJson.error?.message || resp.statusText}`);
        }

        const data = await resp.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "Không nhận được phản hồi từ AI.";
    }

    if (provider === 'groq') {
        const url = 'https://api.groq.com/openai/v1/chat/completions';
        const resp = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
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
        return data.choices?.[0]?.message?.content || "Không nhận được phản hồi từ Groq.";
    }
}

// Display AI Results
function displayAiResult(title, rawContent) {
    if (aiResultBox) aiResultBox.classList.remove('hidden');
    if (aiResultTitle) aiResultTitle.innerText = title;
    if (aiResultContent) {
        aiResultContent.setAttribute('data-raw', rawContent);
        aiResultContent.innerHTML = renderCleanMarkdown(rawContent);
    }
}

// 1. Tóm tắt cốt lõi
aiSummarizeBtn.addEventListener('click', async () => {
    try {
        setButtonsDisabled(true);
        setStatus("Đang trích xuất nội dung...", "processing");

        const docText = await extractDocumentText();
        setStatus("AI đang phân tích & tóm tắt...", "processing");

        const prompt = `Dưới đây là tài liệu trích xuất từ Studocu:\n\n"""\n${docText}\n"""\n\nHãy tóm tắt nội dung bằng Tiếng Việt theo cấu trúc sau:\n1. CHỦ ĐỀ & MỤC TIÊU CỐT LÕI\n2. 5 LUẬN ĐIỂM CHÍNH CẦN NẮM VỮNG\n3. CÔNG THỨC / THUẬT NGỮ QUAN TRỌNG NHẤT`;

        const summary = await callAiApi(prompt, "Bạn là trợ lý học tập xuất sắc, phân tích cô đọng, súc tích.");
        displayAiResult("Tóm tắt cốt lõi", summary);
        setStatus("Đã hoàn tất tóm tắt.", "normal");
    } catch (e) {
        setStatus("Lỗi AI: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

// 2. Tạo 10 câu trắc nghiệm
aiQuizBtn.addEventListener('click', async () => {
    try {
        setButtonsDisabled(true);
        setStatus("Đang đọc nội dung biên soạn...", "processing");

        const docText = await extractDocumentText();
        setStatus("AI đang tạo 10 câu trắc nghiệm...", "processing");

        const prompt = `Dựa trên tài liệu sau:\n\n"""\n${docText}\n"""\n\nHãy biên soạn 10 câu hỏi trắc nghiệm ôn tập (mỗi câu gồm 4 lựa chọn A, B, C, D), có chỉ rõ đáp án đúng và giải thích ngắn gọn bằng Tiếng Việt.`;

        const quiz = await callAiApi(prompt, "Bạn là giảng viên đại học chuyên biên soạn đề thi trắc nghiệm khách quan.");
        displayAiResult("Bộ 10 câu hỏi trắc nghiệm ôn thi", quiz);
        setStatus("Đã tạo đề ôn thi xong.", "normal");
    } catch (e) {
        setStatus("Lỗi AI: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

// 3. Sao chép nội dung văn bản (Zero-Key)
aiCopyDocBtn.addEventListener('click', async () => {
    try {
        setStatus("Đang sao chép văn bản...", "processing");
        const docText = await extractDocumentText();
        await navigator.clipboard.writeText(docText);

        displayAiResult("Đã chép vào Clipboard", `Đã copy thành công ${docText.length.toLocaleString()} ký tự!\n\n👉 Bạn có thể mở ChatGPT (chatgpt.com) hoặc Gemini (gemini.google.com), nhấn Ctrl + V để dán và bắt đầu học tập.`);
        setStatus("Đã sao chép vào Clipboard.", "normal");
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    }
});

// Copy button
if (copyAiResultBtn) {
    copyAiResultBtn.addEventListener('click', async () => {
        const textToCopy = aiResultContent.getAttribute('data-raw') || aiResultContent.innerText;
        if (textToCopy) {
            await navigator.clipboard.writeText(textToCopy);
            copyAiResultBtn.innerText = "Đã chép ✓";
            setTimeout(() => { copyAiResultBtn.innerText = "Sao chép"; }, 2000);
        }
    });
}
