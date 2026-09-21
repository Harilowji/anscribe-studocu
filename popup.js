// Studocu Cleaner Pro v2.1 (Optimized Engine)
// High-Performance Parallel Downloader & AI Study Co-Pilot
// Developed by Harilowji

// --- DOM References ---
const statusText = document.getElementById('status-text');
const statusBar = document.getElementById('status');
const progressContainer = document.getElementById('progress-container');
const progressLabel = document.getElementById('progress-label');
const progressPercent = document.getElementById('progress-percent');
const progressBar = document.getElementById('progress-bar');

// Downloader Elements
const directDownloadBtn = document.getElementById('directDownloadBtn');
const cleanPrintBtn = document.getElementById('cleanPrintBtn');
const clearCookiesBtn = document.getElementById('clearCookiesBtn');
const searchableToggle = document.getElementById('searchableToggle');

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

// Provider Metadata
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

// --- Initialization & State Persistence ---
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
chrome.storage.local.get(['ai_provider', 'gemini_api_key', 'groq_api_key', 'searchable_pdf', 'last_active_tab', 'app_theme'], (data) => {
    applyTheme(data.app_theme || 'emerald');

    if (data.searchable_pdf !== undefined && searchableToggle) {
        searchableToggle.checked = data.searchable_pdf;
    }
    if (data.ai_provider && aiProviderSelect) {
        aiProviderSelect.value = data.ai_provider;
    }
    if (data.last_active_tab) {
        const tabBtn = document.querySelector(`.tab-btn[data-tab="${data.last_active_tab}"]`);
        if (tabBtn) tabBtn.click();
    }
    updateAiProviderUI();
});

if (searchableToggle) {
    searchableToggle.addEventListener('change', () => {
        chrome.storage.local.set({ 'searchable_pdf': searchableToggle.checked });
    });
}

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

// Convert image blob to JPEG bytes with GPU & Canvas memory cleanup
async function convertBlobToJpgBytes(blob, naturalWidth, naturalHeight) {
    const imgBitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = naturalWidth || imgBitmap.width;
    canvas.height = naturalHeight || imgBitmap.height;

    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imgBitmap, 0, 0, canvas.width, canvas.height);

    imgBitmap.close(); // Immediate GPU memory release

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    canvas.width = 0; // Release backing store memory
    canvas.height = 0;

    const base64 = dataUrl.split(',')[1];
    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

// Normalize Vietnamese and non-ASCII text for safe embedding in PDF WinAnsi standard font
function toSafeAsciiText(str) {
    if (!str) return '';
    return str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, m => m === 'đ' ? 'd' : 'D')
        .replace(/[^\x20-\x7E]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// Concurrency-limited asset fetcher (downloads 4 pages in parallel with retry)
async function fetchPageAssetsInParallel(pages, concurrency = 4, onProgress) {
    const fetchedResults = new Array(pages.length);
    let completed = 0;

    for (let i = 0; i < pages.length; i += concurrency) {
        const batch = pages.slice(i, i + concurrency);
        await Promise.all(batch.map(async (page, batchIndex) => {
            const index = i + batchIndex;
            let blob = null;

            // Attempt fetch with 1 automatic retry on failure
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const response = await fetch(page.src);
                    if (response.ok) {
                        blob = await response.blob();
                        break;
                    }
                } catch (err) {
                    if (attempt === 0) await new Promise(r => setTimeout(r, 300));
                }
            }

            if (blob) {
                fetchedResults[index] = { ...page, blob };
            } else {
                console.warn(`Không thể tải ảnh trang ${index + 1}`);
                fetchedResults[index] = null;
            }

            completed++;
            if (onProgress) onProgress(completed, pages.length);
        }));
    }

    return fetchedResults;
}

