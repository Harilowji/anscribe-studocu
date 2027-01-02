/**
 * Full-Fidelity Vector PDF Engine for Studocu documents.
 *
 * CRITICAL: `inPageFullFidelityEngine` is serialized by `chrome.scripting.executeScript({ func })`.
 * It MUST stay completely self-contained with zero references to module-level imports or bindings.
 */

/**
 * Pure helper to compute inverse scale factor from CSS computed `transform`
 * (`matrix(a, b, c, d, tx, ty)` or `matrix3d(...)`).
 * Clamped to [1, 8]; falls back to `4` when `none` or unreadable.
 */
export function parseTransformScale(transformValue, fallback = 4) {
    if (typeof transformValue !== 'string') return fallback;
    const trimmed = transformValue.trim();
    if (!trimmed || trimmed === 'none') return fallback;

    const match = /^(matrix3d|matrix)\(\s*([^)]+)\s*\)$/i.exec(trimmed);
    if (!match) return fallback;

    const fnName = match[1].toLowerCase();
    const parts = match[2].split(',').map((s) => Number.parseFloat(s.trim()));
    const expectedLen = fnName === 'matrix3d' ? 16 : 6;
    if (parts.length !== expectedLen || parts.some((n) => !Number.isFinite(n))) {
        return fallback;
    }

    const a = parts[0];
    const scale = (a > 0.05 && a < 1) ? (1 / a) : fallback;
    return Math.min(8, Math.max(1, scale));
}

