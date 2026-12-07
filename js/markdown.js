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

export function renderCleanMarkdown(raw) {
    if (!raw) return '';
    const normalized = String(raw).replace(/\r\n?/g, '\n');
    return escapeHtml(normalized)
        .replace(/^### (.*$)/gim, '<h4 style="margin:8px 0 3px;font-size:12px;color:#93c5fd;">$1</h4>')
        .replace(/^## (.*$)/gim, '<h3 style="margin:10px 0 4px;font-size:12.5px;color:#bfdbfe;">$1</h3>')
        .replace(/^# (.*$)/gim, '<h2 style="margin:12px 0 5px;font-size:13px;color:#dbeafe;">$1</h2>')
        .replace(/\*\*(.*?)\*\*/gim, '<strong style="color:#ffffff;">$1</strong>')
        .replace(/^\s*[-*]\s+(.*$)/gim, '<div style="margin-left:8px;margin-bottom:2px;">• $1</div>')
        .replace(/\*(.*?)\*/gim, '<em>$1</em>')
        .replace(/`([^`]+)`/gim, '<code style="background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;font-family:monospace;">$1</code>')
        .replace(/\n{2,}/g, '<div style="height:6px;"></div>')
        .replace(/\n/g, '<br>');
}