// -------------------------------------------------------------
// 1. HIGH-SPEED DIRECT PDF DOWNLOAD (Parallel + Searchable)
// -------------------------------------------------------------
directDownloadBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang quét và nạp các trang tài liệu...", "processing");
        showProgress("Tự động cuộn nạp trang...", 5);

        const isSearchable = searchableToggle ? searchableToggle.checked : true;

        // Step 1: Scrape in-page
        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: inPageScraperRunner,
            args: [isSearchable]
        });

        const res = results && results[0] ? results[0].result : null;
        if (!res || !res.success) {
            throw new Error(res && res.error ? res.error : "Không thể quét được trang tài liệu.");
        }

        const { title, pages } = res;
        if (!pages || pages.length === 0) {
            throw new Error("Không tìm thấy hình ảnh trang nào.");
        }

        setStatus(`Tìm thấy ${pages.length} trang. Đang tải song song...`, "processing");
        showProgress("Bắt đầu tải các trang...", 25);

        // Step 2: Parallel Fetch (4x speed boost)
        const assets = await fetchPageAssetsInParallel(pages, 4, (done, total) => {
            const progress = 25 + Math.round((done / total) * 45);
            showProgress(`Đang tải trang ${done}/${total}...`, progress);
        });

        setStatus("Đang đóng gói cấu trúc PDF...", "processing");
        showProgress("Khởi tạo file PDF...", 75);

        // Step 3: PDF Document Assembly
        if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) {
            throw new Error("Thư viện PDF-Lib chưa sẵn sàng.");
        }

        const pdfDoc = await PDFLib.PDFDocument.create();
        const font = isSearchable ? await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica) : null;
        let successCount = 0;

        for (let i = 0; i < assets.length; i++) {
            const item = assets[i];
            if (!item || !item.blob) continue;

            const pageNum = i + 1;
            const progress = 75 + Math.round((pageNum / assets.length) * 20);
            showProgress(`Ghép trang ${pageNum}/${assets.length}...`, progress);

            try {
                const naturalWidth = item.width || 800;
                const naturalHeight = item.height || 1130;
                let embeddedImage;

                if (item.blob.type === 'image/jpeg' || item.src.toLowerCase().endsWith('.jpg') || item.src.toLowerCase().endsWith('.jpeg')) {
                    const buffer = await item.blob.arrayBuffer();
                    embeddedImage = await pdfDoc.embedJpg(buffer).catch(async () => {
                        const jpgBytes = await convertBlobToJpgBytes(item.blob, naturalWidth, naturalHeight);
                        return pdfDoc.embedJpg(jpgBytes);
                    });
                } else if (item.blob.type === 'image/png' || item.src.toLowerCase().endsWith('.png')) {
                    const buffer = await item.blob.arrayBuffer();
                    embeddedImage = await pdfDoc.embedPng(buffer).catch(async () => {
                        const jpgBytes = await convertBlobToJpgBytes(item.blob, naturalWidth, naturalHeight);
                        return pdfDoc.embedJpg(jpgBytes);
                    });
                } else {
                    const jpgBytes = await convertBlobToJpgBytes(item.blob, naturalWidth, naturalHeight);
                    embeddedImage = await pdfDoc.embedJpg(jpgBytes);
                }

                const pdfPage = pdfDoc.addPage([naturalWidth, naturalHeight]);
                pdfPage.drawImage(embeddedImage, {
                    x: 0,
                    y: 0,
                    width: naturalWidth,
                    height: naturalHeight
                });

                // Embed Invisible Searchable Text Layer (Safe normalized ASCII to avoid WinAnsi crashes)
                if (isSearchable && font && item.textLines && item.textLines.length > 0) {
                    for (const line of item.textLines) {
                        const safeText = toSafeAsciiText(line.text);
                        if (!safeText) continue;
                        const fontSize = Math.max(8, Math.min(24, line.size || 12));
                        const yCoord = Math.max(0, naturalHeight - line.y - fontSize);

                        pdfPage.drawText(safeText, {
                            x: Math.max(0, line.x),
                            y: yCoord,
                            size: fontSize,
                            font: font,
                            opacity: 0.001
                        });
                    }
                }

                successCount++;
            } catch (err) {
                console.warn(`Lỗi ghép trang ${pageNum}:`, err);
            }
        }

        if (successCount === 0) {
            throw new Error("Không thể tạo trang PDF nào.");
        }

        showProgress("Lưu tệp PDF...", 98);
        const pdfBytes = await pdfDoc.save();
        const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
        const downloadUrl = URL.createObjectURL(pdfBlob);
        const filename = `${title}.pdf`;

        if (chrome.downloads && chrome.downloads.download) {
            await chrome.downloads.download({
                url: downloadUrl,
                filename: filename,
                saveAs: false
            });
        } else {
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(downloadUrl);
            }, 10000);
        }

        showProgress("Hoàn tất!", 100);
        setStatus(`Thành công! Đã xuất ${successCount}/${pages.length} trang.`, "normal");
        setTimeout(hideProgress, 3500);

    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
        hideProgress();
    } finally {
        setButtonsDisabled(false);
    }
});