export async function inPageFullFidelityEngine(autoPrint = true, startPage = null, endPage = null) {
    if (window.__anscribeExportRunning) {
        return { success: false, error: "Đang xử lý xuất tài liệu, vui lòng đợi hoàn tất." };
    }
    window.__anscribeExportRunning = true;

    try {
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

        async function waitForBgImages(container, timeoutMs = 3500) {
            if (!container) return;
            const imgs = Array.from(container.querySelectorAll('.layer-bg img'));
            if (imgs.length === 0) return;

            const cleanups = [];
            const waitSingleImage = (img) => new Promise((resolve) => {
                const decodeAndResolve = () => {
                    if (typeof img.decode === 'function') {
                        img.decode().catch(() => {}).finally(resolve);
                    } else {
                        resolve();
                    }
                };

                if (img.complete) {
                    decodeAndResolve();
                    return;
                }

                const cleanup = () => {
                    img.removeEventListener('load', onSettled);
                    img.removeEventListener('error', onSettled);
                };
                const onSettled = () => {
                    cleanup();
                    decodeAndResolve();
                };

                cleanups.push(cleanup);
                img.addEventListener('load', onSettled, { once: true });
                img.addEventListener('error', onSettled, { once: true });
            });

            let timerId = null;
            try {
                await Promise.race([
                    Promise.all(imgs.map(waitSingleImage)),
                    new Promise((resolve) => {
                        timerId = setTimeout(resolve, timeoutMs);
                    })
                ]);
            } finally {
                if (timerId !== null) clearTimeout(timerId);
                cleanups.forEach((fn) => fn());
            }
        }

        // 1. Collect unique top-level pages currently in DOM with resilient selector fallbacks
        const collectUniquePages = () => {
            const existingClean = document.getElementById('clean-viewer-container');
            const selectors = [
                'div[data-page-index]',
                'section[data-page-index]',
                '[data-test-selector="document-page"]',
                '.pf[id^="pf"], .pf, .page'
            ];
            for (const sel of selectors) {
                const raw = Array.from(document.querySelectorAll(sel)).filter(
                    (el) => !existingClean || !existingClean.contains(el)
                );
                if (raw.length > 0) {
                    return raw.filter((el, idx, arr) =>
                        arr.indexOf(el) === idx && !arr.some((other) => other !== el && other.contains(el))
                    );
                }
            }
            return [];
        };

        let allPages = collectUniquePages();

        if (allPages.length === 0) {
            if (toast) toast.remove();
            return { success: false, error: "Không tìm thấy trang nào. Hãy cuộn chuột xuống để web tải nội dung tài liệu trước khi bấm tải." };
        }

        // Inline page-range normalization (self-contained, no external bindings)
        const parsePageBound = (val) => {
            if (val === null || val === undefined) return null;
            if (typeof val === 'string' && val.trim() === '') return null;
            const num = Number(val);
            if (!Number.isFinite(num)) return NaN;
            return Math.floor(num);
        };
        const rawStart = parsePageBound(startPage);
        const rawEnd = parsePageBound(endPage);
        if (Number.isNaN(rawStart) || Number.isNaN(rawEnd)) {
            if (toast) toast.remove();
            return { success: false, error: "Số trang không hợp lệ." };
        }
        if (rawStart !== null && rawEnd !== null && rawStart > rawEnd) {
            if (toast) toast.remove();
            return { success: false, error: "Trang bắt đầu không thể lớn hơn trang kết thúc." };
        }

        let totalPages = allPages.length;
        let rangeStart = rawStart === null ? 1 : Math.min(totalPages, Math.max(1, rawStart));
        let rangeEnd = rawEnd === null ? totalPages : Math.min(totalPages, Math.max(1, rawEnd));
        let pages = allPages.slice(rangeStart - 1, rangeEnd);

        // 2. Safe hydration for missing pages in the selected range without ever jumping back to 0
        const missing = [];
        for (let i = 0; i < pages.length; i++) {
            const p = pages[i];
            const hasPc = p.querySelector('.pc') && p.querySelector('.pc').children.length > 0;
            const hasImg = p.querySelector('img.bi') || p.querySelector('img');
            if (!hasPc || !hasImg) missing.push(p);
        }

        if (missing.length > 0) {
            const rangeInfo = (rangeStart > 1 || rangeEnd < totalPages)
                ? `trang ${rangeStart}–${rangeEnd} (${pages.length} trang)`
                : `${pages.length} trang tài liệu`;
            updateToast(`⚡ Đang nạp đủ ${rangeInfo}...`);
            for (let i = 0; i < missing.length; i++) {
                missing[i].scrollIntoView({ behavior: 'instant', block: 'center' });
                await new Promise(r => setTimeout(r, 160));
            }
            // CRITICAL: We NEVER call window.scrollTo(0, 0) because that triggers Studocu to unmount pages!
            const refreshed = collectUniquePages();
            if (refreshed.length >= totalPages) {
                allPages = refreshed;
                totalPages = allPages.length;
                rangeStart = rawStart === null ? 1 : Math.min(totalPages, Math.max(1, rawStart));
                rangeEnd = rawEnd === null ? totalPages : Math.min(totalPages, Math.max(1, rawEnd));
                pages = allPages.slice(rangeStart - 1, rangeEnd);
            }
        }

        updateToast(`✨ Đang xử lý ${pages.length} trang bản in sắc nét...`);
        await new Promise(r => setTimeout(r, 100));

        // 3. The Proven Deep Clone Engine (with Dynamic .pc Scale & Precision Table Coordinate Fix)
        const DEFAULT_SCALE_FACTOR = 4;

        function detectTransformScale(transformValue) {
            if (typeof transformValue !== 'string') return DEFAULT_SCALE_FACTOR;
            const trimmed = transformValue.trim();
            if (!trimmed || trimmed === 'none') return DEFAULT_SCALE_FACTOR;

            const match = /^(matrix3d|matrix)\(\s*([^)]+)\s*\)$/i.exec(trimmed);
            if (!match) return DEFAULT_SCALE_FACTOR;

            const fnName = match[1].toLowerCase();
            const parts = match[2].split(',').map((s) => Number.parseFloat(s.trim()));
            const expectedLen = fnName === 'matrix3d' ? 16 : 6;
            if (parts.length !== expectedLen || parts.some((n) => !Number.isFinite(n))) {
                return DEFAULT_SCALE_FACTOR;
            }

            const a = parts[0];
            const scale = (a > 0.05 && a < 1) ? (1 / a) : DEFAULT_SCALE_FACTOR;
            return Math.min(8, Math.max(1, scale));
        }

        function copyComputedStyle(source, target, scaleFactor, shouldScaleHeight = false, shouldScaleWidth = false, heightScaleDivisor = 4, widthScaleDivisor = 4, shouldScaleMargin = false, marginScaleDivisor = 4) {
            const computedStyle = window.getComputedStyle(source);

            const normalProps = [
                'position', 'left', 'top', 'bottom', 'right',
                'font-family', 'font-weight', 'font-style',
                'color', 'background-color',
                'text-align', 'white-space',
                'display', 'visibility', 'opacity', 'z-index',
                'text-shadow', 'unicode-bidi', 'font-feature-settings', 'padding'
            ];

            const scaleProps = ['font-size', 'line-height'];
            let styleString = '';

            normalProps.forEach(prop => {
                const value = computedStyle.getPropertyValue(prop);
                if (value && value !== 'none' && value !== 'auto' && value !== 'normal') {
                    styleString += `${prop}: ${value} !important; `;
                }
            });

            const extractCssUnit = (rawVal) => rawVal.trim().replace(/^[-+]?(?:\d+\.?\d*|\.\d+)/, '').trim();

            const widthValue = computedStyle.getPropertyValue('width');
            if (widthValue && widthValue !== 'none' && widthValue !== 'auto') {
                if (shouldScaleWidth) {
                    const numValue = parseFloat(widthValue);
                    if (!isNaN(numValue) && numValue > 0) {
                        const unit = extractCssUnit(widthValue);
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
                        const unit = extractCssUnit(heightValue);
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
                            const unit = extractCssUnit(value);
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
                    const unit = extractCssUnit(value);
                    if (!isNaN(numValue) && numValue !== 0 && unit) {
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
            if (depth > 60) return element.cloneNode(true);
            const clone = element.cloneNode(false);
            const hasTextClass = element.classList && element.classList.contains('t');
            const hasUnderscoreClass = element.classList && element.classList.contains('_');

            const shouldScaleMargin = element.tagName === 'SPAN' &&
                                      element.classList &&
                                      element.classList.contains('_') &&
                                      Array.from(element.classList).some(cls => /^_(?:\d+[a-z]*|[a-z]+\d*)$/i.test(cls));

            copyComputedStyle(element, clone, scaleFactor, hasTextClass, hasUnderscoreClass, heightScaleDivisor, scaleFactor, shouldScaleMargin, scaleFactor);

            if (element.classList && element.classList.contains('pc')) {
                clone.style.setProperty('transform', 'none', 'important');
                clone.style.setProperty('-webkit-transform', 'none', 'important');
                clone.style.setProperty('overflow', 'visible', 'important');
                clone.style.setProperty('max-width', 'none', 'important');
                clone.style.setProperty('max-height', 'none', 'important');
                clone.style.setProperty('background-color', 'transparent', 'important');
                clone.style.setProperty('background', 'transparent', 'important');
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

        // 4. Remove paywalls, overlays, and banners
        document.querySelectorAll('#upgrade-overlay, .banner-wrapper, [class*="paywall"], [class*="overlay"], [data-test-selector*="paywall"], .viewer-overlay, .premium_banner, .advertisement, .ad-banner').forEach(el => {
            if (
                el.id === 'std-progress-toast' ||
                el.id === 'clean-viewer-container' ||
                el.id === 'std-control-bar' ||
                el.querySelector('div[data-page-index], section[data-page-index], [data-test-selector="document-page"], .pf, .pc')
            ) {
                return;
            }
            el.remove();
        });

        // 5. Clean existing viewer container if any
        if (window.__anscribePrintTimer) {
            clearTimeout(window.__anscribePrintTimer);
            window.__anscribePrintTimer = null;
        }
        const existingViewer = document.getElementById('clean-viewer-container');
        if (existingViewer) existingViewer.remove();
        const existingToolbar = document.getElementById('std-control-bar');
        if (existingToolbar) existingToolbar.remove();

        // 6. Build document container using original proven structure
        const viewerContainer = document.createElement('div');
        viewerContainer.id = 'clean-viewer-container';

        let successCount = 0;
        pages.forEach((page, index) => {
            const pc = page.querySelector('.pc');
            let width = 595.3; // Fallback A4
            let height = 841.9;

            if (pc) {
                const pcStyle = window.getComputedStyle(pc);
                const pcWidth = parseFloat(pcStyle.width);
                const pcHeight = parseFloat(pcStyle.height);
                if (!isNaN(pcWidth) && pcWidth > 50 && !isNaN(pcHeight) && pcHeight > 50) {
                    width = pcWidth;
                    height = pcHeight;
                } else {
                    const rect = pc.getBoundingClientRect();
                    if (rect.width > 50 && rect.height > 50) {
                        width = rect.width;
                        height = rect.height;
                    }
                }
            }

            const actualPageNumber = rangeStart + index;
            const newPage = document.createElement('div');
            newPage.className = 'std-page';
            newPage.id = `page-${actualPageNumber}`;
            newPage.setAttribute('data-page-number', actualPageNumber);
            newPage.style.width = width + 'px';
            newPage.style.height = height + 'px';

            // Layer 1: Background Image (Tables, vectors, lines)
            const originalImg = page.querySelector('img.bi') || page.querySelector('img');
            if (originalImg) {
                const bgLayer = document.createElement('div');
                bgLayer.className = 'layer-bg';
                const imgClone = originalImg.cloneNode(true);
                const actualSrc = originalImg.getAttribute('src') || originalImg.getAttribute('data-src') || originalImg.currentSrc || originalImg.src;
                if (actualSrc) imgClone.src = actualSrc;
                imgClone.style.cssText = 'width: 100%; height: 100%; object-fit: cover; object-position: top center; display: block;';
                imgClone.loading = 'eager';
                imgClone.decoding = 'async';
                bgLayer.appendChild(imgClone);
                newPage.appendChild(bgLayer);
            }

            // Layer 2: Text Layer (Native deep clone with dynamic per-page scale)
            const originalPc = page.querySelector('.pc');
            if (originalPc) {
                const textLayer = document.createElement('div');
                textLayer.className = 'layer-text';
                const pcTransform = window.getComputedStyle(originalPc).transform;
                const pageScale = detectTransformScale(pcTransform);
                const pcClone = deepCloneWithStyles(originalPc, pageScale, pageScale);

                // Hide background images inside pcClone so they don't cover layer-bg
                pcClone.querySelectorAll('img').forEach(img => img.style.display = 'none');

                textLayer.appendChild(pcClone);
                newPage.appendChild(textLayer);
            }

            viewerContainer.appendChild(newPage);
            successCount++;
        });

        // 7. Activate clean mode and append viewer
        document.body.classList.add('clean-mode-active');
        document.body.appendChild(viewerContainer);

        // Floating Toolbar
        let viewerClosed = false;
        function closeCleanViewer() {
            viewerClosed = true;
            if (window.__anscribePrintTimer) {
                clearTimeout(window.__anscribePrintTimer);
                window.__anscribePrintTimer = null;
            }
            document.body.classList.remove('clean-mode-active');
            const v = document.getElementById('clean-viewer-container');
            if (v) v.remove();
            const tb = document.getElementById('std-control-bar');
            if (tb) tb.remove();
            const t = document.getElementById('std-progress-toast');
            if (t) t.remove();
            if (window.__anscribeKeyHandler) {
                window.removeEventListener('keydown', window.__anscribeKeyHandler);
                window.__anscribeKeyHandler = null;
            }
        }

        function handleKey(e) {
            if (e.key === 'Escape') closeCleanViewer();
        }
        if (window.__anscribeKeyHandler) {
            window.removeEventListener('keydown', window.__anscribeKeyHandler);
        }
        window.__anscribeKeyHandler = handleKey;
        window.addEventListener('keydown', handleKey);

        const SVG_NS = 'http://www.w3.org/2000/svg';
        const makeSvgIcon = (shapes) => {
            const svg = document.createElementNS(SVG_NS, 'svg');
            svg.setAttribute('width', '14');
            svg.setAttribute('height', '14');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('fill', 'none');
            svg.setAttribute('stroke', 'currentColor');
            svg.setAttribute('stroke-width', '2');
            svg.setAttribute('aria-hidden', 'true');
            for (const [tag, attrs] of shapes) {
                const node = document.createElementNS(SVG_NS, tag);
                for (const [k, v] of Object.entries(attrs)) {
                    node.setAttribute(k, v);
                }
                svg.appendChild(node);
            }
            return svg;
        };

        const toolbar = document.createElement('div');
        toolbar.id = 'std-control-bar';

        const hintSpan = document.createElement('span');
        hintSpan.className = 'toolbar-hint';
        hintSpan.textContent = '💡 Chọn "Lề: Không có" (Margins: None) khi in';

        const printBtn = document.createElement('button');
        printBtn.id = 'std-print-trigger';
        printBtn.type = 'button';
        printBtn.appendChild(makeSvgIcon([
            ['polyline', { points: '6 9 6 2 18 2 18 9' }],
            ['path', { d: 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2' }],
            ['rect', { x: '6', y: '14', width: '12', height: '8' }]
        ]));
        printBtn.appendChild(document.createTextNode(' In / Lưu PDF'));

        const closeBtn = document.createElement('button');
        closeBtn.id = 'std-close-trigger';
        closeBtn.type = 'button';
        closeBtn.className = 'btn-close';
        closeBtn.appendChild(makeSvgIcon([
            ['line', { x1: '18', y1: '6', x2: '6', y2: '18' }],
            ['line', { x1: '6', y1: '6', x2: '18', y2: '18' }]
        ]));
        closeBtn.appendChild(document.createTextNode(' Thoát (ESC)'));

        toolbar.append(hintSpan, printBtn, closeBtn);
        document.body.appendChild(toolbar);

        printBtn.onclick = async () => {
            if (printBtn.disabled) return;
            printBtn.disabled = true;
            try {
                await waitForBgImages(viewerContainer, 2500);
                if (!viewerClosed && viewerContainer.isConnected) {
                    window.print();
                }
            } finally {
                printBtn.disabled = false;
            }
        };
        closeBtn.onclick = closeCleanViewer;

        if (autoPrint) {
            updateToast(`🖼️ Đang tải & giải mã hình nền (${successCount} trang)...`);
            await waitForBgImages(viewerContainer, 3500);
            if (toast) toast.remove();
            if (!viewerClosed && viewerContainer.isConnected) {
                window.__anscribePrintTimer = setTimeout(() => {
                    window.__anscribePrintTimer = null;
                    if (!viewerClosed && viewerContainer.isConnected) {
                        window.print();
                    }
                }, 150);
            }
        } else {
            if (toast) toast.remove();
        }

        return {
            success: true,
            pageCount: successCount,
            totalPages,
            startPage: rangeStart,
            endPage: rangeEnd
        };

    } catch (err) {
        const t = document.getElementById('std-progress-toast');
        if (t) t.remove();
        return { success: false, error: err && err.message ? err.message : String(err) };
    } finally {
        window.__anscribeExportRunning = false;
    }
}

export async function runPdfExport(tabId, autoPrint = true, startPage = null, endPage = null) {
    await chrome.scripting.insertCSS({
        target: { tabId },
        files: ['viewer_styles.css']
    });

    const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: inPageFullFidelityEngine,
        args: [autoPrint, startPage, endPage]
    });

    const res = results && results[0] ? results[0].result : null;
    if (!res || !res.success) {
        throw new Error(res && res.error ? res.error : 'Không thể tạo tài liệu đầy đủ.');
    }
    return res;
}
