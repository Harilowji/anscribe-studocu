// UI Utilities
const statusText = document.getElementById('status-text');
const statusBar = document.getElementById('status');
const progressContainer = document.getElementById('progress-container');
const progressLabel = document.getElementById('progress-label');
const progressPercent = document.getElementById('progress-percent');
const progressBar = document.getElementById('progress-bar');

const directDownloadBtn = document.getElementById('directDownloadBtn');
const cleanPrintBtn = document.getElementById('cleanPrintBtn');
const clearCookiesBtn = document.getElementById('clearCookiesBtn');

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
    if (progressPercent) progressPercent.innerText = `${Math.round(percent)}%`;
    if (progressBar) progressBar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
}

function hideProgress() {
    if (progressContainer) progressContainer.classList.add('hidden');
}

function setButtonsDisabled(disabled) {
    if (directDownloadBtn) directDownloadBtn.disabled = disabled;
    if (cleanPrintBtn) cleanPrintBtn.disabled = disabled;
    if (clearCookiesBtn) clearCookiesBtn.disabled = disabled;
}

// Listen for progress messages from injected script
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'STUDOCU_PROGRESS') {
        showProgress(message.label || 'Đang xử lý...', message.percent || 0);
        setStatus(message.label || 'Đang xử lý...', 'processing');
    }
});

// Helper: Get active tab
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
// 1. DIRECT PDF DOWNLOAD (Auto-scroll + Image Extract + PDF-Lib)
// -------------------------------------------------------------
directDownloadBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang khởi tạo thư viện PDF...", "processing");
        showProgress("Khởi tạo bộ xử lý PDF...", 5);

        // Inject PDF-Lib
        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ["libs/pdf-lib.min.js"]
        });

        // Execute In-Page Downloader
        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: inPageDirectDownloadRunner
        });

        const res = results && results[0] ? results[0].result : null;
        if (res && res.success) {
            showProgress("Tải hoàn tất!", 100);
            setStatus(`Thành công! Đã tạo PDF (${res.pageCount} trang).`, "normal");
            setTimeout(hideProgress, 4000);
        } else {
            setStatus(res && res.error ? res.error : "Không thể tạo PDF.", "error");
            hideProgress();
        }
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
        hideProgress();
    } finally {
        setButtonsDisabled(false);
    }
});

