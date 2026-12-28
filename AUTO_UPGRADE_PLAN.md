# AUTO_UPGRADE_PLAN — `anscribe-studocu`

Branch: `agy-auto-upgrade`
Audit Date: 2026-12-28

## P0 — Security & Key Isolation Fixes
1. **Cross-Provider API Key Leak Race (`popup.js`)**:
   - Switching `aiProvider` from Gemini to Groq left the prior provider's key inside `#apiKeyInput` until async `chrome.storage.local.get` completed, risking sending the wrong key or overwriting storage.
   - **Fix**: Immediately clear `#apiKeyInput.value = ''` upon provider switch before reading storage, and debounce `chrome.storage.local.set` writes (`180ms`, flushed on `blur`).
2. **Accidental Single-Click Session Wipe (`popup.js`)**:
   - Clicking `Làm mới phiên` (`#clearCookiesBtn`) immediately deleted all Studocu cookies without confirmation.
   - **Fix**: Add a 2-step armed confirmation (`Xác nhận xóa?`, auto-reverts after 4 seconds).

## P1 — UX & Accessibility
1. **Show/Hide API Key Toggle (`popup.html`, `popup.css`, `popup.js`)**:
   - Added an accessible `#toggleApiKeyBtn` (`aria-pressed`, `aria-label`) next to the password input so users can verify pasted Gemini/Groq keys safely.
2. **Export AI Summary / Quiz as Markdown (`popup.html`, `popup.js`)**:
   - Added a `Tải .md` button (`#downloadAiResultBtn`) alongside `Sao chép` in `#aiResultBox` to save generated study guides locally.

## P2 — Markdown Renderer & Tests
1. **Numbered List Support in Safe DOM Markdown Renderer (`js/markdown.js`)**:
   - Extended `renderCleanMarkdownToFragment()` and `renderCleanMarkdown()` to format numbered lists (`1. `, `2. `) safely using DOM nodes with zero `innerHTML`.
2. **Expanded Regression Tests (`tests/studocu.test.mjs`)**:
   - Verify numbered-list rendering, zero runtime `innerHTML` in `popup.js`, and new popup UI elements.
