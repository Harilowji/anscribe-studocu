// Studocu Cleaner Pro v2.1 - Core Engine & AI Study Co-Pilot
// Developed by Harilowji

// --- DOM Elements ---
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
        hint: 'Lấy Gemini Key Miễn Phí ↗',
        placeholder: 'Dán Gemini API Key (AIzaSy...)',
        storageKey: 'gemini_api_key'
    },
    'groq': {
        url: 'https://console.groq.com/keys',
        hint: 'Lấy Groq Key Miễn Phí ↗',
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
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        const targetPanel = document.getElementById(targetId);
        if (targetPanel) targetPanel.classList.add('active');
    });
});

// Load saved settings & API keys
chrome.storage.local.get(['ai_provider', 'gemini_api_key', 'groq_api_key', 'searchable_pdf'], (data) => {
    if (data.searchable_pdf !== undefined && searchableToggle) {
        searchableToggle.checked = data.searchable_pdf;
    }
    if (data.ai_provider && aiProviderSelect) {
        aiProviderSelect.value = data.ai_provider;
    }
    updateAiProviderUI();
});

if (searchableToggle) {
    searchableToggle.addEventListener('change', () => {
        chrome.storage.local.set({ 'searchable_pdf': searchableToggle.checked });
    });
}

// AI Provider Change Listener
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
    if (directDownloadBtn) directDownloadBtn.disabled = disabled;
    if (cleanPrintBtn) cleanPrintBtn.disabled = disabled;
    if (clearCookiesBtn) clearCookiesBtn.disabled = disabled;
    if (aiSummarizeBtn) aiSummarizeBtn.disabled = disabled;
    if (aiQuizBtn) aiQuizBtn.disabled = disabled;
    if (aiCopyDocBtn) aiCopyDocBtn.disabled = disabled;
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

// Convert image blob to JPEG bytes via Offscreen Canvas
async function convertBlobToJpgBytes(blob, naturalWidth, naturalHeight) {
    const imgBitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = naturalWidth || imgBitmap.width;
    canvas.height = naturalHeight || imgBitmap.height;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imgBitmap, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const base64 = dataUrl.split(',')[1];
    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

// -------------------------------------------------------------
// 1. DIRECT PDF DOWNLOAD (Auto-Scroller + Searchable Text Layer)
// -------------------------------------------------------------
directDownloadBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang quét tài liệu & nạp các trang...", "processing");
        showProgress("Bắt đầu cuộn nạp trang...", 5);

        const isSearchable = searchableToggle ? searchableToggle.checked : true;

        // Step 1: Scrape in page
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

        setStatus(`Tìm thấy ${pages.length} trang. Đang tải và ghép PDF...`, "processing");
        showProgress("Khởi tạo file PDF...", 35);

        // Step 2: Assemble PDF using PDFLib
        if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) {
            throw new Error("Thư viện PDF-Lib chưa sẵn sàng.");
        }

        const pdfDoc = await PDFLib.PDFDocument.create();
        const font = await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica);
        let successCount = 0;

        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];
            const pageNum = i + 1;
            const progress = 35 + Math.round((pageNum / pages.length) * 55);
            showProgress(`Đang xử lý trang ${pageNum}/${pages.length}...`, progress);

            try {
                const response = await fetch(page.src);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                
                const blob = await response.blob();
                const naturalWidth = page.width || 800;
                const naturalHeight = page.height || 1130;

                let embeddedImage;
                if (blob.type === 'image/jpeg' || page.src.toLowerCase().endsWith('.jpg') || page.src.toLowerCase().endsWith('.jpeg')) {
                    const buffer = await blob.arrayBuffer();
                    embeddedImage = await pdfDoc.embedJpg(buffer).catch(async () => {
                        const jpgBytes = await convertBlobToJpgBytes(blob, naturalWidth, naturalHeight);
                        return pdfDoc.embedJpg(jpgBytes);
                    });
                } else if (blob.type === 'image/png' || page.src.toLowerCase().endsWith('.png')) {
                    const buffer = await blob.arrayBuffer();
                    embeddedImage = await pdfDoc.embedPng(buffer).catch(async () => {
                        const jpgBytes = await convertBlobToJpgBytes(blob, naturalWidth, naturalHeight);
                        return pdfDoc.embedJpg(jpgBytes);
                    });
                } else {
                    const jpgBytes = await convertBlobToJpgBytes(blob, naturalWidth, naturalHeight);
                    embeddedImage = await pdfDoc.embedJpg(jpgBytes);
                }

                const pdfPage = pdfDoc.addPage([naturalWidth, naturalHeight]);
                pdfPage.drawImage(embeddedImage, {
                    x: 0,
                    y: 0,
                    width: naturalWidth,
                    height: naturalHeight
                });

                // Embed Searchable Invisible Text Layer if available
                if (isSearchable && page.textLines && page.textLines.length > 0) {
                    for (const line of page.textLines) {
                        try {
                            const cleanText = line.text.replace(/[\u0000-\u001F\u007F-\u009F]/g, " ").trim();
                            if (!cleanText) continue;
                            const fontSize = Math.max(8, Math.min(24, line.size || 12));
                            const yCoord = Math.max(0, naturalHeight - line.y);

                            pdfPage.drawText(cleanText, {
                                x: Math.max(0, line.x),
                                y: yCoord,
                                size: fontSize,
                                font: font,
                                opacity: 0.001 // Invisible text for searchability (Ctrl+F & copy)
                            });
                        } catch (textErr) {
                            // Silently ignore rare font glyph encoding errors
                        }
                    }
                }

                successCount++;
            } catch (err) {
                console.warn(`Bỏ qua trang ${pageNum} do lỗi tải:`, err);
            }
        }

        if (successCount === 0) {
            throw new Error("Không thể tải về bất kỳ ảnh trang nào.");
        }

        showProgress("Đang xuất file...", 95);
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

        showProgress("Tải hoàn tất!", 100);
        setStatus(`Thành công! Đã xuất PDF (${successCount}/${pages.length} trang).`, "normal");
        setTimeout(hideProgress, 4000);

    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
        hideProgress();
    } finally {
        setButtonsDisabled(false);
    }
});