// Runner executed in tab context for direct PDF download
async function inPageDirectDownloadRunner() {
    function sendProgress(label, percent) {
        chrome.runtime.sendMessage({
            type: 'STUDOCU_PROGRESS',
            label: label,
            percent: percent
        }).catch(() => {});
    }

    try {
        const docTitle = (document.title || "Studocu_Document")
            .replace(/[\/\\:*?"<>|]/g, "_")
            .replace(/\s+/g, " ")
            .trim();

        // 1. Auto-scroll to load all lazy-loaded pages
        sendProgress("Đang tự động cuộn nạp toàn bộ trang...", 10);
        
        let initialPages = document.querySelectorAll('div[data-page-index], .pf');
        let maxScrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
        let currentScroll = 0;
        const step = 650;
        
        while (currentScroll < maxScrollHeight) {
            window.scrollBy(0, step);
            currentScroll += step;
            await new Promise(r => setTimeout(r, 120));
            maxScrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
            const progress = 10 + Math.min(30, (currentScroll / maxScrollHeight) * 30);
            sendProgress("Đang nạp các trang tài liệu...", progress);
        }

        window.scrollTo(0, 0);
        await new Promise(r => setTimeout(r, 600));

        // 2. Identify all valid pages
        let pages = Array.from(document.querySelectorAll('div[data-page-index]'));
        if (pages.length === 0) {
            pages = Array.from(document.querySelectorAll('.pf'));
        }

        if (pages.length === 0) {
            return { success: false, error: "Không tìm thấy trang tài liệu nào trên trang này." };
        }

        sendProgress(`Tìm thấy ${pages.length} trang. Đang xử lý ảnh...`, 45);

        // 3. Initialize PDFDocument
        if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) {
            return { success: false, error: "Không thể nạp thư viện PDF-Lib." };
        }

        const pdfDoc = await PDFLib.PDFDocument.create();
        let processedPages = 0;

        for (let i = 0; i < pages.length; i++) {
            const pageEl = pages[i];
            const pageNum = i + 1;
            const progress = 45 + Math.round((pageNum / pages.length) * 45);
            sendProgress(`Đang xử lý trang ${pageNum}/${pages.length}...`, progress);

            // Find image element
            const img = pageEl.querySelector('img.bi') || pageEl.querySelector('img');
            if (!img || !img.src) {
                continue;
            }

            // Draw image to offscreen canvas to get clean JPEG bytes
            const canvas = document.createElement('canvas');
            const naturalWidth = img.naturalWidth || img.clientWidth || 800;
            const naturalHeight = img.naturalHeight || img.clientHeight || 1130;
            canvas.width = naturalWidth;
            canvas.height = naturalHeight;

            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, naturalWidth, naturalHeight);
            
            try {
                ctx.drawImage(img, 0, 0, naturalWidth, naturalHeight);
            } catch (err) {
                // If CORS fails on canvas drawImage, attempt fetch as blob
                const imgBlob = await fetch(img.src).then(r => r.blob());
                const imgBitmap = await createImageBitmap(imgBlob);
                ctx.drawImage(imgBitmap, 0, 0, naturalWidth, naturalHeight);
            }

            const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
            const base64Data = dataUrl.split(',')[1];
            const imageBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));

            const embeddedJpg = await pdfDoc.embedJpg(imageBytes);
            const pdfPage = pdfDoc.addPage([naturalWidth, naturalHeight]);
            pdfPage.drawImage(embeddedJpg, {
                x: 0,
                y: 0,
                width: naturalWidth,
                height: naturalHeight
            });

            processedPages++;
        }

        if (processedPages === 0) {
            return { success: false, error: "Không thể trích xuất ảnh trang nào." };
        }

        sendProgress("Đang đóng gói file PDF...", 95);

        // 4. Save and download PDF
        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const downloadUrl = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `${docTitle}.pdf`;
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(downloadUrl);
        }, 10000);

        sendProgress("Hoàn thành!", 100);
        return { success: true, pageCount: processedPages };

    } catch (err) {
        return { success: false, error: err.message };
    }
}

// -------------------------------------------------------------
// 2. CLEAN PRINT VIEWER (Enhanced with floating toolbar & escape)
// -------------------------------------------------------------
cleanPrintBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang thiết lập chế độ in sạch...", "processing");

        // Inject viewer styles
        await chrome.scripting.insertCSS({
            target: { tabId: tab.id },
            files: ["viewer_styles.css"]
        });

        // Run enhanced clean viewer
        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: runEnhancedCleanViewer
        });

        setStatus("Đã mở chế độ in sạch trên trang.", "normal");
    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
    } finally {
        setButtonsDisabled(false);
    }
});

function runEnhancedCleanViewer() {
    // Remove existing if already present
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

    // Create Floating Control Toolbar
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

    // Build clean viewer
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

        // Layer background image
        const img = page.querySelector('img.bi') || page.querySelector('img');
        if (img) {
            const bgLayer = document.createElement('div');
            bgLayer.className = 'layer-bg';
            const imgClone = img.cloneNode(true);
            imgClone.style.cssText = 'width: 100%; height: 100%; object-fit: cover; object-position: top center';
            bgLayer.appendChild(imgClone);
            newPage.appendChild(bgLayer);
        }

        // Layer text if present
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

    setTimeout(() => {
        window.print();
    }, 800);
}

// -------------------------------------------------------------
// 3. CLEAR COOKIES & UNBLUR
// -------------------------------------------------------------
clearCookiesBtn.addEventListener('click', async () => {
    try {
        setStatus("Đang xóa cookies Studocu...", "processing");
        const allCookies = await chrome.cookies.getAll({});
        let count = 0;
        
        for (const cookie of allCookies) {
            if (cookie.domain.includes('studocu')) {
                let cleanDomain = cookie.domain.startsWith('.') ? cookie.domain.substring(1) : cookie.domain;
                const protocol = cookie.secure ? "https:" : "http:";
                const url = `${protocol}//${cleanDomain}${cookie.path}`;
                await chrome.cookies.remove({ url: url, name: cookie.name, storeId: cookie.storeId });
                count++;
            }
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
