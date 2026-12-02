/* Derived from motcke/cursor-ext-rtl (Apache-2.0). Adapted for RTL Cursor. */
(function() {
    var RTL_LOG = "[Cursor RTL]";
    if (typeof window.__cursorRtlScanAll === 'function') {
        window.__cursorRtlScanAll();
        console.log(RTL_LOG, "re-inject: refreshed existing runtime");
        return;
    }

    // Cursor Canvas runs in a separate document (local iframe / webview) with
    // window.__cursorCanvas and a #root mount. Detect early so CSS + scanners
    // cover chat preview and the canvas editor tab.
    var isCanvasDocument = false;
    try {
        isCanvasDocument = !!(
            window.__cursorCanvas ||
            (typeof location !== 'undefined' && /\/canvas(\/|\?|$)/i.test(location.pathname + location.search)) ||
            (document.getElementById('root') && /canvas/i.test(document.title || ''))
        );
    } catch (e) {
        isCanvasDocument = false;
    }

    // The renamed Agents window (Grok Build) is cursor-file://renderer/index.html.
    // Chat bubbles there already carry their own dir. This mode only repairs
    // the composer, the queue label, and Plan — the surfaces the rewrite left LTR.
    var isGrokBuildDocument = false;
    try {
        var grokHref = String(location && location.href || "");
        isGrokBuildDocument = window.__cursorRtlHost === "grok-build" ||
            /cursor-file:\/\/renderer\/index\.html(?:[?#]|$)/.test(grokHref) ||
            /\/molten\/dist\/renderer\/index\.html(?:[?#]|$)/.test(grokHref);
    } catch (e) {
        isGrokBuildDocument = false;
    }
    if (isGrokBuildDocument) {
        try { document.documentElement.setAttribute("data-cursor-rtl-grok", "true"); } catch (e) {}
    }

    console.log(RTL_LOG, "rtl.js started at", new Date().toISOString(), "canvas=" + isCanvasDocument, "grok=" + isGrokBuildDocument);

    function removeExistingCursorRtlStyles() {
        var styles = document.querySelectorAll('style');
        for (var i = 0; i < styles.length; i++) {
            var text = styles[i].textContent || '';
            var isCurrentStyle = styles[i].getAttribute('data-cursor-rtl-style') === 'true';
            var isPlanStyle = styles[i].getAttribute('data-cursor-rtl-plan-style') === 'true';
            var isLegacyStyle =
                text.indexOf('.markdown-table-container') !== -1 &&
                text.indexOf('.composer-questionnaire-toolbar') !== -1;
            if (isCurrentStyle || isPlanStyle || isLegacyStyle) {
                styles[i].remove();
            }
        }
    }

    removeExistingCursorRtlStyles();

    // Register optional font files without setting font-family anywhere. The
    // editor and the user's own font settings decide whether to use Vazirmatn.
    try {
        var bundledFonts = window.__cursorRtlConfig && window.__cursorRtlConfig.bundledFonts;
        if (Array.isArray(bundledFonts) && typeof FontFace === 'function' && document.fonts) {
            bundledFonts.forEach(function(font) {
                var binary = atob(font.data);
                var bytes = new Uint8Array(binary.length);
                for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                var face = new FontFace('Vazirmatn', bytes, { weight: font.weight, style: 'normal' });
                document.fonts.add(face);
                face.load().catch(function(error) {
                    document.fonts.delete(face);
                    console.warn(RTL_LOG, 'could not load bundled Vazirmatn:', error);
                });
            });
        }
    } catch (e) {
        console.warn(RTL_LOG, 'could not register bundled Vazirmatn:', e);
    }

    const style = document.createElement('style');
    style.setAttribute('data-cursor-rtl-style', 'true');
    style.textContent = `

        /* Preserve each surface's native font and the user's font settings. */

        /* VS Code Chat and the separate Agents window use the same native
           components. Apply direction to content blocks, never to the workbench. */
        [data-cursor-rtl-vscode][dir="rtl"] {
            direction: rtl !important;
            text-align: right !important;
            unicode-bidi: plaintext !important;
        }
        [data-cursor-rtl-vscode][dir="ltr"] {
            direction: ltr !important;
            text-align: left !important;
            unicode-bidi: plaintext !important;
        }
        [data-cursor-rtl-vscode][dir="auto"] {
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }
        .interactive-session .rendered-markdown :is(ul, ol)[dir] {
            padding-inline-start: 24px !important;
            padding-inline-end: 0 !important;
        }
        .interactive-session .rendered-markdown :is(code, pre),
        .interactive-session .chat-codeblock,
        .interactive-session .xterm {
            direction: ltr !important;
            text-align: left !important;
            unicode-bidi: isolate !important;
        }
        .interactive-session .rendered-markdown :not(pre) > code {
            display: inline-block;
            max-width: 100%;
        }
        .chat-question-list-item[data-cursor-rtl-vscode][dir="rtl"] .chat-question-list-indicator {
            margin-left: 0 !important;
            margin-inline-start: auto !important;
        }

        .aislash-editor-placeholder {
            right: 15px !important;
            left: auto !important;
        }

        .aislash-editor-input p,
        .aislash-editor-input-readonly p {
            unicode-bidi: plaintext !important;
            text-align: start !important;
        }

        .ui-prompt-input-editor__input,
        .ui-prompt-input-editor__input > p,
        .ui-prompt-input-tiptap-readonly__content,
        .ui-prompt-input-tiptap-readonly__content > p {
            unicode-bidi: plaintext !important;
            text-align: start !important;
        }

        .composer-rendered-message .composer-human-message div:has(> div > .aislash-editor-input-readonly),
        .composer-rendered-message .composer-human-message div:has(> div > .aislash-editor-input) {
            flex-grow: 1 !important;
        }

        /* Cursor pins the user's bubble with align-items:flex-end on a column
           inside this shell. direction:rtl makes that end the physical left, so
           a Persian message jumps to the left of the transcript. The shell stays
           LTR; only the text inside the bubble gets its own dir. */
        .human-message-with-todos-wrapper,
        .composer-human-message-container,
        .composer-human-message-container > div {
            direction: ltr !important;
        }

        .markdown-root ul,
        .markdown-root ol,
        .markdown-lexical-editor-container ul,
        .markdown-lexical-editor-container ol,
        .plan-editor ul,
        .plan-editor ol,
        .ui-plan-editor ul,
        .ui-plan-editor ol,
        .markdown-editor-react ul,
        .markdown-editor-react ol,
        .markdown-editor-react__richtext-content ul,
        .markdown-editor-react__richtext-content ol {
            padding-inline-start: 20px !important;
            padding-inline-end: 0 !important;
        }

        .markdown-root strong,
        .markdown-root em,
        .markdown-lexical-editor-container strong,
        .markdown-lexical-editor-container em,
        .plan-editor strong,
        .plan-editor em,
        .ui-plan-editor strong,
        .ui-plan-editor em,
        .markdown-editor-react strong,
        .markdown-editor-react em,
        .markdown-editor-react__richtext-content strong,
        .markdown-editor-react__richtext-content em {
            unicode-bidi: isolate !important;
        }

        .markdown-table-container {
            direction: ltr !important;
            overflow-x: auto !important;
            max-width: 100% !important;
            display: block !important;
            border-radius: 4px;
        }

        .markdown-root table,
        .markdown-section table,
        .markdown-lexical-editor-container table,
        .composer-rendered-message table,
        .plan-editor table,
        .ui-plan-editor table,
        .ui-rich-text-editor.plan-editor__richtext table,
        .plan-editor .tiptap.ProseMirror table,
        .ui-plan-editor .tiptap.ProseMirror table,
        .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror table,
        table.markdown-table {
            width: max-content !important;
            min-width: 100% !important;
            border-collapse: collapse !important;
        }

        .markdown-root table th,
        .markdown-root table td,
        .markdown-section table th,
        .markdown-section table td,
        .markdown-lexical-editor-container table th,
        .markdown-lexical-editor-container table td,
        .composer-rendered-message table th,
        .composer-rendered-message table td,
        .plan-editor table th,
        .plan-editor table td,
        .plan-editor table th > p,
        .plan-editor table td > p,
        .ui-plan-editor table th,
        .ui-plan-editor table td,
        .ui-plan-editor table th > p,
        .ui-plan-editor table td > p,
        .ui-rich-text-editor.plan-editor__richtext table th,
        .ui-rich-text-editor.plan-editor__richtext table td,
        .ui-rich-text-editor.plan-editor__richtext table th > p,
        .ui-rich-text-editor.plan-editor__richtext table td > p,
        .plan-editor .tiptap.ProseMirror table th,
        .plan-editor .tiptap.ProseMirror table td,
        .plan-editor .tiptap.ProseMirror table th > p,
        .plan-editor .tiptap.ProseMirror table td > p,
        .ui-plan-editor .tiptap.ProseMirror table th,
        .ui-plan-editor .tiptap.ProseMirror table td,
        .ui-plan-editor .tiptap.ProseMirror table th > p,
        .ui-plan-editor .tiptap.ProseMirror table td > p,
        .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror table th,
        .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror table td,
        .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror table th > p,
        .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror table td > p,
        .markdown-table th,
        .markdown-table td {
            unicode-bidi: plaintext !important;
            text-align: start !important;
        }

        .markdown-root table th > p,
        .markdown-root table td > p,
        .markdown-section table th > p,
        .markdown-section table td > p,
        .markdown-lexical-editor-container table th > p,
        .markdown-lexical-editor-container table td > p,
        .composer-rendered-message table th > p,
        .composer-rendered-message table td > p,
        .plan-editor table th > p,
        .plan-editor table td > p,
        .ui-plan-editor table th > p,
        .ui-plan-editor table td > p,
        .ui-rich-text-editor.plan-editor__richtext table th > p,
        .ui-rich-text-editor.plan-editor__richtext table td > p,
        .plan-editor .tiptap.ProseMirror table th > p,
        .plan-editor .tiptap.ProseMirror table td > p,
        .ui-plan-editor .tiptap.ProseMirror table th > p,
        .ui-plan-editor .tiptap.ProseMirror table td > p,
        .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror table th > p,
        .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror table td > p,
        .markdown-table th > p,
        .markdown-table td > p {
            border: 0 !important;
            padding: 0 !important;
        }

        code,
        pre,
        .markdown-code-outer-container,
        .cursor-code-block-content,
        .monaco-editor:where(:not(.interactive-input-editor .monaco-editor, .sessions-chat-editor .monaco-editor)) {
            direction: ltr !important;
            text-align: left !important;
            unicode-bidi: plaintext !important;
        }

        .markdown-root code,
        .markdown-lexical-editor-code-block {
            display: inline-block;
            direction: ltr;
        }

        #composer-toolbar-section,
        .composer-questionnaire-toolbar,
        .composer-questionnaire-toolbar-title,
        .composer-questionnaire-toolbar-question,
        .composer-questionnaire-toolbar-question-label,
        .composer-questionnaire-toolbar-option-label,
        .composer-questionnaire-toolbar-freeform-input,
        .user-questionnaire-answers-body,
        .user-questionnaire-answer-item,
        .user-questionnaire-question-text,
        .user-questionnaire-answer-text,
        .ui-tray,
        .ui-tray-header,
        .ui-tray-header__label,
        .ui-tray-step,
        .ui-tray-step__header,
        .ui-tray-step__title,
        .ui-tray-step__options,
        .ui-tray-option,
        .ui-tray-option__label,
        .ui-tray-actions {
            unicode-bidi: plaintext !important;
            text-align: start !important;
        }

        .ui-tray-option {
            margin-left: 0 !important;
            margin-inline-start: -6px !important;
            padding-left: 0 !important;
            padding-inline-start: 6px !important;
            align-items: flex-start !important;
            flex-direction: row !important;
            justify-content: flex-start !important;
        }

        .ui-tray-actions {
            padding-left: 0 !important;
            padding-right: 0 !important;
            padding-inline-start: var(--cursor-spacing-3, 12px) !important;
            padding-inline-end: var(--cursor-spacing-2, 8px) !important;
        }

        .composer-questionnaire-toolbar-header {
            display: flex !important;
            flex-direction: row !important;
            justify-content: space-between !important;
            margin-left: 0 !important;
            margin-inline-start: 4px !important;
        }

        .composer-questionnaire-toolbar-question {
            margin-left: 0 !important;
            margin-inline-start: 4px !important;
        }

        .composer-questionnaire-toolbar-question-label {
            margin-left: 0 !important;
            margin-inline-start: 6px !important;
        }

        .composer-questionnaire-toolbar-question-number {
            text-align: start !important;
        }

        .composer-questionnaire-toolbar-options {
            margin-left: 0 !important;
            margin-inline-start: -4px !important;
        }

        .composer-questionnaire-toolbar-stepper {
            margin-left: 0 !important;
            margin-right: 0 !important;
            margin-inline-start: auto !important;
            margin-inline-end: 2px !important;
        }

        .composer-questionnaire-toolbar-option {
            display: flex !important;
            flex-direction: row !important;
            align-items: flex-start !important;
            justify-content: flex-start !important;
        }

        .composer-questionnaire-toolbar-option-label {
            margin-inline-end: 8px !important;
            margin-inline-start: 0 !important;
        }

        .composer-questionnaire-toolbar-actions {
            display: flex !important;
            justify-content: flex-end !important;
        }

        #composer-toolbar-section[dir="rtl"],
        .composer-questionnaire-toolbar[dir="rtl"],
        .composer-questionnaire-toolbar[dir="rtl"] .composer-questionnaire-toolbar-questions,
        .composer-questionnaire-toolbar[dir="rtl"] .composer-questionnaire-toolbar-question,
        .composer-questionnaire-toolbar[dir="rtl"] .composer-questionnaire-toolbar-options,
        .user-questionnaire-question-text[dir="rtl"],
        .user-questionnaire-answer-text[dir="rtl"],
        .user-questionnaire-question-text[dir="rtl"] .markdown-root {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .composer-ask-question-tool-call-block,
        .composer-ask-question-tool-call-block .composer-tool-call-block-card,
        .composer-ask-question-tool-call-block .composer-tool-call-simple-layout-body {
            direction: ltr !important;
            unicode-bidi: isolate !important;
        }

        .composer-ask-question-tool-call-block .composer-tool-call-block-card {
            padding-left: 0 !important;
            padding-inline-start: 10px !important;
        }

        .composer-ask-question-tool-call-block .composer-tool-call-simple-layout-body {
            padding: 0 !important;
            padding-inline-start: 6px !important;
        }

        .composer-ask-question-tool-call-block .composer-tool-call-simple-layout-header,
        .composer-ask-question-tool-call-block .composer-tool-call-simple-layout-header-content {
            direction: ltr !important;
            unicode-bidi: isolate !important;
        }

        .composer-ask-question-tool-call-block .composer-tool-call-simple-layout-header {
            flex-direction: row !important;
        }

        .composer-ask-question-tool-call-block .composer-tool-call-simple-layout-header-right {
            margin-left: 0 !important;
            margin-inline-start: auto !important;
        }

        .composer-tool-call-simple-layout-body:has(.composer-questionnaire-toolbar[dir="rtl"]) {
            direction: rtl !important;
            padding: 0 !important;
            padding-inline-start: 6px !important;
        }

        .ui-tray[dir="rtl"],
        .ui-tray[dir="rtl"] .ui-tray-header,
        .ui-tray[dir="rtl"] .ui-tray-header__title-section,
        .ui-tray[dir="rtl"] .ui-tray-header__label,
        .ui-tray[dir="rtl"] .ui-tray-header__right,
        .ui-tray[dir="rtl"] .ui-tray-step,
        .ui-tray[dir="rtl"] .ui-tray-step__header,
        .ui-tray[dir="rtl"] .ui-tray-step__title,
        .ui-tray[dir="rtl"] .ui-tray-step__options,
        .ui-tray[dir="rtl"] .ui-tray-actions,
        .ui-tray-step[dir="rtl"],
        .ui-tray-step[dir="rtl"] .ui-tray-step__title,
        .agent-panel-followup-header-tray-stack[dir="rtl"] .ui-tray,
        .ui-prompt-input-header-tray__tray[dir="rtl"] .ui-tray {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .ui-tray[dir="rtl"] .ui-tray-step__title,
        .ui-tray-step[dir="rtl"] .ui-tray-step__title {
            width: 100% !important;
            max-width: 100% !important;
        }

        .ui-tray[dir="rtl"] .ui-tray-header__counter,
        .ui-tray[dir="rtl"] .ui-tray-header__stepper {
            direction: ltr !important;
            unicode-bidi: isolate !important;
        }

        .ui-tray-option[dir="ltr"],
        .ui-tray-option[dir="ltr"] .ui-tray-option__label,
        .ui-tray-option[dir="ltr"] .ui-tray-option__badge,
        .composer-questionnaire-toolbar-option[dir="ltr"],
        .composer-questionnaire-toolbar-option[dir="ltr"] .composer-questionnaire-toolbar-option-label,
        .composer-questionnaire-toolbar-option[dir="ltr"] .composer-questionnaire-toolbar-option-letter {
            direction: ltr !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .ui-tray-option[dir="rtl"],
        .ui-tray-option[dir="rtl"] .ui-tray-option__label,
        .ui-tray-option[dir="rtl"] .ui-tray-option__badge,
        .composer-questionnaire-toolbar-option[dir="rtl"],
        .composer-questionnaire-toolbar-option[dir="rtl"] .composer-questionnaire-toolbar-option-label,
        .composer-questionnaire-toolbar-option[dir="rtl"] .composer-questionnaire-toolbar-option-letter {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .ui-tray-option__label[dir="ltr"],
        .composer-questionnaire-toolbar-option-label[dir="ltr"] {
            direction: ltr !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .ui-tray-option__label[dir="rtl"],
        .composer-questionnaire-toolbar-option-label[dir="rtl"] {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .plan-todos-section[dir="rtl"],
        .plan-todos-section__phase[dir="rtl"],
        .plan-todos-section__phase-list[dir="rtl"],
        .plan-list-row[dir="rtl"],
        .plan-list-row__text[dir="rtl"] {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .plan-todos-section[dir="rtl"] .plan-todos-section__phase-header,
        .plan-todos-section__phase[dir="rtl"] .plan-todos-section__phase-header,
        .plan-todos-section__phase-list[dir="rtl"] .plan-list-row[dir="rtl"],
        .plan-list-row.plan-todo__row[dir="rtl"] {
            direction: rtl !important;
            flex-direction: row !important;
            text-align: start !important;
        }

        .plan-list-row[dir="rtl"] .plan-list-row__text,
        .plan-list-row__text[dir="rtl"] {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .plan-todos-section[dir="rtl"],
        .plan-todos-section__phase[dir="rtl"],
        .plan-todos-section__phase-list[dir="rtl"],
        .plan-todos-section[class*="todo" i][dir="rtl"],
        .plan-todos-section__phase[class*="todo" i][dir="rtl"],
        .plan-todos-section__phase-list[class*="todo" i][dir="rtl"] {
            flex-direction: column !important;
        }

        .composer-create-plan-todos[dir="rtl"],
        .composer-create-plan-todos[class*="todo" i][dir="rtl"],
        .composer-create-plan-todos-list[dir="rtl"],
        .composer-create-plan-todos-list[class*="todo" i][dir="rtl"] {
            direction: rtl !important;
            flex-direction: column !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .composer-create-plan-todo-item[dir="rtl"],
        .composer-create-plan-todo-item[class*="todo" i][dir="rtl"] {
            direction: rtl !important;
            flex-direction: row !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .composer-create-plan-todo-content[dir="rtl"] {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .composer-rendered-message [class*="todo" i][class*="row" i][dir="rtl"],
        .composer-rendered-message [class*="todo" i][class*="item" i][dir="rtl"],
        .composer-rendered-message [class*="todo" i][class*="text" i][dir="rtl"],
        .human-message-with-todos-wrapper [class*="todo" i][class*="row" i][dir="rtl"],
        .human-message-with-todos-wrapper [class*="todo" i][class*="item" i][dir="rtl"],
        .human-message-with-todos-wrapper [class*="todo" i][class*="text" i][dir="rtl"] {
            direction: rtl !important;
            text-align: start !important;
            unicode-bidi: plaintext !important;
        }

        .composer-rendered-message [class*="todo" i][class*="row" i][dir="rtl"],
        .composer-rendered-message [class*="todo" i][class*="item" i][dir="rtl"],
        .human-message-with-todos-wrapper [class*="todo" i][class*="row" i][dir="rtl"],
        .human-message-with-todos-wrapper [class*="todo" i][class*="item" i][dir="rtl"] {
            flex-direction: row !important;
        }

        /* Plan checklist in Agent/Plan (ui-todo-*) and plan-file todo rows */
        .ui-todo-list[dir="rtl"],
        .ui-todo-list-container[dir="rtl"],
        .ui-todo-item[dir="rtl"],
        .ui-todo-item__content[dir="rtl"],
        .plan-todo__row[dir="rtl"],
        .plan-todo__row[dir="rtl"] .plan-list-row__text,
        .plan-todo__row[dir="rtl"] textarea,
        textarea.plan-list-row__text[dir="rtl"],
        .plan-todos-section[dir="rtl"],
        .plan-todos-section__phase[dir="rtl"],
        .plan-todos-section__phase-list[dir="rtl"],
        .plan-todos-section__phase-header[dir="rtl"] {
            direction: rtl !important;
            text-align: right !important;
            unicode-bidi: isolate !important;
        }

        .ui-todo-item[dir="rtl"],
        .plan-todo__row[dir="rtl"],
        .plan-list-row.plan-todo__row[dir="rtl"] {
            display: flex !important;
            flex-direction: row !important;
            justify-content: flex-start !important;
        }

        .ui-todo-item[dir="ltr"],
        .ui-todo-item__content[dir="ltr"],
        .plan-todo__row[dir="ltr"],
        .plan-todo__row[dir="ltr"] .plan-list-row__text,
        textarea.plan-list-row__text[dir="ltr"] {
            direction: ltr !important;
            text-align: left !important;
            unicode-bidi: isolate !important;
        }

        .markdown-root p,
        .markdown-root li,
        .markdown-root h1,
        .markdown-root h2,
        .markdown-root h3,
        .markdown-root h4,
        .markdown-root h5,
        .markdown-root h6,
        .markdown-root blockquote {
            unicode-bidi: plaintext !important;
            text-align: start !important;
        }

        .plan-editor .ProseMirror > h1,
        .plan-editor .ProseMirror > h2,
        .plan-editor .ProseMirror > h3,
        .plan-editor .ProseMirror > h4,
        .plan-editor .ProseMirror > h5,
        .plan-editor .ProseMirror > h6,
        .plan-editor .ProseMirror > p,
        .plan-editor .ProseMirror > blockquote,
        .plan-editor .ProseMirror li > p,
        .ui-plan-editor .ProseMirror > h1,
        .ui-plan-editor .ProseMirror > h2,
        .ui-plan-editor .ProseMirror > h3,
        .ui-plan-editor .ProseMirror > h4,
        .ui-plan-editor .ProseMirror > h5,
        .ui-plan-editor .ProseMirror > h6,
        .ui-plan-editor .ProseMirror > p,
        .ui-plan-editor .ProseMirror > blockquote,
        .ui-plan-editor .ProseMirror li > p,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > h1,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > h2,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > h3,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > h4,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > h5,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > h6,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > p,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror > blockquote,
        .ui-rich-text-editor.plan-editor__richtext .ProseMirror li > p,
        .tiptap.ProseMirror > h1,
        .tiptap.ProseMirror > h2,
        .tiptap.ProseMirror > h3,
        .tiptap.ProseMirror > h4,
        .tiptap.ProseMirror > h5,
        .tiptap.ProseMirror > h6,
        .tiptap.ProseMirror > p,
        .tiptap.ProseMirror > blockquote,
        .tiptap.ProseMirror li > p {
            unicode-bidi: isolate !important;
            text-align: start !important;
        }

        .markdown-root p[dir="rtl"],
        .markdown-root li[dir="rtl"],
        .markdown-root h1[dir="rtl"],
        .markdown-root h2[dir="rtl"],
        .markdown-root h3[dir="rtl"],
        .markdown-root h4[dir="rtl"],
        .markdown-root h5[dir="rtl"],
        .markdown-root h6[dir="rtl"],
        .markdown-root blockquote[dir="rtl"],
        .markdown-root table th[dir="rtl"],
        .markdown-root table td[dir="rtl"],
        .markdown-lexical-editor-container p[dir="rtl"],
        .markdown-lexical-editor-container li[dir="rtl"],
        .markdown-lexical-editor-container h1[dir="rtl"],
        .markdown-lexical-editor-container h2[dir="rtl"],
        .markdown-lexical-editor-container h3[dir="rtl"],
        .markdown-lexical-editor-container h4[dir="rtl"],
        .markdown-lexical-editor-container h5[dir="rtl"],
        .markdown-lexical-editor-container h6[dir="rtl"],
        .markdown-lexical-editor-container blockquote[dir="rtl"],
        .markdown-lexical-editor-container table th[dir="rtl"],
        .markdown-lexical-editor-container table td[dir="rtl"],
        .composer-rendered-message table th[dir="rtl"],
        .composer-rendered-message table td[dir="rtl"],
        .markdown-table th[dir="rtl"],
        .markdown-table td[dir="rtl"],
        .plan-editor p[dir="rtl"],
        .plan-editor li[dir="rtl"],
        .plan-editor h1[dir="rtl"],
        .plan-editor h2[dir="rtl"],
        .plan-editor h3[dir="rtl"],
        .plan-editor h4[dir="rtl"],
        .plan-editor h5[dir="rtl"],
        .plan-editor h6[dir="rtl"],
        .plan-editor blockquote[dir="rtl"],
        .ui-plan-editor p[dir="rtl"],
        .ui-plan-editor li[dir="rtl"],
        .ui-plan-editor h1[dir="rtl"],
        .ui-plan-editor h2[dir="rtl"],
        .ui-plan-editor h3[dir="rtl"],
        .ui-plan-editor h4[dir="rtl"],
        .ui-plan-editor h5[dir="rtl"],
        .ui-plan-editor h6[dir="rtl"],
        .ui-plan-editor blockquote[dir="rtl"],
        .tiptap.ProseMirror > p[dir="rtl"],
        .tiptap.ProseMirror > h1[dir="rtl"],
        .tiptap.ProseMirror > h2[dir="rtl"],
        .tiptap.ProseMirror > h3[dir="rtl"],
        .tiptap.ProseMirror > h4[dir="rtl"],
        .tiptap.ProseMirror > h5[dir="rtl"],
        .tiptap.ProseMirror > h6[dir="rtl"],
        .tiptap.ProseMirror > blockquote[dir="rtl"],
        .tiptap.ProseMirror li[dir="rtl"],
        .tiptap.ProseMirror li > p[dir="rtl"],
        .ui-prompt-input-editor__input[dir="rtl"],
        .ui-prompt-input-editor__input > p[dir="rtl"],
        .ui-prompt-input-tiptap-readonly__content[dir="rtl"],
        .ui-prompt-input-tiptap-readonly__content > p[dir="rtl"] {
            unicode-bidi: isolate !important;
            text-align: start !important;
        }

        /* Chat history dropdown ("Show Chat History"): widen it a little and
           let titles wrap instead of ellipsis-truncating so RTL titles stay
           readable. Scoped with :has() so other ui-menu instances (context
           menus etc.) are untouched. */
        .ui-menu:has(.compact-agent-history-react-menu-content) {
            width: 320px !important;
            max-width: calc(100vw - 40px) !important;
        }

        .compact-agent-history-react-menu-content {
            width: auto !important;
        }

        .compact-agent-history-react-menu-label {
            white-space: normal !important;
            overflow: visible !important;
            text-overflow: clip !important;
            unicode-bidi: plaintext !important;
            text-align: start !important;
        }

        .compact-agent-history-search-input {
            unicode-bidi: plaintext !important;
        }

        /* Chat tab titles: the tab clips with ellipsis in LTR direction; when
           a title is RTL, flipping the direction moves the ellipsis to the
           left so the beginning of the title stays visible. */
        .composer-tab-label[dir="rtl"],
        .composer-tab-label[dir="rtl"] .label-name {
            direction: rtl !important;
            unicode-bidi: plaintext !important;
        }

        .monaco-editor[data-cursor-rtl-dir="rtl"] .view-lines {
            direction: rtl !important;
        }

        .monaco-editor[data-cursor-rtl-dir="rtl"] .view-line {
            text-align: right !important;
            unicode-bidi: plaintext !important;
        }

        /* Monaco wraps each line's text in a <span dir="ltr"> with token spans
           set to unicode-bidi: isolate. That explicit LTR base pins leading
           list markers / punctuation / Latin runs to the left even on RTL
           lines. Overriding the wrapper's direction reorders the isolated
           token spans right-to-left, so "1." and friends land on the right. */
        .monaco-editor[data-cursor-rtl-dir="rtl"] .view-line > span {
            direction: rtl !important;
        }

        /* Move the vertical scrollbar to the left edge so it doesn't sit on
           top of the RTL text's starting margin. */
        .monaco-editor[data-cursor-rtl-dir="rtl"] .scrollbar.vertical {
            left: 0 !important;
            right: auto !important;
        }

        /* ===== Cursor Canvas (iframe preview + canvas editor) ===== */
        #root p,
        #root li,
        #root h1,
        #root h2,
        #root h3,
        #root h4,
        #root h5,
        #root h6,
        #root blockquote,
        #root td,
        #root th,
        #root label,
        #root button,
        #root [data-cursor-rtl-canvas-text="true"] {
            unicode-bidi: plaintext !important;
            text-align: start !important;
        }

        #root code,
        #root pre,
        #root kbd,
        #root samp,
        #root [data-code],
        #root .monaco-editor,
        #root svg text {
            direction: ltr !important;
            text-align: left !important;
            unicode-bidi: plaintext !important;
        }

        /* Keep charts / diffs visually stable under RTL */
        #root svg,
        #root canvas,
        #root table {
            unicode-bidi: isolate !important;
        }
    `;
    document.head.appendChild(style);

    if (isCanvasDocument) {
        try {
            document.documentElement.setAttribute('data-cursor-rtl-canvas', 'true');
        } catch (e) {}
    }
    const planStyle = document.createElement('style');
    planStyle.setAttribute('data-cursor-rtl-plan-style', 'true');
    document.head.appendChild(planStyle);

    var DIR_SELECTOR = [
        '[role="article"] p',
        '[role="article"] li',
        '[role="article"] h1',
        '[role="article"] h2',
        '[role="article"] h3',
        '[role="article"] h4',
        '[role="article"] blockquote',
        '[role="article"] div.whitespace-pre-wrap',
        '.md-divider-spacing p',
        '.md-divider-spacing li',
        '.md-divider-spacing h1',
        '.md-divider-spacing h2',
        '.md-divider-spacing h3',
        '.md-divider-spacing h4',
        '.md-divider-spacing blockquote',
        '[contenteditable="true"] p',
        '[contenteditable="true"]',
        '.markdown-section',
        '.markdown-root ul',
        '.markdown-root ol',
        '.markdown-root table',
        '.markdown-root p',
        '.markdown-root li',
        '.markdown-root h1',
        '.markdown-root h2',
        '.markdown-root h3',
        '.markdown-root h4',
        '.markdown-root h5',
        '.markdown-root h6',
        '.markdown-root blockquote',
        '.markdown-root table th',
        '.markdown-root table td',
        '.markdown-section table th',
        '.markdown-section table td',
        '.markdown-lexical-editor-container ul',
        '.markdown-lexical-editor-container ol',
        '.markdown-lexical-editor-container table',
        '.markdown-lexical-editor-container table th',
        '.markdown-lexical-editor-container table td',
        '.composer-rendered-message table th',
        '.composer-rendered-message table td',
        '.markdown-table th',
        '.markdown-table td',
        /* Chat history dropdown + chat tab titles */
        '.compact-agent-history-react-menu-label',
        '.compact-agent-history-search-input',
        '.composer-tab-label',
        '.composer-human-message p',
        '.composer-human-message div',
        '.aislash-editor-input p',
        '.aislash-editor-input-readonly p',
        '.aislash-editor-placeholder',
        '.ui-prompt-input-editor__input',
        '.ui-prompt-input-editor__input > p',
        '.ui-prompt-input-tiptap-readonly__content',
        '.ui-prompt-input-tiptap-readonly__content > p',
        '#composer-toolbar-section',
        '.composer-questionnaire-toolbar',
        '.composer-questionnaire-toolbar-title',
        '.composer-questionnaire-toolbar-header',
        '.composer-questionnaire-toolbar-question',
        '.composer-questionnaire-toolbar-question-label',
        '.composer-questionnaire-toolbar-question-number',
        '.composer-questionnaire-toolbar-options',
        '.composer-questionnaire-toolbar-option',
        '.composer-questionnaire-toolbar-option-label',
        '.composer-questionnaire-toolbar-freeform-input',
        '.user-questionnaire-question-text',
        '.user-questionnaire-answer-text',
        '.ui-tray',
        '.ui-tray-header',
        '.ui-tray-header__label',
        '.ui-tray-step',
        '.ui-tray-step__header',
        '.ui-tray-step__title',
        '.ui-tray-step__options',
        '.ui-tray-option',
        '.ui-tray-option__label',
        '.ui-tray-actions',
        '.agent-panel-followup-header-tray-stack',
        '.ui-prompt-input-header-tray__tray',
        '.plan-todos-section',
        '.plan-todos-section__phase',
        '.plan-todos-section__phase-list',
        '.plan-list-row',
        '.plan-list-row__text',
        '.plan-todo__row',
        '.plan-todo__content--expandable',
        '.plan-todos-section__phase-header',
        '.ui-todo-list-container',
        '.ui-todo-list',
        '.ui-todo-item',
        '.ui-todo-item__content',
        '.composer-create-plan-todos',
        '.composer-create-plan-todos-list',
        '.composer-create-plan-todo-item',
        '.composer-create-plan-todo-content',
        '.composer-rendered-message [class*="todo" i][class*="row" i]',
        '.composer-rendered-message [class*="todo" i][class*="item" i]',
        '.composer-rendered-message [class*="todo" i][class*="text" i]',
        '.human-message-with-todos-wrapper [class*="todo" i][class*="row" i]',
        '.human-message-with-todos-wrapper [class*="todo" i][class*="item" i]',
        '.human-message-with-todos-wrapper [class*="todo" i][class*="text" i]',
        '.markdown-lexical-editor-container p',
        '.markdown-lexical-editor-container div',
        '.markdown-lexical-editor-container li',
        '.markdown-lexical-editor-container h1',
        '.markdown-lexical-editor-container h2',
        '.markdown-lexical-editor-container h3',
        '.markdown-lexical-editor-container h4',
        '.markdown-lexical-editor-container h5',
        '.markdown-lexical-editor-container h6',
        '.markdown-lexical-editor-container blockquote',
        /* Plan editor (TipTap/ProseMirror - .plan.md files) */
        '.plan-editor h1',
        '.plan-editor ul',
        '.plan-editor ol',
        '.plan-editor table',
        '.plan-editor table th',
        '.plan-editor table td',
        '.plan-editor table th > p',
        '.plan-editor table td > p',
        '.plan-editor h2',
        '.plan-editor h3',
        '.plan-editor h4',
        '.plan-editor h5',
        '.plan-editor h6',
        '.plan-editor p',
        '.plan-editor li',
        '.plan-editor blockquote',
        '.plan-editor .ProseMirror',
        '.ui-plan-editor h1',
        '.ui-plan-editor h2',
        '.ui-plan-editor h3',
        '.ui-plan-editor h4',
        '.ui-plan-editor h5',
        '.ui-plan-editor h6',
        '.ui-plan-editor p',
        '.ui-plan-editor li',
        '.ui-plan-editor blockquote',
        '.ui-plan-editor table',
        '.ui-plan-editor table th',
        '.ui-plan-editor table td',
        '.ui-plan-editor table th > p',
        '.ui-plan-editor table td > p',
        '.ui-plan-editor .ProseMirror',
        '.ui-rich-text-editor.plan-editor__richtext h1',
        '.ui-rich-text-editor.plan-editor__richtext h2',
        '.ui-rich-text-editor.plan-editor__richtext h3',
        '.ui-rich-text-editor.plan-editor__richtext h4',
        '.ui-rich-text-editor.plan-editor__richtext h5',
        '.ui-rich-text-editor.plan-editor__richtext h6',
        '.ui-rich-text-editor.plan-editor__richtext p',
        '.ui-rich-text-editor.plan-editor__richtext li',
        '.ui-rich-text-editor.plan-editor__richtext blockquote',
        '.ui-rich-text-editor.plan-editor__richtext table',
        '.ui-rich-text-editor.plan-editor__richtext table th',
        '.ui-rich-text-editor.plan-editor__richtext table td',
        '.ui-rich-text-editor.plan-editor__richtext table th > p',
        '.ui-rich-text-editor.plan-editor__richtext table td > p',
        /* TipTap/ProseMirror direct children (broader selectors) */
        '.tiptap.ProseMirror > h1',
        '.tiptap.ProseMirror > ul',
        '.tiptap.ProseMirror > ol',
        '.tiptap.ProseMirror table',
        '.tiptap.ProseMirror table th',
        '.tiptap.ProseMirror table td',
        '.tiptap.ProseMirror table th > p',
        '.tiptap.ProseMirror table td > p',
        '.tiptap.ProseMirror > h2',
        '.tiptap.ProseMirror > h3',
        '.tiptap.ProseMirror > h4',
        '.tiptap.ProseMirror > h5',
        '.tiptap.ProseMirror > h6',
        '.tiptap.ProseMirror > p',
        '.tiptap.ProseMirror > blockquote',
        '.tiptap.ProseMirror li',
        '.tiptap.ProseMirror li > p',
        /* Cursor inline Markdown Preview | Markdown tab */
        '.markdown-editor-react h1',
        '.markdown-editor-react h2',
        '.markdown-editor-react h3',
        '.markdown-editor-react h4',
        '.markdown-editor-react h5',
        '.markdown-editor-react h6',
        '.markdown-editor-react p',
        '.markdown-editor-react li',
        '.markdown-editor-react blockquote',
        '.markdown-editor-react ul',
        '.markdown-editor-react ol',
        '.markdown-editor-react table',
        '.markdown-editor-react table th',
        '.markdown-editor-react table td',
        '.markdown-editor-react table th > p',
        '.markdown-editor-react table td > p',
        '.markdown-editor-react .ProseMirror',
        '.markdown-editor-react__richtext-content h1',
        '.markdown-editor-react__richtext-content h2',
        '.markdown-editor-react__richtext-content h3',
        '.markdown-editor-react__richtext-content h4',
        '.markdown-editor-react__richtext-content h5',
        '.markdown-editor-react__richtext-content h6',
        '.markdown-editor-react__richtext-content p',
        '.markdown-editor-react__richtext-content li',
        '.markdown-editor-react__richtext-content blockquote',
        '.markdown-editor-react__richtext-content ul',
        '.markdown-editor-react__richtext-content ol',
        '.markdown-editor-react__richtext-content table',
        '.markdown-editor-react__richtext-content table th',
        '.markdown-editor-react__richtext-content table td',
        /* Cursor Canvas document (#root host) */
        '#root p',
        '#root li',
        '#root h1',
        '#root h2',
        '#root h3',
        '#root h4',
        '#root h5',
        '#root h6',
        '#root blockquote',
        '#root td',
        '#root th',
        '#root label',
        '#root button',
        '#root a',
        '#root [data-cursor-rtl-canvas-text="true"]'
    ].join(', ');

    // Native VS Code Agent/Copilot chat, including Codex in the Agents window.
    // Scope Markdown to chat so editor previews and unrelated UI retain ownership.
    var VSCODE_TEXT_SELECTOR = [
        '.chat-request-text', '.chat-thinking-text', '.chat-thinking-title-detail-text',
        '.chat-question-title', '.chat-question-description', '.chat-question-detailed-message',
        '.chat-question-list-item', '.chat-question-list-label-title', '.chat-question-list-label-desc',
        '.chat-question-summary-question-value', '.chat-question-summary-answer-value',
        '.chat-question-summary-option-label', '.chat-question-summary-option-details',
        '.chat-question-freeform-textarea', '.chat-confirmation-widget-title-inner',
        '.chat-confirmation-widget-message', '.chat-todo-list-widget .todo-content',
        '.chat-todo-list-widget .todo-list-title',
        '.agent-session-title', '.agent-session-chat-title', '.agent-session-description',
        '.session-title', '.session-chat-title', '.session-description',
        '.agent-feedback-widget-text', '.agent-feedback-widget-reply-text'
    ].concat(['p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'table', 'th', 'td'].map(function(tag) {
        return '.interactive-session .rendered-markdown ' + tag;
    })).join(', ');
    DIR_SELECTOR += ', ' + VSCODE_TEXT_SELECTOR;

    // Streaming prose must not be reclassified by a delayed majority scan.
    // Native plaintext resolves each paragraph from its first strong character
    // before paint; start alignment follows that same paragraph base direction.
    // Keep these rules in the stylesheet so newly streamed nodes work immediately.
    var VSCODE_NATIVE_TEXT_SELECTOR = [
        '.chat-request-text', '.chat-thinking-text', '.chat-thinking-title-detail-text'
    ].concat(['p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'th', 'td'].map(function(tag) {
        return '.interactive-session .rendered-markdown ' + tag;
    })).join(', ');
    style.textContent += '\n' + VSCODE_NATIVE_TEXT_SELECTOR + ' { unicode-bidi: plaintext !important; text-align: start !important; }\n';

    // Grok Build only. The attribute is absent on the IDE workbench, VS Code,
    // and Antigravity, so these rules cannot restyle the older surfaces.
    style.textContent += [
        'html[data-cursor-rtl-grok] [data-composer-editor] .ProseMirror :is(p, li, h1, h2, h3, h4, h5, h6, blockquote) {',
        '  unicode-bidi: isolate !important;',
        '  text-align: start !important;',
        '}',
        'html[data-cursor-rtl-grok] :is(',
        '  .mg-queue-label,',
        '  [data-component="plan-todos"] textarea,',
        '  [data-todo-id] textarea,',
        '  .ui-rich-text-editor .ProseMirror,',
        '  .ui-rich-text-editor .ProseMirror :is(p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th),',
        '  [data-plan-execution-card] span',
        ') {',
        '  unicode-bidi: plaintext !important;',
        '  text-align: start !important;',
        '}'
    ].join('\n') + '\n';

    /* Containers whose children manage their own DOM (mermaid diagrams and most
       TipTap editors). Plan-rendered TipTap content and Agent Window prompt input
       are allowed below because they need per-element direction while editing. */
    var SCAN_EXCLUDE = '.node-mermaid, .tiptap.ProseMirror';
    var TIPTAP_PLAN_ALLOW = '.plan-editor .tiptap.ProseMirror, .ui-plan-editor .tiptap.ProseMirror, .ui-rich-text-editor.plan-editor__richtext .tiptap.ProseMirror, .markdown-editor-react .tiptap.ProseMirror, .markdown-editor-react .ProseMirror';
    var TIPTAP_PROMPT_ALLOW = '.ui-prompt-input .tiptap.ProseMirror, .agent-prompt-input-root .tiptap.ProseMirror, .composer-questionnaire-toolbar .tiptap.ProseMirror';
    var CODE_EXCLUDE = 'code, pre, .markdown-code-outer-container, .cursor-code-block-content, .markdown-lexical-editor-code-block, kbd, samp, [data-code]';
    var PLAN_CONTEXT = '.plan-editor, .ui-plan-editor, .ui-rich-text-editor.plan-editor__richtext, .markdown-editor-react';
    var CANVAS_MEDIA_EXCLUDE = 'svg, canvas, img, video, audio';

    function isExcludedElement(el) {
        if (!el) return false;
        if (el.closest(CODE_EXCLUDE)) return true;
        if (el.closest(CANVAS_MEDIA_EXCLUDE)) return true;
        if (el.closest('.xterm, .chat-codeblock, .monaco-diff-editor')) return true;
        // Monaco owns input layout, cursor geometry and composition. Mutating
        // its rendered prompt lines makes typing jump as it redraws those lines.
        if (el.closest('.interactive-input-editor, .sessions-chat-editor')) return true;
        if (el.closest('.monaco-editor') && !el.closest(PLAN_CONTEXT)) return true;
        if (el.closest('.node-mermaid')) return true;
        var tiptap = el.closest('.tiptap.ProseMirror');
        return Boolean(tiptap && !tiptap.closest(TIPTAP_PLAN_ALLOW) && !tiptap.closest(TIPTAP_PROMPT_ALLOW));
    }

    // Mark leaf text nodes inside Canvas #root so mixed English/Persian blocks
    // get per-element direction even when the SDK uses anonymous <div>/<span>.
    function markCanvasTextLeaves(root) {
        if (!isCanvasDocument || !root || !root.querySelectorAll) return;
        var mount = root.querySelector ? (root.id === 'root' ? root : root.querySelector('#root')) : null;
        if (!mount && root === document) mount = document.getElementById('root');
        if (!mount) return;
        var candidates = mount.querySelectorAll('div, span, p, li, h1, h2, h3, h4, h5, h6, td, th, label, button, a');
        for (var i = 0; i < candidates.length; i++) {
            var el = candidates[i];
            try {
                if (isExcludedElement(el)) continue;
                if (el.children && el.children.length > 0) {
                    // Prefer elements that have their own direct text (not just wrappers)
                    var direct = '';
                    for (var c = 0; c < el.childNodes.length; c++) {
                        if (el.childNodes[c].nodeType === 3) direct += el.childNodes[c].textContent || '';
                    }
                    if (!direct.trim()) continue;
                }
                var text = (el.textContent || '').trim();
                if (!text) continue;
                if (text.length > 4000) continue;
                el.setAttribute('data-cursor-rtl-canvas-text', 'true');
            } catch (e) {}
        }
    }

    /* Plan ProseMirror content is direction-managed exclusively through generated
       CSS (see applyPlanDir). Writing a `dir` attribute into ProseMirror-owned DOM
       makes ProseMirror revert the change and re-render its node views (e.g. the
       mermaid diagram), which produces a scan -> dir write -> ProseMirror reset
       loop that flickers the diagram. Never set `dir` directly inside it. */
    function isInsidePlanEditorContent(el) {
        if (!el || !el.closest) return false;
        var proseMirror = el.closest('.ProseMirror');
        return Boolean(proseMirror && proseMirror.closest(PLAN_CONTEXT));
    }

    var scanTimer = null;
    var observedRoots = new WeakSet();
    var planRootCounter = 0;
    var lastPlanStyleText = null;
    /* Hebrew, Arabic (incl. supplement/extended/presentation forms), Syriac
       (0700-074F), Thaana (0780-07BF), N'Ko (07C0-07FF). */
    var RTL_TEXT = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u0780-\u07BF\u07C0-\u07FF\u0870-\u089F\u08A0-\u08FF\uFB1D-\uFB4F\uFB50-\uFDFF\uFE70-\uFEFE]/g;
    var LTR_TEXT = /[A-Za-z]/g;

    function isExcludedMutation(mutation) {
        if (mutation.type === 'characterData' ||
            (mutation.type === 'childList' && Array.prototype.every.call(mutation.addedNodes, function(node) { return node.nodeType === 3; }))) {
            var parent = mutation.target && (mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement);
            if (parent && parent.closest(VSCODE_NATIVE_TEXT_SELECTOR)) return true;
        }
        if (mutation.type === 'childList') {
            for (var i = 0; i < mutation.addedNodes.length; i++) {
                var added = mutation.addedNodes[i];
                if (!added || added.nodeType !== 1) continue;
                if (!isExcludedElement(added)) return false;
                if (added.querySelectorAll) {
                    var nested = added.querySelectorAll(DIR_SELECTOR);
                    for (var j = 0; j < nested.length; j++) {
                        if (!isExcludedElement(nested[j])) return false;
                    }
                }
            }
        }
        var target = mutation.target;
        if (!target) return false;
        var el = target.nodeType === 1 ? target : target.parentElement;
        return isExcludedElement(el);
    }

    function discoverShadowRoots(mutations) {
        for (var i = 0; i < mutations.length; i++) {
            var m = mutations[i];
            if (m.type !== 'childList') continue;
            for (var j = 0; j < m.addedNodes.length; j++) {
                var added = m.addedNodes[j];
                if (!added || added.nodeType !== 1) continue;
                if (added.shadowRoot && !observedRoots.has(added.shadowRoot)) {
                    attachObserver(added.shadowRoot);
                }
                if (added.querySelectorAll) {
                    var nested = added.querySelectorAll('*');
                    for (var k = 0; k < nested.length; k++) {
                        if (nested[k].shadowRoot && !observedRoots.has(nested[k].shadowRoot)) {
                            attachObserver(nested[k].shadowRoot);
                        }
                    }
                }
            }
        }
    }

    function attachObserver(root) {
        if (!root || observedRoots.has(root)) return;
        observedRoots.add(root);
        var mo = new MutationObserver(function(mutations) {
            var dominated = true;
            for (var i = 0; i < mutations.length; i++) {
                if (!isExcludedMutation(mutations[i])) {
                    dominated = false;
                    break;
                }
            }
            discoverShadowRoots(mutations);
            if (!dominated) scheduleScan();
        });
        mo.observe(root, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'data-state']
        });
    }

    function attachAllCurrentShadowObservers() {
        var all = document.querySelectorAll('*');
        for (var i = 0; i < all.length; i++) {
            var sr = all[i].shadowRoot;
            if (sr && !observedRoots.has(sr)) {
                attachObserver(sr);
            }
        }
    }

    var appliedCount = 0;
    function getMatches(text, pattern) {
        return text.match(pattern) || [];
    }

    function getLtrTokenWeight(token) {
        if (/[._/\\:]/.test(token)) return 0.25;
        if (/^[A-Z0-9-]{2,}$/.test(token)) return 0.5;
        if (/^[a-z]+[A-Z]/.test(token)) return 0.5;
        return 1;
    }

    function getTextDir(text) {
        var value = text || '';
        var rtlRuns = getMatches(value, RTL_TEXT);
        var ltrTokens = getMatches(value, /[A-Za-z][A-Za-z0-9._/\\:-]*/g);
        if (rtlRuns.length === 0) return 'ltr';
        if (ltrTokens.length === 0) return 'rtl';

        var rtlScore = rtlRuns.length * 1.5;
        var ltrScore = 0;
        for (var i = 0; i < ltrTokens.length; i++) {
            ltrScore += getLtrTokenWeight(ltrTokens[i]);
        }
        return rtlScore >= ltrScore ? 'rtl' : 'ltr';
    }

    function getMajorityDir(els) {
        var rtlCount = 0;
        var ltrCount = 0;
        for (var i = 0; i < els.length; i++) {
            var dir = getTextDir(els[i].textContent || '');
            if (dir === 'rtl') rtlCount++;
            else ltrCount++;
        }
        return rtlCount > ltrCount ? 'rtl' : 'ltr';
    }

    function getListDir(el) {
        var items = el.querySelectorAll(':scope > li');
        return items.length > 0 ? getMajorityDir(items) : getTextDir(el.textContent || '');
    }

    function getTableDir(el) {
        var cells = el.querySelectorAll(':scope th, :scope td');
        return cells.length > 0 ? getMajorityDir(cells) : getTextDir(el.textContent || '');
    }

    function getElementText(el) {
        if (!el) return '';
        if (typeof el.value === 'string') return el.value;
        return el.textContent || '';
    }

    function isQuestionnaireContainer(el) {
        if (!el || !el.matches) return false;
        return el.matches(
            '#composer-toolbar-section, .composer-questionnaire-toolbar, ' +
            '.composer-questionnaire-toolbar-questions, .composer-questionnaire-toolbar-question, ' +
            '.user-questionnaire-question-text, .user-questionnaire-answer-text, ' +
            '.ui-tray, .ui-tray-header, .ui-tray-step, .ui-tray-step__title, ' +
            '.ui-tray-option, .ui-tray-option__label, .ui-tray-actions, ' +
            '.agent-panel-followup-header-tray-stack, .ui-prompt-input-header-tray__tray'
        );
    }

    function isQuestionnaireOptionLabel(el) {
        return el.matches && el.matches(
            '.ui-tray-option__label, .composer-questionnaire-toolbar-option-label'
        );
    }

    function isQuestionnaireOption(el) {
        return el.matches && el.matches(
            '.ui-tray-option, .composer-questionnaire-toolbar-option'
        );
    }

    function getQuestionnaireOptionDir(el) {
        if (isQuestionnaireOptionLabel(el)) {
            return getTextDir(getElementText(el));
        }
        if (isQuestionnaireOption(el)) {
            var label = el.querySelector(
                '.ui-tray-option__label, .composer-questionnaire-toolbar-option-label'
            );
            if (label) return getTextDir(getElementText(label));
        }
        return null;
    }

    function getQuestionnaireDir(el) {
        var questions = el.querySelectorAll(
            '.composer-questionnaire-toolbar-question-label, ' +
            '.user-questionnaire-question-text, .ui-tray-step__title'
        );
        if (questions.length > 0) return getMajorityDir(questions);

        var answers = el.querySelectorAll('.user-questionnaire-answer-text');
        if (answers.length > 0) return getMajorityDir(answers);

        var ps = el.querySelectorAll('p');
        if (ps.length > 0) return getMajorityDir(ps);

        return getTextDir(getElementText(el));
    }

    function getDesiredDir(el) {
        /* The history search box is a real <input>: typing changes only its
           value (no DOM mutation), so a scan-time rtl/ltr decision would go
           stale. dir="auto" lets the browser follow the value natively. */
        if (el.matches && el.matches('.compact-agent-history-search-input, .chat-question-freeform-textarea')) return 'auto';
        // Prose descendants have no extension-owned dir attributes, allowing
        // native auto direction on list/table containers to inspect their text.
        if (el.matches('ol, ul, table') && el.matches(VSCODE_TEXT_SELECTOR)) return 'auto';
        if (el.matches && el.matches('ol, ul')) return getListDir(el);
        if (el.matches && el.matches('table')) return getTableDir(el);
        var optionDir = getQuestionnaireOptionDir(el);
        if (optionDir) return optionDir;
        if (isQuestionnaireContainer(el)) return getQuestionnaireDir(el);
        return getTextDir(getElementText(el));
    }

    function setManagedDirection(el, desiredDir) {
        if (el.matches(VSCODE_TEXT_SELECTOR)) el.setAttribute('data-cursor-rtl-vscode', 'true');
        el.setAttribute('dir', desiredDir);
    }

    function shouldKeepQuestionnaireDir(el, currentDir, desiredDir) {
        if (!el.matches || currentDir !== 'rtl' || desiredDir !== 'ltr') return false;
        if (el.matches('.user-questionnaire-question-text')) {
            return getMatches(getElementText(el), RTL_TEXT).length > 0;
        }
        return false;
    }

    function applyManagedDir(el) {
        if (isExcludedElement(el)) return false;
        if (isInsidePlanEditorContent(el)) return false;
        if (el.matches(VSCODE_NATIVE_TEXT_SELECTOR)) return false;
        var desiredDir = getDesiredDir(el);
        var currentDir = el.getAttribute('dir');
        if (el.matches(VSCODE_TEXT_SELECTOR) && !el.hasAttribute('data-cursor-rtl-vscode')) {
            el.setAttribute('data-cursor-rtl-vscode', 'true');
        }
        if (currentDir === desiredDir) {
            return false;
        }
        if (shouldKeepQuestionnaireDir(el, currentDir, desiredDir)) {
            return false;
        }
        setManagedDirection(el, desiredDir);
        appliedCount++;
        return true;
    }

    function applyDir(els) {
        for (var i = 0; i < els.length; i++) {
            try {
                applyManagedDir(els[i]);
            } catch (e) {}
        }
    }

    function ensurePlanRootId(root) {
        var id = root.getAttribute('data-cursor-rtl-plan-root');
        if (id) return id;
        id = String(++planRootCounter);
        root.setAttribute('data-cursor-rtl-plan-root', id);
        return id;
    }

    function getElementIndex(el) {
        var index = 1;
        var sibling = el.previousElementSibling;
        while (sibling) {
            index++;
            sibling = sibling.previousElementSibling;
        }
        return index;
    }

    function getPlanRelativeSelector(el, boundary) {
        var parts = [];
        var current = el;
        while (current && current !== boundary) {
            if (current.nodeType !== 1) return '';
            parts.unshift(current.tagName.toLowerCase() + ':nth-child(' + getElementIndex(current) + ')');
            current = current.parentElement;
        }
        return current === boundary ? parts.join(' > ') : '';
    }

    function getEditorCssSelector(editor) {
        if (!editor || !editor.classList) return '.ProseMirror';
        if (editor.classList.contains('tiptap')) return '.tiptap.ProseMirror';
        if (editor.classList.contains('markdown-editor-react__richtext-content')) {
            return '.markdown-editor-react__richtext-content';
        }
        return '.ProseMirror';
    }

    function appendPlanDirectionRule(rules, rootId, editor, el) {
        if (isExcludedElement(el)) return;
        var desiredDir = getDesiredDir(el);
        var relativeSelector = getPlanRelativeSelector(el, editor);
        if (!relativeSelector) return;
        rules.push(
            '[data-cursor-rtl-plan-root="' + rootId + '"] ' + getEditorCssSelector(editor) + ' > ' +
            relativeSelector +
            ' { direction: ' + desiredDir + ' !important; unicode-bidi: isolate !important; text-align: start !important; }'
        );
    }

    function applyPlanDir() {
        var roots = document.querySelectorAll(PLAN_CONTEXT);
        var selector = [
            'h1',
            'h2',
            'h3',
            'h4',
            'h5',
            'h6',
            'p',
            'blockquote',
            'ol',
            'ul',
            'li',
            'table',
            'th',
            'td'
        ].join(', ');
        var rules = [];
        for (var i = 0; i < roots.length; i++) {
            var rootId = ensurePlanRootId(roots[i]);
            var editors = roots[i].querySelectorAll('.tiptap.ProseMirror, .ProseMirror');
            for (var e = 0; e < editors.length; e++) {
                var editor = editors[e];
                if (isExcludedElement(editor)) continue;
                var editorDir = getDesiredDir(editor);
                rules.push(
                    '[data-cursor-rtl-plan-root="' + rootId + '"] ' + getEditorCssSelector(editor) +
                    ' { direction: ' +
                    editorDir +
                    ' !important; text-align: start !important; }'
                );
                var planEls = editor.querySelectorAll(selector);
                for (var p = 0; p < planEls.length; p++) {
                    try {
                        appendPlanDirectionRule(rules, rootId, editor, planEls[p]);
                    } catch (e) {}
                }
            }
            var els = roots[i].querySelectorAll(selector);
            for (var j = 0; j < els.length; j++) {
                try {
                    if (!els[j].closest('.tiptap.ProseMirror')) {
                        applyManagedDir(els[j]);
                    }
                } catch (e) {}
            }
        }
        var nextPlanStyle = rules.join('\n');
        if (nextPlanStyle !== lastPlanStyleText) {
            lastPlanStyleText = nextPlanStyle;
            planStyle.textContent = nextPlanStyle;
        }
    }

    function clearAskQuestionChromeDir(root) {
        try {
            var chrome = root.querySelectorAll(
                '.composer-ask-question-tool-call-block, ' +
                '.composer-ask-question-tool-call-block .composer-tool-call-block-card, ' +
                '.composer-ask-question-tool-call-block .composer-tool-call-simple-layout-body, ' +
                '.composer-ask-question-tool-call-block .user-questionnaire-answers-body, ' +
                '.composer-ask-question-tool-call-block .user-questionnaire-answer-item'
            );
            for (var i = 0; i < chrome.length; i++) {
                if (chrome[i].hasAttribute('dir')) {
                    chrome[i].removeAttribute('dir');
                }
            }
        } catch (e) {}
    }

    var TODO_CONTAINER_SELECTOR = '.ui-todo-list, .ui-todo-list-container, .plan-todos-section, .plan-todos-section__phase, .plan-todos-section__phase-list';
    var TODO_LEAF_SELECTOR = '.ui-todo-item, .ui-todo-item__content, .plan-todo__row, .plan-list-row.plan-todo__row, .plan-list-row__text, .plan-todo__content--expandable, .plan-todos-section__phase-header';

    function paintTextDir(el, dir) {
        if (!el || !el.style) return;
        if (el.getAttribute('dir') !== dir) el.setAttribute('dir', dir);
        el.style.setProperty('direction', dir, 'important');
        el.style.setProperty('text-align', dir === 'rtl' ? 'right' : 'left', 'important');
        el.style.setProperty('unicode-bidi', 'isolate', 'important');
    }

    function todoContainerDir(el) {
        var items = el.querySelectorAll('.ui-todo-item, .plan-todo__row');
        if (!items.length) return getTextDir(getElementText(el));
        var rtl = 0;
        var ltr = 0;
        for (var i = 0; i < items.length; i++) {
            if (getTextDir(getElementText(items[i])) === 'rtl') rtl++;
            else ltr++;
        }
        return rtl >= ltr && rtl > 0 ? 'rtl' : 'ltr';
    }

    function forceTodoLists(root) {
        if (!root || !root.querySelectorAll) return;
        try {
            var containers = root.querySelectorAll(TODO_CONTAINER_SELECTOR);
            for (var i = 0; i < containers.length; i++) {
                paintTextDir(containers[i], todoContainerDir(containers[i]));
            }
            var leaves = root.querySelectorAll(TODO_LEAF_SELECTOR);
            for (var j = 0; j < leaves.length; j++) {
                var el = leaves[j];
                if (el.closest && el.closest('.plan-todo__status-indicator, .plan-todo__trailing, .plan-todo__assignment')) continue;
                var dir = getTextDir(getElementText(el));
                paintTextDir(el, dir);
                if (el.matches && el.matches('.ui-todo-item, .plan-todo__row') && el.firstElementChild) {
                    paintTextDir(el.firstElementChild, dir);
                }
            }
        } catch (e) {}
    }

    function planCardScope(card) {
        var scope = card.getRootNode ? card.getRootNode() : document;
        return scope && scope.getElementById ? scope : document;
    }

    function planTodoContentSpan(row) {
        var kids = row.children;
        if (!kids) return null;
        for (var c = kids.length - 1; c >= 0; c--) {
            if (kids[c].tagName === 'SPAN') return kids[c];
        }
        return null;
    }

    function applyPlanTodoList(list) {
        var box = list.firstElementChild || list;
        var rows = box.children;
        if (!rows) return;
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];
            var span = planTodoContentSpan(row);
            if (!span) continue;
            var dir = getTextDir(span.textContent || '');
            paintTextDir(span, dir);
            paintTextDir(row, dir);
            row.style.setProperty('display', 'flex', 'important');
            row.style.setProperty('flex-direction', 'row', 'important');
            row.style.setProperty('justify-content', 'flex-start', 'important');
            row.style.setProperty('align-items', 'flex-start', 'important');
            span.style.setProperty('flex', '1 1 auto', 'important');
            span.style.setProperty('min-width', '0', 'important');
        }
    }

    function pinPlanCardTitlesLtr(card) {
        if (card.hasAttribute('data-rtl-cursor-plan-card')) {
            card.removeAttribute('data-rtl-cursor-plan-card');
        }
        var buttons = card.querySelectorAll('button[aria-label^="Plan progress:"]');
        for (var b = 0; b < buttons.length; b++) {
            var btn = buttons[b];
            paintTextDir(btn, 'ltr');
            btn.style.setProperty('justify-content', 'flex-start', 'important');
            var kids = btn.children;
            for (var k = 0; k < kids.length; k++) {
                var kid = kids[k];
                if (!kid || kid.tagName !== 'SPAN') continue;
                if (kid.querySelector && kid.querySelector('svg')) continue;
                var label = (kid.textContent || '').trim();
                if (!label || label.indexOf('To-dos') !== -1 || getTextDir(label) === 'ltr') {
                    paintTextDir(kid, 'ltr');
                }
            }
        }
        var icons = card.querySelectorAll('span[aria-hidden="true"]');
        for (var i = 0; i < icons.length; i++) {
            var iconSpan = icons[i];
            if (iconSpan.closest && iconSpan.closest('button')) continue;
            var headerContent = iconSpan.parentElement;
            if (!headerContent || headerContent === card) continue;
            paintTextDir(headerContent, 'ltr');
            headerContent.style.setProperty('justify-content', 'flex-start', 'important');
            var headerBar = headerContent.parentElement;
            if (headerBar && headerBar !== card) {
                paintTextDir(headerBar, 'ltr');
                headerBar.style.setProperty('justify-content', 'flex-start', 'important');
            }
            var spans = headerContent.children;
            for (var s = 0; s < spans.length; s++) {
                if (spans[s].tagName !== 'SPAN' || spans[s] === iconSpan) continue;
                paintTextDir(spans[s], 'ltr');
            }
            break;
        }
    }

    function forcePlanExecutionCards(root) {
        if (!root || !root.querySelectorAll) return;
        try {
            var cards = root.querySelectorAll('[data-plan-execution-card]');
            for (var i = 0; i < cards.length; i++) {
                var card = cards[i];
                pinPlanCardTitlesLtr(card);
                var buttons = card.querySelectorAll('button[aria-label^="Plan progress:"]');
                for (var b = 0; b < buttons.length; b++) {
                    var id = buttons[b].getAttribute('aria-controls');
                    if (!id) continue;
                    var list = planCardScope(card).getElementById(id);
                    if (list) applyPlanTodoList(list);
                }
            }
        } catch (e) {}
    }

    function scanRoot(root) {
        try {
            clearAskQuestionChromeDir(root);
            markCanvasTextLeaves(root);
            var els = root.querySelectorAll(DIR_SELECTOR);
            applyDir(els);
            forceTodoLists(root);
            forcePlanExecutionCards(root);
        } catch (e) {}
    }

    function walkShadows(root, fn) {
        fn(root);
        var all = root.querySelectorAll('*');
        for (var i = 0; i < all.length; i++) {
            var sr = all[i].shadowRoot;
            if (sr) {
                walkShadows(sr, fn);
            }
        }
    }

    // --- Editor RTL (code editor direction) --------------------------------
    // Extends the same content detection used for chat/plan to Cursor's code
    // editor (Monaco). For each open editor we sample its visible lines, run
    // the shared getMajorityDir() scorer, and mark the editor RTL only when its
    // content is RTL-dominant — English/code editors are left untouched, so
    // this is safe to run automatically. A data attribute (not a class) is
    // used because Monaco rewrites the editor element's className.
    //
    // Mode comes from window.__cursorRtlConfig.editorRtl at inject time and can
    // be updated live by the loader via window.__cursorRtlSetEditorMode():
    //   'auto'   – direction follows each editor's dominant language (default)
    //   'always' – force every code editor RTL
    //   'off'    – never touch the code editor
    var EDITOR_EXCLUDE_SELECTOR = [
        '.interactive-input-editor',
        '.sessions-chat-editor',
        '.composer-rendered-message',
        '.markdown-root',
        '.markdown-section',
        '.markdown-lexical-editor-container',
        '.markdown-code-outer-container',
        '.cursor-code-block-content',
        '.plan-editor',
        '.ui-plan-editor',
        '.markdown-editor-react',
        '.aislash-editor-input',
        '.aislash-editor-input-readonly',
        '.ui-prompt-input-editor__input',
        '.ui-prompt-input-tiptap-readonly__content'
    ].join(', ');

    var EDITOR_LINE_SAMPLE = 80;
    var editorMode = 'auto';
    try {
        if (window.__cursorRtlConfig && typeof window.__cursorRtlConfig.editorRtl === 'string') {
            editorMode = window.__cursorRtlConfig.editorRtl;
        }
    } catch (e) {}

    function normalizeEditorMode(mode) {
        return (mode === 'auto' || mode === 'always' || mode === 'off') ? mode : 'auto';
    }

    function isFileEditor(editor) {
        if (!editor || !editor.closest) return false;
        // Skip chat/plan/markdown/code-block Monaco instances — those are
        // handled elsewhere and should stay LTR.
        return !editor.closest(EDITOR_EXCLUDE_SELECTOR);
    }

    function detectEditorDir(editor) {
        var lines = editor.querySelectorAll('.view-line');
        if (!lines.length) return 'ltr';
        var sample = [];
        var limit = Math.min(lines.length, EDITOR_LINE_SAMPLE);
        for (var i = 0; i < limit; i++) {
            sample.push(lines[i]);
        }
        return getMajorityDir(sample);
    }

    function setEditorDir(editor, dir) {
        if (dir === 'rtl') {
            if (editor.getAttribute('data-cursor-rtl-dir') !== 'rtl') {
                editor.setAttribute('data-cursor-rtl-dir', 'rtl');
            }
        } else if (editor.hasAttribute('data-cursor-rtl-dir')) {
            editor.removeAttribute('data-cursor-rtl-dir');
        }
    }

    function applyEditorDir() {
        var mode = normalizeEditorMode(editorMode);
        var editors = document.querySelectorAll('.monaco-editor');
        for (var i = 0; i < editors.length; i++) {
            var editor = editors[i];
            try {
                if (mode === 'off' || !isFileEditor(editor)) {
                    setEditorDir(editor, 'ltr');
                    continue;
                }
                var dir = mode === 'always' ? 'rtl' : detectEditorDir(editor);
                setEditorDir(editor, dir);
            } catch (e) {}
        }
    }

    window.__cursorRtlSetEditorMode = function(mode) {
        editorMode = normalizeEditorMode(mode);
        console.log(RTL_LOG, 'editor RTL mode:', editorMode);
        scanAll();
        return editorMode;
    };

    // Monaco's cursor controller has no RTL mode: pressing the physical
    // left/right arrow always moves by *logical* character order, which reads
    // backwards once we've flipped a line's visuals to RTL. We swap the two
    // horizontal arrows (preserving Shift/Alt/Ctrl/Meta modifiers) but only
    // while the focused editor is one we marked RTL, so LTR/code editors keep
    // their native behaviour. Installed once; guarded against re-injection.
    function installArrowSwap() {
        if (window.__cursorRtlArrowSwapInstalled) return;
        window.__cursorRtlArrowSwapInstalled = true;
        document.addEventListener('keydown', function(e) {
            try {
                if (e.__cursorRtlSwapped) return;
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                if (!e.target || !e.target.closest) return;
                var editor = e.target.closest('.monaco-editor[data-cursor-rtl-dir="rtl"]');
                if (!editor) return;
                var textarea = editor.querySelector('textarea.inputarea');
                if (!textarea) return;
                e.preventDefault();
                e.stopImmediatePropagation();
                var toRight = e.key === 'ArrowLeft';
                var swapKey = toRight ? 'ArrowRight' : 'ArrowLeft';
                var swapCode = toRight ? 39 : 37;
                var swapped = new KeyboardEvent('keydown', {
                    key: swapKey,
                    code: swapKey,
                    bubbles: true,
                    cancelable: true,
                    shiftKey: e.shiftKey,
                    altKey: e.altKey,
                    ctrlKey: e.ctrlKey,
                    metaKey: e.metaKey
                });
                // KeyboardEvent's constructor ignores keyCode/which; Monaco
                // reads them, so define them explicitly.
                Object.defineProperty(swapped, 'keyCode', { get: function() { return swapCode; } });
                Object.defineProperty(swapped, 'which', { get: function() { return swapCode; } });
                swapped.__cursorRtlSwapped = true;
                textarea.dispatchEvent(swapped);
            } catch (err) {}
        }, true);
        console.log(RTL_LOG, 'arrow-key swap installed for RTL editors');
    }
    // --- end Editor RTL ----------------------------------------------------

    function markGrokAuto(el) {
        if (!el || el.getAttribute("dir") === "auto") return;
        el.setAttribute("dir", "auto");
        appliedCount++;
    }

    // dir=auto and plaintext follow only the first strong character, so a
    // Persian paragraph that opens with an English word stays LTR. The older
    // composer used the shared majority score instead.
    function markGrokMajority(el) {
        if (!el) return;
        var text = typeof el.value === "string" && el.value ? el.value : (el.textContent || "");
        var desired = getTextDir(text);
        if (el.getAttribute("dir") === desired) return;
        el.setAttribute("dir", desired);
        appliedCount++;
    }

    var composerStyle = null;
    var lastComposerStyleText = "";

    // ProseMirror drops dir attributes, and plaintext on the editor follows only
    // the first strong character. A stylesheet direction survives both.
    function applyGrokComposerCss() {
        if (!composerStyle) {
            composerStyle = document.createElement("style");
            composerStyle.setAttribute("data-cursor-rtl-composer-style", "true");
            (document.head || document.documentElement).appendChild(composerStyle);
        }
        var rules = [];
        var hosts = document.querySelectorAll("[data-composer-editor]");
        for (var i = 0; i < hosts.length; i++) {
            var host = hosts[i];
            var id = host.getAttribute("data-cursor-rtl-composer");
            if (!id) {
                id = String(i + 1);
                host.setAttribute("data-cursor-rtl-composer", id);
            }
            var editor = host.querySelector(".ProseMirror");
            if (!editor) continue;
            var blocks = editor.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, blockquote");
            var scope = '[data-cursor-rtl-composer="' + id + '"] .ProseMirror';
            if (!blocks.length) {
                var only = getTextDir(editor.textContent || "");
                rules.push(scope + " { direction: " + only + " !important; unicode-bidi: isolate !important; text-align: " + (only === "rtl" ? "right" : "left") + " !important; }");
                continue;
            }
            for (var b = 0; b < blocks.length; b++) {
                var block = blocks[b];
                var dir = getTextDir(block.textContent || "");
                var relative = getPlanRelativeSelector(block, editor);
                if (!relative) continue;
                rules.push(scope + " > " + relative + " { direction: " + dir + " !important; unicode-bidi: isolate !important; text-align: " + (dir === "rtl" ? "right" : "left") + " !important; }");
            }
        }
        var next = rules.join("\n");
        if (next !== lastComposerStyleText) {
            lastComposerStyleText = next;
            composerStyle.textContent = next;
        }
    }

    // Sent chat already has native dir. Queue chrome, the card, and the
    // composer toolbar stay LTR; only the text the rewrite stopped aligning
    // receives dir=auto, which follows the text as it is typed.
    function applyGrokBuildSurfaces(root) {
        if (!root || !root.querySelectorAll) return;
        var protectedSurface = "[data-sent-message-bubble], [data-sent-message], [data-human-message], [data-sent-message-bubble-text]";
        function blocked(el) {
            return Boolean(el.closest && el.closest(protectedSurface));
        }
        // dir=auto on the contenteditable root hides descendant text from its
        // own heuristic, so the caret stays LTR. Mark each block instead. A
        // root with no blocks (or the Plan editor, whose node views reject
        // inner dir writes) keeps a single dir=auto on the editor element.
        var composers = root.querySelectorAll("[data-composer-editor] .ProseMirror");
        for (var i = 0; i < composers.length; i++) {
            var editor = composers[i];
            if (blocked(editor)) continue;
            var blocks = editor.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, blockquote");
            if (!blocks.length) {
                markGrokMajority(editor);
                continue;
            }
            for (var b = 0; b < blocks.length; b++) {
                if (!blocked(blocks[b])) markGrokMajority(blocks[b]);
            }
        }
        var queues = root.querySelectorAll(".mg-queue-label");
        for (var q = 0; q < queues.length; q++) {
            if (!blocked(queues[q])) markGrokAuto(queues[q]);
        }
        var todos = root.querySelectorAll('[data-component="plan-todos"] textarea, [data-todo-id] textarea');
        for (var t = 0; t < todos.length; t++) {
            if (!blocked(todos[t])) markGrokAuto(todos[t]);
        }
        var plans = root.querySelectorAll(".ui-rich-text-editor .ProseMirror");
        for (var p = 0; p < plans.length; p++) {
            if (blocked(plans[p])) continue;
            if (plans[p].closest && plans[p].closest("[data-composer-editor]")) continue;
            markGrokAuto(plans[p]);
        }
        if (root === document || root === document.documentElement) applyGrokComposerCss();
        var cardSpans = root.querySelectorAll("[data-plan-execution-card] span");
        for (var s = 0; s < cardSpans.length; s++) {
            var span = cardSpans[s];
            if (blocked(span)) continue;
            if (span.querySelector && span.querySelector("svg")) continue;
            if (getTextDir(span.textContent || "") !== "rtl") continue;
            markGrokAuto(span);
        }
    }

    function scanAll() {
        if (isGrokBuildDocument) {
            applyGrokBuildSurfaces(document);
            try {
                walkShadows(document.documentElement, applyGrokBuildSurfaces);
            } catch (e) {}
            return;
        }
        scanRoot(document);
        if (!isCanvasDocument) {
            applyPlanDir();
            applyEditorDir();
        }
        try {
            walkShadows(document.documentElement, scanRoot);
        } catch (e) {}
    }

    window.__cursorRtlScanAll = scanAll;
    window.__cursorRtlApplyPlanDir = applyPlanDir;

    function scheduleScan() {
        if (scanTimer) return;
        scanTimer = setTimeout(function() {
            scanTimer = null;
            scanAll();
        }, 150);
    }

    window.addEventListener('focus', scheduleScan);
    document.addEventListener('visibilitychange', scheduleScan);

    attachObserver(document.documentElement);
    attachAllCurrentShadowObservers();
    installArrowSwap();
    scanAll();
    scheduleScan();
    setTimeout(function() {
        scanAll();
        console.log(RTL_LOG, "First scan done, applied dir to", appliedCount, "elements");
    }, 500);
    setTimeout(scanAll, 2000);
    setTimeout(scanAll, 5000);
    setTimeout(function() {
        attachAllCurrentShadowObservers();
        scheduleScan();
        console.log(RTL_LOG, "Total dir attributes applied so far:", appliedCount);
    }, 3000);

    console.log("%c RTL Auto-Detection Active! ", "background: #e91e63; color: #fff; font-size: 14px; padding: 4px; border-radius: 4px;");
})();