// In-Page Scraper Runner
async function inPageScraperRunner(isSearchable) {
    try {
        const title = (document.title || "Studocu_Document")
            .replace(/[\/\\:*?"<>|]/g, "_")
            .replace(/\s+/g, " ")
            .trim();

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

        // 2. Scan page elements
        let pageNodes = Array.from(document.querySelectorAll('div[data-page-index]'));
        if (pageNodes.length === 0) {
            pageNodes = Array.from(document.querySelectorAll('.pf, .page'));
        }

        if (pageNodes.length === 0) {
            return { success: false, error: "Không tìm thấy trang tài liệu nào trên trang này." };
        }

        // 3. Extract metadata & text layer
        const pages = [];
        pageNodes.forEach((node, index) => {
            const img = node.querySelector('img.bi') || node.querySelector('img');
            if (!img || !img.src) return;

            let cleanSrc = img.src;
            if (cleanSrc.includes('/blurred/')) {
                cleanSrc = cleanSrc.replace('/blurred/', '/');
            }

            const width = img.naturalWidth || node.clientWidth || 800;
            const height = img.naturalHeight || node.clientHeight || 1130;

            const textLines = [];
            if (isSearchable) {
                const textNodes = node.querySelectorAll('.t, .pc span');
                textNodes.forEach(t => {
                    const str = t.innerText || t.textContent || '';
                    if (str.trim().length > 0) {
                        const rect = t.getBoundingClientRect();
                        const nodeRect = node.getBoundingClientRect();
                        textLines.push({
                            text: str,
                            x: Math.max(0, rect.left - nodeRect.left),
                            y: Math.max(0, rect.top - nodeRect.top),
                            size: parseFloat(window.getComputedStyle(t).fontSize) || 12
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
        });

        if (pages.length === 0) {
            return { success: false, error: "Tài liệu chưa tải xong ảnh hoặc bị bảo vệ đặc biệt." };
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
// 2. ENHANCED CLEAN PRINT VIEWER
// -------------------------------------------------------------
cleanPrintBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang thiết lập chế độ in sạch...", "processing");

        await chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: ["viewer_styles.css"]
        });

        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: runEnhancedCleanViewer
        });

        setStatus("Đã mở chế độ in sạch.", "normal");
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

    const toolbar = document.createElement('div');
    toolbar.id = 'std-control-bar';
    toolbar.innerHTML = `
        <button id="std-print-trigger">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
            In / Lưu PDF
        </button>
        <button id="std-close-trigger" class="btn-close">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            Thoát chế độ sạch
        </button>
    `;
    document.body.appendChild(toolbar);

    document.getElementById('std-print-trigger').onclick = () => window.print();
    document.getElementById('std-close-trigger').onclick = () => {
        document.body.classList.remove('clean-mode-active');
        const v = document.getElementById('clean-viewer-container');
        if (v) v.remove();
        toolbar.remove();
    };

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
// 3. TARGETED COOKIE CLEANER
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

        setStatus(`Đã xóa ${count} cookies! Đang tải lại trang...`, "normal");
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

// Extract raw text from active document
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
            return fullText.trim() || document.body.innerText.substring(0, 8000);
        }
    });

    const text = results && results[0] ? results[0].result : "";
    if (!text || text.length < 50) {
        throw new Error("Không trích xuất được đủ văn bản từ trang này.");
    }
    return text;
}

// Call AI Model (Gemini / Groq)
async function callAiApi(prompt, systemInstruction = "") {
    const provider = aiProviderSelect.value;
    const config = PROVIDER_CONFIG[provider];
    
    if (provider === 'zero-key') {
        throw new Error("Chế độ Zero-Key không hỗ trợ gọi API trực tiếp. Vui lòng bấm 'Copy Văn Bản' để dán vào web AI.");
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
function displayAiResult(title, content) {
    if (aiResultBox) aiResultBox.classList.remove('hidden');
    if (aiResultTitle) aiResultTitle.innerText = title;
    if (aiResultContent) aiResultContent.innerText = content;
}

// 1. Tóm tắt 5 phút
aiSummarizeBtn.addEventListener('click', async () => {
    try {
        setButtonsDisabled(true);
        setStatus("Đang đọc nội dung tài liệu...", "processing");

        const docText = await extractDocumentText();
        setStatus("AI đang tóm tắt tài liệu...", "processing");

        const prompt = `Dưới đây là nội dung tài liệu học tập trích xuất từ Studocu:\n\n"""\n${docText.substring(0, 10000)}\n"""\n\nHãy tóm tắt nội dung tài liệu trên theo cấu trúc sau bằng Tiếng Việt:\n1. CHỦ ĐỀ CHÍNH & MỤC TIÊU HỌC TẬP\n2. 5 Ý CỐT LÕI QUAN TRỌNG NHẤT\n3. CÁC THUẬT NGỮ HOẶC CÔNG THỨC QUAN TRỌNG CẦN NHỚ`;

        const summary = await callAiApi(prompt, "Bạn là trợ lý học tập xuất sắc, phân tích tài liệu cô đọng, dễ hiểu.");
        displayAiResult("Tóm Tắt Cốt Lõi 5 Phút", summary);
        setStatus("Đã hoàn tất tóm tắt!", "normal");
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
        setStatus("Đang đọc tài liệu để tạo quiz...", "processing");

        const docText = await extractDocumentText();
        setStatus("AI đang tạo 10 câu trắc nghiệm...", "processing");

        const prompt = `Dựa trên nội dung tài liệu sau:\n\n"""\n${docText.substring(0, 10000)}\n"""\n\nHãy tạo 10 câu hỏi trắc nghiệm ôn thi (mỗi câu có 4 đáp án A, B, C, D), có đáp án đúng và lời giải thích ngắn gọn bằng Tiếng Việt.`;

        const quiz = await callAiApi(prompt, "Bạn là giảng viên đại học chuyên biên soạn đề thi trắc nghiệm khách quan.");
        displayAiResult("Ngân Hàng 10 Câu Quiz Ôn Tập", quiz);
        setStatus("Đã tạo xong bộ câu hỏi quiz!", "normal");
    } catch (e) {
        setStatus("Lỗi AI: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

// 3. Sao chép văn bản (Zero-Key)
aiCopyDocBtn.addEventListener('click', async () => {
    try {
        setStatus("Đang trích xuất văn bản tài liệu...", "processing");
        const docText = await extractDocumentText();
        await navigator.clipboard.writeText(docText);

        displayAiResult("Đã Sao Chép Văn Bản Vào Clipboard", `Đã copy thành công ${docText.length} ký tự!\n\n👉 Bạn hãy mở ChatGPT (chatgpt.com) hoặc Gemini Web (gemini.google.com), nhấn Ctrl + V để dán và yêu cầu AI giải đáp hoặc làm bài tập.`);
        setStatus("Đã sao chép văn bản vào Clipboard!", "normal");
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    }
});

// Copy Result Button
if (copyAiResultBtn) {
    copyAiResultBtn.addEventListener('click', async () => {
        if (aiResultContent && aiResultContent.innerText) {
            await navigator.clipboard.writeText(aiResultContent.innerText);
            copyAiResultBtn.innerText = "Đã chép ✓";
            setTimeout(() => { copyAiResultBtn.innerText = "Sao chép"; }, 2000);
        }
    });
}