// Robust in-page scraper handling images, CSS backgrounds, and SVGs
async function inPageScraperRunner(isSearchable) {
    try {
        const title = (document.title || "Studocu_Document")
            .replace(/\s*[-–|•]\s*Studocu.*$/i, '')
            .replace(/[\/\\:*?"<>|]/g, "_")
            .replace(/\s+/g, " ")
            .trim() || "Studocu_Document";

        // 1. Auto-scroll with human-like jittering
        let lastHeight = 0;
        let noChangeCount = 0;

        for (let i = 0; i < 40; i++) {
            const currentHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
            const randomStep = 550 + Math.floor(Math.random() * 200);
            window.scrollBy(0, randomStep);

            if (currentHeight === lastHeight) {
                noChangeCount++;
                if (noChangeCount >= 4) break;
            } else {
                noChangeCount = 0;
            }

            lastHeight = currentHeight;
            const randomDelay = 130 + Math.floor(Math.random() * 100);
            await new Promise(r => setTimeout(r, randomDelay));
        }

        window.scrollTo(0, 0);
        await new Promise(r => setTimeout(r, 400));

        // 2. Scan page containers
        let pageNodes = Array.from(document.querySelectorAll('div[data-page-index]'));
        if (pageNodes.length === 0) {
            pageNodes = Array.from(document.querySelectorAll('.pf, .page, #document-wrapper > div'));
        }

        if (pageNodes.length === 0) {
            return { success: false, error: "Không tìm thấy trang tài liệu nào trên trang này." };
        }

        // 3. Extract asset sources and text
        const pages = [];
        for (let index = 0; index < pageNodes.length; index++) {
            const node = pageNodes[index];
            let imgSrc = null;

            // Strategy A: Standard img tag
            const img = node.querySelector('img.bi, img[src*="cloudfront"], img[src*="studocu"], img');
            if (img && img.src && !img.src.startsWith('data:image/svg')) {
                imgSrc = img.src;
            }

            // Strategy B: CSS background-image
            if (!imgSrc) {
                const bgNode = node.querySelector('.bi, .bg, div[style*="background-image"]');
                if (bgNode) {
                    const bg = window.getComputedStyle(bgNode).backgroundImage;
                    const match = bg.match(/url\(["']?([^"']+)["']?\)/);
                    if (match && match[1]) imgSrc = match[1];
                }
            }

            if (!imgSrc) continue;

            // Attempt unblur on CloudFront URLs
            let cleanSrc = imgSrc;
            if (cleanSrc.includes('/blurred/')) {
                cleanSrc = cleanSrc.replace('/blurred/', '/');
            }

            const width = (img && img.naturalWidth) || node.clientWidth || 800;
            const height = (img && img.naturalHeight) || node.clientHeight || 1130;

            const textLines = [];
            if (isSearchable) {
                let textNodes = Array.from(node.querySelectorAll('.t'));
                if (textNodes.length === 0) {
                    textNodes = Array.from(node.querySelectorAll('.pc > div, .pf > div'));
                }

                const nodeRect = node.getBoundingClientRect();
                const scaleX = nodeRect.width > 0 ? (width / nodeRect.width) : 1;
                const scaleY = nodeRect.height > 0 ? (height / nodeRect.height) : 1;

                textNodes.forEach(t => {
                    const str = t.innerText || t.textContent || '';
                    if (str.trim().length > 0) {
                        const rect = t.getBoundingClientRect();
                        textLines.push({
                            text: str,
                            x: Math.max(0, (rect.left - nodeRect.left) * scaleX),
                            y: Math.max(0, (rect.top - nodeRect.top) * scaleY),
                            size: (parseFloat(window.getComputedStyle(t).fontSize) || 12) * scaleY
                        });
                    }
                });
            }

            pages.push({
                index: index + 1,
                src: cleanSrc,
                width: width,
                height: height,
                textLines: textLines
            });
        }

        if (pages.length === 0) {
            return { success: false, error: "Tài liệu chưa nạp xong ảnh hoặc bị bảo vệ đặc biệt." };
        }

        return {
            success: true,
            title: title,
            pages: pages
        };

    } catch (err) {
        return { success: false, error: err.message };
    }
}

// -------------------------------------------------------------
// 2. CLEAN VIEWER (With Keyboard Shortcuts ESC / P)
// -------------------------------------------------------------
cleanPrintBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang mở chế độ in sạch...", "processing");

        await chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: ["viewer_styles.css"]
        });

        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: runEnhancedCleanViewer
        });

        setStatus("Đã mở chế độ in sạch (Bấm ESC để thoát).", "normal");
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

