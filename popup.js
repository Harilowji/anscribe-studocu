// Studocu Cleaner Pro v2.0 - Core Engine
// Developed by Harilowji

// DOM Elements
const statusText = document.getElementById('status-text');
const statusBar = document.getElementById('status');
const progressContainer = document.getElementById('progress-container');
const progressLabel = document.getElementById('progress-label');
const progressPercent = document.getElementById('progress-percent');
const progressBar = document.getElementById('progress-bar');

const directDownloadBtn = document.getElementById('directDownloadBtn');
const cleanPrintBtn = document.getElementById('cleanPrintBtn');
const clearCookiesBtn = document.getElementById('clearCookiesBtn');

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

// Convert image buffer/blob to JPEG bytes via Offscreen Canvas in Extension context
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
// 1. DIRECT PDF DOWNLOAD (Auto-Scroller + Extension PDF Engine)
// -------------------------------------------------------------
directDownloadBtn.addEventListener('click', async () => {
    try {
        const tab = await getActiveTab();
        setButtonsDisabled(true);
        setStatus("Đang quét tài liệu & nạp các trang...", "processing");
        showProgress("Bắt đầu cuộn nạp trang...", 5);

        // Step 1: Run in-page scraper to lazy-load and collect image sources
        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: inPageScraperRunner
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

        // Step 2: Assemble PDF using PDFLib inside Extension Context
        if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) {
            throw new Error("Thư viện PDF-Lib chưa sẵn sàng.");
        }

        const pdfDoc = await PDFLib.PDFDocument.create();
        let successCount = 0;

        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];
            const pageNum = i + 1;
            const progress = 35 + Math.round((pageNum / pages.length) * 55);
            showProgress(`Đang xử lý trang ${pageNum}/${pages.length}...`, progress);

            try {
                // Fetch image directly in extension context (no CORS restrictions with host_permissions)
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
                    // WebP or other formats: convert via canvas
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

        // Trigger download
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
        setStatus(`Thành công! Đã xuất file PDF (${successCount}/${pages.length} trang).`, "normal");
        setTimeout(hideProgress, 4000);

    } catch (e) {
        setStatus("Lỗi: " + e.message, "error");
        hideProgress();
    } finally {
        setButtonsDisabled(false);
    }
});

// In-Page Scraper: Auto-scrolls smoothly and extracts high-res image sources
async function inPageScraperRunner() {
    try {
        const title = (document.title || "Studocu_Document")
            .replace(/[\/\\:*?"<>|]/g, "_")
            .replace(/\s+/g, " ")
            .trim();

        // 1. Auto-scroll with human-like jittering to trigger lazy-load
        const scrollContainer = document.querySelector('#viewer-wrapper') || document.documentElement || document.body;
        let lastHeight = 0;
        let noChangeCount = 0;

        for (let i = 0; i < 40; i++) {
            const currentHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
            const randomStep = 550 + Math.floor(Math.random() * 200);
            window.scrollBy(0, randomStep);

            if (currentHeight === lastHeight) {
                noChangeCount++;
                if (noChangeCount >= 4) break; // Reached bottom
            } else {
                noChangeCount = 0;
            }

            lastHeight = currentHeight;
            const randomDelay = 130 + Math.floor(Math.random() * 100);
            await new Promise(r => setTimeout(r, randomDelay));
        }

        window.scrollTo(0, 0);
        await new Promise(r => setTimeout(r, 400));

        // 2. Scan all page containers
        let pageNodes = Array.from(document.querySelectorAll('div[data-page-index]'));
        if (pageNodes.length === 0) {
            pageNodes = Array.from(document.querySelectorAll('.pf, .page'));
        }

        if (pageNodes.length === 0) {
            return { success: false, error: "Không tìm thấy trang tài liệu nào trên trang này." };
        }

        // 3. Extract image metadata
        const pages = [];
        pageNodes.forEach((node, index) => {
            const img = node.querySelector('img.bi') || node.querySelector('img');
            if (!img || !img.src) return;

            let cleanSrc = img.src;
            // Attempt to unblur CDN URLs if blur path exists
            if (cleanSrc.includes('/blurred/')) {
                cleanSrc = cleanSrc.replace('/blurred/', '/');
            }

            const width = img.naturalWidth || node.clientWidth || 800;
            const height = img.naturalHeight || node.clientHeight || 1130;

            pages.push({
                index: index + 1,
                src: cleanSrc,
                width: width,
                height: height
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

    // Floating toolbar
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

    // Clean Container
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

    // Wait for cloned images to decode to prevent blank print pages
    const imgs = Array.from(viewerContainer.querySelectorAll('img'));
    await Promise.all(imgs.map(i => i.decode().catch(() => {})));

    setTimeout(() => {
        window.print();
    }, 400);
}

// -------------------------------------------------------------
// 3. TARGETED COOKIE CLEANER & UNBLUR
// -------------------------------------------------------------
clearCookiesBtn.addEventListener('click', async () => {
    try {
        setStatus("Đang quét và xóa cookies Studocu...", "processing");

        // Target only Studocu domains to prevent permission errors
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
