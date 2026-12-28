/**
 * Safe HTML escaping and lightweight Markdown rendering for AI responses.
 */

export function escapeHtml(raw) {
    if (raw === null || raw === undefined) return '';
    return String(raw)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function tokenizeInlineMarkdown(text) {
    const tokens = [];
    const inlineRe = /`([^`]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;
    let lastIndex = 0;
    let match;

    while ((match = inlineRe.exec(text)) !== null) {
        if (match.index > lastIndex) {
            tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
        }
        if (match[1] !== undefined) {
            tokens.push({ type: 'code', value: match[1] });
        } else if (match[2] !== undefined) {
            tokens.push({ type: 'strong', value: match[2] });
        } else if (match[3] !== undefined) {
            tokens.push({ type: 'em', value: match[3] });
        }
        lastIndex = inlineRe.lastIndex;
    }

    if (lastIndex < text.length) {
        tokens.push({ type: 'text', value: text.slice(lastIndex) });
    }
    return tokens;
}

function renderInlineHtml(text) {
    return tokenizeInlineMarkdown(text).map((tok) => {
        const safe = escapeHtml(tok.value);
        if (tok.type === 'code') {
            return `<code style="background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;font-family:monospace;">${safe}</code>`;
        }
        if (tok.type === 'strong') {
            return `<strong style="color:#ffffff;">${safe}</strong>`;
        }
        if (tok.type === 'em') {
            return `<em>${safe}</em>`;
        }
        return safe;
    }).join('');
}

function appendInlineNodes(parent, text, doc) {
    for (const tok of tokenizeInlineMarkdown(text)) {
        if (tok.type === 'code') {
            const code = doc.createElement('code');
            code.style.cssText = 'background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;font-family:monospace;';
            code.textContent = tok.value;
            parent.appendChild(code);
        } else if (tok.type === 'strong') {
            const strong = doc.createElement('strong');
            strong.style.color = '#ffffff';
            strong.textContent = tok.value;
            parent.appendChild(strong);
        } else if (tok.type === 'em') {
            const em = doc.createElement('em');
            em.textContent = tok.value;
            parent.appendChild(em);
        } else {
            parent.appendChild(doc.createTextNode(tok.value));
        }
    }
}

export function renderCleanMarkdown(raw) {
    if (!raw) return '';
    const lines = String(raw).replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let blankRun = false;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) {
            if (!blankRun && out.length > 0) {
                out.push('<div style="height:6px;"></div>');
                blankRun = true;
            }
            continue;
        }
        blankRun = false;

        if (/^### /.test(line)) {
            out.push(`<h4 style="margin:8px 0 3px;font-size:12px;color:#93c5fd;">${renderInlineHtml(line.slice(4))}</h4>`);
        } else if (/^## /.test(line)) {
            out.push(`<h3 style="margin:10px 0 4px;font-size:12.5px;color:#bfdbfe;">${renderInlineHtml(line.slice(3))}</h3>`);
        } else if (/^# /.test(line)) {
            out.push(`<h2 style="margin:12px 0 5px;font-size:13px;color:#dbeafe;">${renderInlineHtml(line.slice(2))}</h2>`);
        } else if (/^\s*[-*]\s+/.test(line)) {
            out.push(`<div style="margin-left:8px;margin-bottom:2px;">• ${renderInlineHtml(line.replace(/^\s*[-*]\s+/, ''))}</div>`);
        } else if (/^\s*(\d+)\.\s+/.test(line)) {
            const m = line.match(/^\s*(\d+)\.\s+(.*)$/);
            out.push(`<div style="margin-left:8px;margin-bottom:3px;"><strong style="color:#93c5fd;">${m[1]}.</strong> ${renderInlineHtml(m[2])}</div>`);
        } else {
            if (out.length > 0 && !out[out.length - 1].endsWith('</div>') && !/<\/h[234]>$/.test(out[out.length - 1])) {
                out.push('<br>');
            }
            out.push(renderInlineHtml(line));
        }
    }

    return out.join('');
}

/**
 * Safely renders lightweight Markdown into DOM nodes without using innerHTML.
 */
export function renderCleanMarkdownToFragment(raw, doc = document) {
    const fragment = doc.createDocumentFragment();
    if (!raw) return fragment;

    const lines = String(raw).replace(/\r\n?/g, '\n').split('\n');
    let blankRun = false;
    let lastWasBlock = true;

    for (const line of lines) {
        if (!line.trim()) {
            if (!blankRun && fragment.childNodes.length > 0) {
                const spacer = doc.createElement('div');
                spacer.style.height = '6px';
                fragment.appendChild(spacer);
                blankRun = true;
                lastWasBlock = true;
            }
            continue;
        }
        blankRun = false;

        if (/^### /.test(line)) {
            const h = doc.createElement('h4');
            h.style.cssText = 'margin:8px 0 3px;font-size:12px;color:#93c5fd;';
            appendInlineNodes(h, line.slice(4), doc);
            fragment.appendChild(h);
            lastWasBlock = true;
        } else if (/^## /.test(line)) {
            const h = doc.createElement('h3');
            h.style.cssText = 'margin:10px 0 4px;font-size:12.5px;color:#bfdbfe;';
            appendInlineNodes(h, line.slice(3), doc);
            fragment.appendChild(h);
            lastWasBlock = true;
        } else if (/^# /.test(line)) {
            const h = doc.createElement('h2');
            h.style.cssText = 'margin:12px 0 5px;font-size:13px;color:#dbeafe;';
            appendInlineNodes(h, line.slice(2), doc);
            fragment.appendChild(h);
            lastWasBlock = true;
        } else if (/^\s*[-*]\s+/.test(line)) {
            const row = doc.createElement('div');
            row.style.cssText = 'margin-left:8px;margin-bottom:2px;';
            row.appendChild(doc.createTextNode('• '));
            appendInlineNodes(row, line.replace(/^\s*[-*]\s+/, ''), doc);
            fragment.appendChild(row);
            lastWasBlock = true;
        } else if (/^\s*(\d+)\.\s+/.test(line)) {
            const m = line.match(/^\s*(\d+)\.\s+(.*)$/);
            const row = doc.createElement('div');
            row.style.cssText = 'margin-left:8px;margin-bottom:3px;';
            const num = doc.createElement('strong');
            num.style.color = '#93c5fd';
            num.textContent = `${m[1]}. `;
            row.appendChild(num);
            appendInlineNodes(row, m[2], doc);
            fragment.appendChild(row);
            lastWasBlock = true;
        } else {
            if (!lastWasBlock) {
                fragment.appendChild(doc.createElement('br'));
            }
            appendInlineNodes(fragment, line, doc);
            lastWasBlock = false;
        }
    }

    return fragment;
}