async function runEnhancedCleanViewer() {
    const existingViewer = document.getElementById('clean-viewer-container');
    if (existingViewer) existingViewer.remove();
    const existingToolbar = document.getElementById('std-control-bar');
    if (existingToolbar) existingToolbar.remove();

    const pages = document.querySelectorAll('div[data-page-index], .pf');
    if (pages.length === 0) {
        alert("⚠️ Không tìm thấy trang nào.\nHãy cuộn chuột để trang nạp nội dung trước.");
        return;
    }

    document.body.classList.add('clean-mode-active');

    function closeCleanViewer() {
        document.body.classList.remove('clean-mode-active');
        const v = document.getElementById('clean-viewer-container');
        if (v) v.remove();
        const tb = document.getElementById('std-control-bar');
        if (tb) tb.remove();
        window.removeEventListener('keydown', handleKey);
    }

    function handleKey(e) {
        if (e.key === 'Escape') closeCleanViewer();
    }
    window.addEventListener('keydown', handleKey);

    const toolbar = document.createElement('div');
    toolbar.id = 'std-control-bar';
    toolbar.innerHTML = `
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

    const viewerContainer = document.createElement('div');
    viewerContainer.id = 'clean-viewer-container';

    pages.forEach((page, index) => {
        const pc = page.querySelector('.pc') || page;
        let width = 595.3;
        let height = 841.9;

        if (pc) {
            const pcStyle = window.getComputedStyle(pc);
            const pcW = parseFloat(pcStyle.width);
            const pcH = parseFloat(pcStyle.height);
            if (!isNaN(pcW) && pcW > 0 && !isNaN(pcH) && pcH > 0) {
                width = pcW;
                height = pcH;
            }
        }

        const newPage = document.createElement('div');
        newPage.className = 'std-page';
        newPage.id = `std-clean-page-${index + 1}`;
        newPage.style.width = width + 'px';
        newPage.style.height = height + 'px';

        const img = page.querySelector('img.bi') || page.querySelector('img');
        if (img) {
            const bgLayer = document.createElement('div');
            bgLayer.className = 'layer-bg';
            const imgClone = img.cloneNode(true);
            imgClone.style.cssText = 'width: 100%; height: 100%; object-fit: cover; object-position: top center';
            bgLayer.appendChild(imgClone);
            newPage.appendChild(bgLayer);
        }

        const originalPc = page.querySelector('.pc');
        if (originalPc) {
            const textLayer = document.createElement('div');
            textLayer.className = 'layer-text';
            const pcClone = originalPc.cloneNode(true);
            pcClone.querySelectorAll('img').forEach(i => i.remove());
            textLayer.appendChild(pcClone);
            newPage.appendChild(textLayer);
        }

        viewerContainer.appendChild(newPage);
    });

    document.body.appendChild(viewerContainer);

    const imgs = Array.from(viewerContainer.querySelectorAll('img'));
    await Promise.all(imgs.map(i => i.decode().catch(() => {})));

    setTimeout(() => {
        window.print();
    }, 400);
}

// -------------------------------------------------------------
// 3. TARGETED COOKIE RESET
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
// 4. AI STUDY CO-PILOT (Optimized Context Window & Markdown Renderer)
// -------------------------------------------------------------

// Extract up to 35,000 characters of clean text from document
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

// Lightweight Markdown Formatter for clean rendering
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

// Call AI Model (Gemini / Groq)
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

// Display AI Results with Markdown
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
