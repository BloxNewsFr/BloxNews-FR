    // ─── Éditeur de contenu ────────────────────────────────────────
    const EDIT_KEY      = 'blox_content_edits_v1';
    const FB_EDITS_REF    = typeof FB_DB !== 'undefined' ? FB_DB.ref('content_edits') : null;
    const FB_UPDATES_REF  = typeof FB_DB !== 'undefined' ? FB_DB.ref('updates')        : null;
    const EDITABLE_SELS = [
        '.news-card__title', '.news-card__eyebrow', '.news-card__badge',
        '.news-card__button:not(.open-modal-btn)',
        '.bulletin-content p', '.bulletin-content h1', '.bulletin-content h2',
        '.bulletin-content h3', '.bulletin-content li',
        '.bulletin-content .highlight', '.bulletin-content .bulletin-meta',
        '.msg-card__title', '.msg-card__stamp', '.msg-card__cipher',
        '.group-card__title', '.category-title',
        '.update-card__title', '.update-card__version',
        '.update-card__date', '.update-card__desc',
        '#updModalTitle', '#updModalVersion', '#updModalDate', '#updModalDesc',
    ];
    const EXCLUDED_SELS = [
        '.site-header', '.site-nav', '.mobile-nav-dropdown',
        '.leaks-tab', '.site-header__icons', '.leaks-banner',
        '.desktop-tabs', '.mnav-chips',
        '.settings-overlay', '#newCardModal', '#deleteCardModal',
        '#groupDrawerOverlay', '.modal-overlay', '.comments-modal-overlay',
        '[class*="edit-panel"]', '#editInlinePopup', '#editImgPopup', '#editModePanel', '#editModeToast',
        '.open-modal-btn', '.post-like-btn', '.social-share', '.actus-like-wrap',
        '.card-comments-toggle', '.discord-login-btn', '.discord-dropdown',
        'button', 'input', 'textarea', 'select',
        '.card-comments-section', '[class*="card-comment-"]',
        '.comment-item', '.comment-reply', '.actus-cc-write',
        '[class*="upd-cc"]', '#updModalComments',
        '.decrypt-panel', '[class*="decrypt-"]',
        '.update-modal__linked-grid', '.update-modal__linked-card',
        '.update-modal__comments', '.update-modal__section-title',
        '.update-card__linked', '.update-card__chip',
        '.update-card__footer', '.update-card__comments-pill',
        '.update-card__open-btn', '.update-card__del-btn',
        '#newCardToast', '.new-badge', '#modalOverlay',
    ];
    let _editMode  = false;
    let _editTarget = null;

    // ── Rendu Markdown léger ─────────────────────────────────────────
    function _hexToRgba(hex, alpha) {
        let value = hex.replace('#','');
        if (value.length === 3) value = value.split('').map(char => char + char).join('');
        const c = parseInt(value, 16);
        const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
        return `rgba(${r},${g},${b},${alpha})`;
    }
    function _highlightInk(hex) {
        let value = String(hex || '').replace('#','');
        if (value.length === 3) value = value.split('').map(char => char + char).join('');
        if (!/^[0-9a-fA-F]{6}$/.test(value)) return '#fff';
        const r = parseInt(value.slice(0,2),16), g = parseInt(value.slice(2,4),16), b = parseInt(value.slice(4,6),16);
        const luminance = (0.299*r + 0.587*g + 0.114*b) / 255;
        return luminance > 0.62 ? '#211d18' : '#fff';
    }
    function renderMarkdown(text) {
        if (!text) return '';
        let h = text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        // Surlignage coloré : ==[#xxxxxx]texte==
        h = h.replace(/==\[#([0-9a-fA-F]{3,6})\](.+?)==/g,
            (m, color, txt) => `<mark class="hl-mark" style="--hlc:#${color}">${txt}</mark>`);
        // Surlignage par défaut : ==texte==
        h = h.replace(/==(.+?)==/g,
            '<mark class="hl-mark" style="--hlc:#ffd000">$1</mark>');
        // Couleur de texte : [#RRGGBB]texte[/]
        h = h.replace(/\[#([0-9a-fA-F]{3,8})\]([\s\S]+?)\[\/\]/g,
            (m, color, txt) => `<span style="color:#${color}">${txt}</span>`);
        h = h.replace(/__(.+?)__/g, '<u>$1</u>');
        h = h.replace(/~~(.+?)~~/g, '<s>$1</s>');
        h = h.replace(/\*(.+?)\*/g, '<em>$1</em>');
        h = h.replace(/\n/g, '<br>');
        return h;
    }

    // ── Highlight color — sélecteur natif ────────────────────────────
    let _hlColor = '#ffd000';
    let _fmtHlPending = false;
    let _savedSel = null;

    // Appelé par onmousedown sur chaque bouton fmt — capture la sélection
    // AVANT que le clic ne fasse perdre le focus à la textarea
    function _saveFmtSel(e) {
        e.preventDefault(); // empêche aussi la perte de focus
        const ta = document.getElementById('editInlineTextarea');
        if (ta) _savedSel = { start: ta.selectionStart, end: ta.selectionEnd };
    }

    function toggleHlPicker(e) {
        e.preventDefault(); e.stopPropagation();
        const input = document.getElementById('fmtHlColorInput');
        if (!input) return;
        // Ne pas écraser _savedSel si déjà capturé par _saveFmtSel (onmousedown)
        if (!_savedSel) {
            const ta = document.getElementById('editInlineTextarea');
            if (ta) _savedSel = { start: ta.selectionStart, end: ta.selectionEnd };
        }
        _fmtHlPending = true;
        input.click();
    }

    function pickHlColor(hex) {
        _hlColor = hex;
        const dot = document.getElementById('fmtHlDot');
        if (dot) dot.style.background = hex;
        const ta = document.getElementById('editInlineTextarea');
        if (!ta) return;
        // Utiliser la sélection sauvegardée (le focus était perdu pendant le color picker)
        const s = _savedSel ? _savedSel.start : ta.selectionStart;
        const e = _savedSel ? _savedSel.end   : ta.selectionEnd;
        _savedSel = null;
        const before = ta.value.slice(0, s), after = ta.value.slice(e), sel = ta.value.slice(s, e);
        const isDefault = (hex === '#ffd000');
        const openMark  = isDefault ? '==' : `==[#${hex.replace('#','')}]`;
        if (sel) {
            ta.value = before + openMark + sel + '==' + after;
            ta.focus(); ta.setSelectionRange(s, e + openMark.length + 2);
        } else {
            const ph = '…';
            ta.value = before + openMark + ph + '==' + after;
            ta.focus(); ta.setSelectionRange(s + openMark.length, s + openMark.length + ph.length);
        }
    }

    // ── Couleur de texte — sélecteur natif ──────────────────────────
    let _textColor = '#ff5252';
    let _fmtColorPending = false;

    function toggleTextColorPicker(e) {
        e.preventDefault(); e.stopPropagation();
        const input = document.getElementById('fmtTextColorInput');
        if (!input) return;
        if (!_savedSel) {
            const ta = document.getElementById('editInlineTextarea');
            if (ta) _savedSel = { start: ta.selectionStart, end: ta.selectionEnd };
        }
        _fmtColorPending = true;
        input.click();
    }

    function pickTextColor(hex) {
        _textColor = hex;
        const dot = document.getElementById('fmtTextColorDot');
        if (dot) dot.style.background = hex;
        const ta = document.getElementById('editInlineTextarea');
        if (!ta) return;
        const s = _savedSel ? _savedSel.start : ta.selectionStart;
        const e = _savedSel ? _savedSel.end   : ta.selectionEnd;
        _savedSel = null;
        const before = ta.value.slice(0, s), after = ta.value.slice(e), sel = ta.value.slice(s, e);
        const openMark  = `[#${hex.replace('#','')}]`;
        const closeMark = '[/]';
        if (sel) {
            ta.value = before + openMark + sel + closeMark + after;
            ta.focus(); ta.setSelectionRange(s, e + openMark.length + closeMark.length);
        } else {
            const ph = '…';
            ta.value = before + openMark + ph + closeMark + after;
            ta.focus(); ta.setSelectionRange(s + openMark.length, s + openMark.length + ph.length);
        }
    }

    // ── Insérer un marqueur autour de la sélection ───────────────────
    function fmtWrap(marker) {
        const ta = document.getElementById('editInlineTextarea');
        if (!ta) return;
        // Utiliser _savedSel capturé par onmousedown si disponible
        const s = _savedSel ? _savedSel.start : ta.selectionStart;
        const e = _savedSel ? _savedSel.end   : ta.selectionEnd;
        _savedSel = null;
        const sel = ta.value.slice(s, e), before = ta.value.slice(0, s), after = ta.value.slice(e);
        if (sel) {
            ta.value = before + marker + sel + marker + after;
            ta.focus(); ta.setSelectionRange(s, e + marker.length * 2);
        } else {
            const ph = '…';
            ta.value = before + marker + ph + marker + after;
            ta.focus(); ta.setSelectionRange(s + marker.length, s + marker.length + ph.length);
        }
    }

    function loadEdits() {
        try { return JSON.parse(localStorage.getItem(EDIT_KEY)) || {}; } catch { return {}; }
    }
    function encodeEditPathForFirebase(path) {
        return encodeURIComponent(path).replace(/\./g, '%2E');
    }
    function decodeEditPathFromFirebase(path) {
        try { return decodeURIComponent(path); } catch { return path; }
    }
    function encodeEditsForFirebase(edits) {
        return Object.fromEntries(Object.entries(edits || {}).map(([path, text]) => [
            encodeEditPathForFirebase(path),
            text
        ]));
    }
    function decodeEditsFromFirebase(edits) {
        return Object.fromEntries(Object.entries(edits || {}).map(([path, text]) => [
            decodeEditPathFromFirebase(path),
            text
        ]));
    }
    function saveEdits(obj) {
        if (FB_EDITS_REF && typeof callUpdateRelay === 'function') {
            return callUpdateRelay('saveContentEdits', { edits: encodeEditsForFirebase(obj) }).then(() => {
                try { localStorage.setItem(EDIT_KEY, JSON.stringify(obj)); } catch {}
                return true;
            }).catch(err => {
                const reason = err?.message || 'erreur inconnue';
                console.error('[content_edits] échec de sauvegarde Firebase :', err);
                editLog('err', 'Modification refusée par le relais sécurisé : ' + reason);
                return false;
            });
        }
        return Promise.resolve(false);
    }

    if (FB_EDITS_REF) {
        FB_EDITS_REF.on('value', snap => {
            const fbEdits = decodeEditsFromFirebase(snap.val() || {});
            const merged = { ...loadEdits(), ...fbEdits };
            try { localStorage.setItem(EDIT_KEY, JSON.stringify(merged)); } catch {}
            if (!_editMode) applyStoredEdits();
        }, err => {
            console.error('[content_edits] Firebase inaccessible en lecture :', err);
            editLog('err', 'Firebase inaccessible pour les textes : ' + (err?.message || 'lecture refusée'));
        });
    }

    function getEditPath(el) {
        const parts = [];
        let cur = el;
        while (cur && cur !== document.body) {
            let tag  = cur.tagName.toLowerCase();
            const id = cur.id;
            if (id) { parts.unshift('#' + id); break; }
            const parent = cur.parentNode;
            if (parent) {
                let idx = 0, total = 0;
                for (const child of parent.children) {
                    if (child.tagName !== cur.tagName) continue;
                    total++;
                    if (child === cur) idx = total;
                }
                if (total > 1) tag += ':nth(' + idx + ')';
            }
            parts.unshift(tag);
            cur = parent;
        }
        return parts.join('>');
    }

    let _appliedEditsCache = null;
    const IMG_EDIT_PREFIX = 'img::';
    function applyStoredEdits() {
        const edits = loadEdits();
        const cache = _appliedEditsCache || (_appliedEditsCache = {});
        Object.entries(edits).forEach(([path, text]) => {
            try {
                if (cache[path] === text) return;
                const isImg = path.startsWith(IMG_EDIT_PREFIX);
                const sel = isImg ? path.slice(IMG_EDIT_PREFIX.length) : path;
                const el = document.querySelector(sel.replace(/:nth\((\d+)\)/g, ':nth-of-type($1)'));
                if (!el) return;
                if (isImg) {
                    if (text && el.tagName === 'IMG') el.src = text;
                } else {
                    el.innerHTML = renderMarkdown(text);
                }
                cache[path] = text;
            } catch(e) {}
        });
    }

    // Réapplique les éditions d'image en ignorant le cache
    // (les re-rendus Firebase écrasent le src des images)
    function _reapplyImageEdits() {
        const edits = loadEdits();
        const cache = _appliedEditsCache || (_appliedEditsCache = {});
        Object.entries(edits).forEach(([path, text]) => {
            if (!path.startsWith(IMG_EDIT_PREFIX)) return;
            try {
                const sel = path.slice(IMG_EDIT_PREFIX.length).replace(/:nth\((\d+)\)/g, ':nth-of-type($1)');
                const el = document.querySelector(sel);
                if (el && el.tagName === 'IMG' && text) {
                    if (el.getAttribute('src') !== text) el.src = text;
                    cache[path] = text;
                }
            } catch(e) {}
        });
    }

    function tagEditables(root) {
        const scope = root || document;
        EDITABLE_SELS.forEach(sel => {
            scope.querySelectorAll(sel).forEach(el => {
                if (el.dataset.editable === '1') return;
                // Vérifier si l'élément ou un parent est dans la liste d'exclusion
                let isExcluded = false;
                for (const exclSel of EXCLUDED_SELS) {
                    if (el.matches(exclSel) || el.closest(exclSel)) {
                        isExcluded = true;
                        break;
                    }
                }
                if (isExcluded) return;

                if (!el.dataset.editPath) el.dataset.editPath = getEditPath(el);
                el.dataset.editable = '1';
            });
        });
        // Images de cards éditables (clic → popup changement d'image)
        scope.querySelectorAll('img.news-card__image, img.group-card__image').forEach(img => {
            if (img.dataset.editable === 'img') return;
            let isExcluded = false;
            for (const exclSel of EXCLUDED_SELS) {
                if (img.closest(exclSel)) { isExcluded = true; break; }
            }
            if (isExcluded) return;
            if (!img.dataset.editPath) img.dataset.editPath = getEditPath(img);
            img.dataset.editable = 'img';
        });
    }

    function toggleEditMode() {
        const user = _getDiscordUser();
        if (!_isDiscordEditor(user)) {
            if (_editMode) {
                _editMode = false;
                document.body.classList.remove('edit-mode');
                document.getElementById('editModePanel')?.classList.remove('is-open');
                closeEditInline();
                closeEditImgPopup();
            }
            editLog('err', '⛔ Accès refusé — administrateurs uniquement.');
            return;
        }
        _editMode = !_editMode;
        document.body.classList.toggle('edit-mode', _editMode);
        if (!_editMode && typeof closeUpdateLinkedPicker === 'function') closeUpdateLinkedPicker(null);
        const btn = document.getElementById('editModeToggle');
        if (btn) {
            btn.textContent = _editMode ? 'save' : 'edit';
            btn.style.color = _editMode ? '#ffda00' : '';
        }
        const panel = document.getElementById('editModePanel');
        panel?.classList.toggle('is-open', _editMode);
        if (_editMode) {
            tagEditables();
            editLog('info', '✏️ Mode édition activé — clique sur un texte pour l\'éditer.');
        } else {
            closeEditInline();
            closeEditImgPopup();
            editLog('info', '💤 Mode édition désactivé.');
        }
    }

    function editLog(type, msg) {
        const log = document.getElementById('editLog');
        if (!log) return;
        while (log.childElementCount >= 60) log.firstChild.remove();
        const line = document.createElement('div');
        line.className = 'log-line ' + type;
        line.textContent = '› ' + msg;
        log.appendChild(line);
        log.scrollTop = log.scrollHeight;
    }

    // Capture phase : intercepter AVANT les onclick inline des cards (drawer/modal)
    document.addEventListener('click', e => {
        if (!_editMode) return;
        if (e.target.closest('#editInlinePopup') || e.target.closest('#editImgPopup') || e.target.closest('#editModePanel')) return;
        const el = e.target.closest('[data-editable]');
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (el.dataset.editable === 'img') openEditImgPopup(el, e.clientX, e.clientY);
        else openEditInline(el, e.clientX, e.clientY);
    }, true);

    let _editEl = null;
    function openEditInline(el, x, y) {
        _editEl = el;
        const popup = document.getElementById('editInlinePopup');
        const textarea = document.getElementById('editInlineTextarea');
        if (!popup || !textarea) return;
        // Lire le texte brut (avec marqueurs) depuis le stockage, pas l'innerHTML rendu
        const path = el.dataset.editPath || getEditPath(el);
        const edits = loadEdits();
        if (path in edits) {
            textarea.value = edits[path];
        } else {
            // Reconstruire les sauts de ligne depuis les <br> de l'innerHTML
            const html = el.innerHTML;
            textarea.value = html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
        }
        popup.classList.add('is-open');
        popup.style.display = 'block';
        const pw = 330; const ph = 200;
        let left = Math.min(x + 10, window.innerWidth - pw - 16);
        let top  = Math.min(y + 10, window.innerHeight - ph - 16);
        popup.style.left = left + 'px';
        popup.style.top  = top  + 'px';
        setTimeout(() => { textarea.focus(); textarea.select(); }, 0);
    }
    function closeEditInline() {
        _editEl = null;
        const popup = document.getElementById('editInlinePopup');
        if (popup) { popup.classList.remove('is-open'); popup.style.display = 'none'; }
    }
    function saveEditInline() {
        if (!_editEl) return;
        const rawValue = document.getElementById('editInlineTextarea')?.value;
        if (rawValue === undefined) return;
        const newText = rawValue.replace(/^[ \t]+|[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '');
        const oldText = _editEl.textContent.trim();
        _editEl.innerHTML = renderMarkdown(newText);
        const path  = _editEl.dataset.editPath || getEditPath(_editEl);
        const edits = loadEdits();
        edits[path] = newText;
        if (_appliedEditsCache) _appliedEditsCache[path] = newText;

        // Si l'élément édité est dans le modal update → sauvegarder dans Firebase blox_updates
        const updModalFields = { updModalTitle:'title', updModalVersion:'version', updModalDate:'date', updModalDesc:'fullDesc' };
        if (_editEl.id && updModalFields[_editEl.id] && typeof _updModalCurrent !== 'undefined' && _updModalCurrent && typeof FB_UPDATES_REF !== 'undefined' && FB_UPDATES_REF) {
            const field = updModalFields[_editEl.id];
            callUpdateRelay('editField', { updateId: _updModalCurrent, field, value: newText })
                .then(() => {
                    const upd = UPDATES_DATA.find(u => u.id === _updModalCurrent);
                    if (upd) upd[field] = newText;
                    editLog('ok', `Update sauvegardée : ${field}`);
                })
                .catch(err => editLog('err', 'Erreur de sauvegarde : ' + (err?.message || err)));
        }

        saveEdits(edits).then(savedToFirebase => {
            if (savedToFirebase) editLog('ok', `Sauvegardé Firebase : "${oldText.slice(0,22)}…"`);
            else if (!FB_EDITS_REF) editLog('info', `Sauvegardé localement : "${oldText.slice(0,22)}…"`);
        });
        closeEditInline();
    }

    // ── Édition d'image ──────────────────────────────────────────────
    let _editImgEl = null;

    function openEditImgPopup(img, x, y) {
        _editImgEl = img;
        const popup = document.getElementById('editImgPopup');
        const preview = document.getElementById('editImgPreview');
        const urlInput = document.getElementById('editImgUrl');
        if (!popup || !preview || !urlInput) return;
        const edits = loadEdits();
        const path = IMG_EDIT_PREFIX + (img.dataset.editPath || getEditPath(img));
        const stored = edits[path];
        const curSrc = stored || img.getAttribute('src') || '';
        preview.src = curSrc;
        urlInput.value = curSrc.startsWith('data:') ? '' : curSrc;
        urlInput.placeholder = curSrc.startsWith('data:') ? 'Image intégrée — colle une URL ou un fichier' : 'https://… ou image compressée';
        popup.classList.add('is-open');
        popup.style.display = 'block';
        const pw = 320; const ph = 240;
        popup.style.left = Math.min(x + 10, window.innerWidth - pw - 16) + 'px';
        popup.style.top  = Math.min(y + 10, window.innerHeight - ph - 16) + 'px';
    }

    function closeEditImgPopup() {
        _editImgEl = null;
        const popup = document.getElementById('editImgPopup');
        if (popup) { popup.classList.remove('is-open'); popup.style.display = 'none'; }
        const fi = document.getElementById('editImgFile');
        if (fi) fi.value = '';
    }

    // Compresse une image en JPEG ≤ 1600px, qualité auto jusqu'à ~220 Ko
    function _editImgCompress(dataUrl) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const maxDim = 1600;
                const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(img.width * scale));
                c.height = Math.max(1, Math.round(img.height * scale));
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                let quality = 0.82;
                let out = c.toDataURL('image/jpeg', quality);
                while (out.length > 220_000 && quality > 0.35) {
                    quality -= 0.12;
                    out = c.toDataURL('image/jpeg', quality);
                }
                if (out.length > 250_000) reject(new Error('Image trop lourde même compressée.'));
                else resolve(out);
            };
            img.onerror = () => reject(new Error('Fichier image invalide.'));
            img.src = dataUrl;
        });
    }

    function _editImgFileSelected(input) {
        const file = input.files[0];
        input.value = '';
        if (!file || !_editImgEl) return;
        if (!file.type.startsWith('image/')) {
            editLog('err', 'Fichier refusé : uniquement des images.');
            return;
        }
        const reader = new FileReader();
        reader.onload = e => {
            _editImgCompress(e.target.result).then(dataUrl => {
                const preview = document.getElementById('editImgPreview');
                if (preview) preview.src = dataUrl;
                const urlInput = document.getElementById('editImgUrl');
                if (urlInput) urlInput.value = dataUrl;
                editLog('info', 'Image compressée — clique sur Appliquer.');
            }).catch(err => editLog('err', err.message));
        };
        reader.readAsDataURL(file);
    }

    function saveEditImg() {
        if (!_editImgEl) return;
        const src = (document.getElementById('editImgUrl')?.value || '').trim();
        if (!src) { editLog('err', 'Indique une URL ou choisis un fichier.'); return; }
        if (!/^(https?:\/\/|\.\/|\/|data:image\/)/i.test(src)) {
            editLog('err', 'Source invalide (https, chemin relatif ou data:image attendu).');
            return;
        }
        const img = _editImgEl;
        const path = IMG_EDIT_PREFIX + (img.dataset.editPath || getEditPath(img));
        const oldSrc = img.getAttribute('src') || '';
        img.src = src;
        const edits = loadEdits();
        edits[path] = src;
        if (_appliedEditsCache) _appliedEditsCache[path] = src;
        saveEdits(edits).then(savedToFirebase => {
            if (savedToFirebase) editLog('ok', `Image sauvegardée Firebase : ${oldSrc.slice(-28)}`);
            else if (!FB_EDITS_REF) editLog('info', 'Image appliquée localement.');
        });
        closeEditImgPopup();
    }

    document.addEventListener('change', function(e) {
        if (e.target.id === 'fmtHlColorInput') {
            _hlColor = e.target.value;
            if (_fmtHlPending) {
                _fmtHlPending = false;
                pickHlColor(_hlColor);
            } else {
                const dot = document.getElementById('fmtHlDot');
                if (dot) dot.style.background = _hlColor;
            }
        }
        if (e.target.id === 'fmtTextColorInput') {
            _textColor = e.target.value;
            if (_fmtColorPending) {
                _fmtColorPending = false;
                pickTextColor(_textColor);
            } else {
                const dot = document.getElementById('fmtTextColorDot');
                if (dot) dot.style.background = _textColor;
            }
        }
    });

    // ── Raccourcis clavier dans le popup d'édition ───────────────────
    // Ctrl+B gras · Ctrl+I italique · Ctrl+U souligné · Ctrl+H surlignage
    document.addEventListener('keydown', function(e) {
        if (!_editEl) return;
        const ta = document.getElementById('editInlineTextarea');
        if (document.activeElement !== ta) return;
        if (!(e.ctrlKey || e.metaKey) || e.shiftKey) return;
        const k = e.key.toLowerCase();
        const wraps = { b: '**', i: '*', u: '__' };
        if (wraps[k]) {
            e.preventDefault(); e.stopPropagation();
            _savedSel = { start: ta.selectionStart, end: ta.selectionEnd };
            fmtWrap(wraps[k]);
            _savedSel = null;
        } else if (k === 'h') {
            e.preventDefault(); e.stopPropagation();
            _fmtHlPending = true;
            document.getElementById('fmtHlColorInput')?.click();
        }
    }, true);

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            if (_editImgEl) { closeEditImgPopup(); return; }
            if (_editEl) { closeEditInline(); return; }
        }
        if (e.key === 'Enter' && !e.shiftKey && _editEl) {
            e.preventDefault(); saveEditInline();
        }
    });

    // ══════════════════════════════════════════════════════════════
    //  PERSISTANCE — Cards personnalisées
    // ══════════════════════════════════════════════════════════════
    const CC_KEY = 'blox_custom_cards_v1';
    const FB_CC_REF      = typeof FB_DB !== 'undefined' ? FB_DB.ref('custom_cards')      : null;
    const FB_DELETED_REF = typeof FB_DB !== 'undefined' ? FB_DB.ref('deleted_static_ids') : null;

    // Cards statiques restaurées côté site.
    // Ces IDs peuvent encore figurer dans `deleted_static_ids` (écrit par
    // l'ancien mode suppression) : on les ignore ici pour ne pas dépendre
    // d'une écriture Firebase pour réafficher une card. Le prochain passage
    // du mode suppression pourra nettoyer la base sans re-cacher ces cards.
    const RESTORED_STATIC_IDS = new Set([
        'cat_fruit_celestial_fruit__2'
    ]);
    window.BLOX_RESTORED_STATIC_IDS = RESTORED_STATIC_IDS;

    // `deleted_static_meta` date les suppressions effectuées par le nouveau
    // mode suppression. Une card listée dans RESTORED_STATIC_IDS mais absente
    // de ce nœud provient de l'ancien mode (sans date) : on la réaffiche.
    // Si elle est supprimée à nouveau, la date est écrite et la suppression
    // redevient effective pour tout le monde.
    const _deletedStaticMeta = {};
    window.BLOX_DELETED_STATIC_META = _deletedStaticMeta;

    // ── IDs statiques ──────────────────────────────────────────────
    // On assigne un data-static-id à chaque card statique au chargement
    function _assignStaticIds() {
        document.querySelectorAll('.news-card:not([data-cc-id]), .group-card:not([data-cc-id]), .secret-bulletin:not([data-cc-id])').forEach((card, i) => {
            if (!card.dataset.staticId) {
                const title   = card.querySelector('.news-card__title, .group-card__title, h2')?.textContent?.trim() || '';
                const section = card.closest('[id^="cat-"]')?.id || 'unknown';
                const slug    = (section + '__' + title).toLowerCase()
                    .replace(/[^a-z0-9]+/g, '_').slice(0, 60) + '__' + i;
                card.dataset.staticId = slug;
            }
        });
    }

    // ══════════════════════════════════════════════════════════════
    //  BADGE « NOUVEAU » — durée 72h depuis la création
    // ══════════════════════════════════════════════════════════════
    const NEW_BADGE_KEY = 'blox_leak_new_badges_v1';
    const NEW_BADGE_TTL = 72 * 60 * 60 * 1000; // 72 heures

    function _nbLoad() { try { return JSON.parse(localStorage.getItem(NEW_BADGE_KEY)) || {}; } catch { return {}; } }
    function _nbSave(obj) { try { localStorage.setItem(NEW_BADGE_KEY, JSON.stringify(obj)); } catch {} }

    /** Enregistre le timestamp de création d'une card */
    function _nbRegister(staticId) {
        if (!staticId) return;
        const db = _nbLoad();
        if (!db[staticId]) { db[staticId] = Date.now(); _nbSave(db); }
    }

    /** Renvoie true si la card est encore "nouvelle" */
    function _nbIsNew(staticId) {
        const db = _nbLoad();
        const ts = db[staticId];
        if (!ts) return false;
        const age = Date.now() - ts;
        if (age > NEW_BADGE_TTL) { delete db[staticId]; _nbSave(db); return false; }
        return true;
    }

    /** Injecte le badge dans l'image-wrapper d'une card (news-card ou group-card) */
    function _nbInject(card) {
        if (!card || card.querySelector('.leak-card__new')) return;
        // msg-card : badge dans le header plutôt que dans un image-wrapper
        let wrapper = card.querySelector('.news-card__image-wrapper, .group-card__image-wrapper');
        if (!wrapper && card.classList.contains('msg-card')) {
            wrapper = card.querySelector('.msg-card__header');
        }
        if (!wrapper) return;
        const badge = document.createElement('div');
        badge.className = 'leak-card__new';
        badge.textContent = 'Nouveau';
        // Sur msg-card le header est en position relative — on force absolute
        if (card.classList.contains('msg-card')) {
            badge.style.cssText = 'position:absolute;top:10px;right:14px;z-index:4';
            card.style.position = 'relative';
        }
        wrapper.appendChild(badge);
        const staticId = card.dataset.staticId || card.dataset.ccId;
        const db = _nbLoad();
        const ts = db[staticId];
        if (ts) {
            const remaining = NEW_BADGE_TTL - (Date.now() - ts);
            if (remaining > 0) setTimeout(() => badge.remove(), remaining);
        }
    }

    function _nbApplyAll() {
        document.querySelectorAll('.news-card, .group-card, .msg-card').forEach(card => {
            const sid = card.dataset.staticId || card.dataset.ccId;
            if (sid && _nbIsNew(sid)) _nbInject(card);
        });
    }

    // ── Injection des dates relatives ──────────────────────────
    function _injectDateLabels() {
        document.querySelectorAll('[data-date]').forEach(card => {
            const raw = card.dataset.date;
            if (!raw) return;
            const ts = /^\d+$/.test(raw) ? parseInt(raw, 10) : raw;
            const d = new Date(ts);
            if (isNaN(d.getTime())) return;
            const label = relativeTime(d.toISOString());
            let target = card.querySelector('.news-card__date, .group-card__date, .msg-card__date');
            if (target) {
                target.textContent = label;
                target.title = d.toLocaleString(/^pt-br$/i.test(document.documentElement.lang || '') ? 'pt-BR' : 'fr-FR', { dateStyle:'full', timeStyle:'short' });
                target.setAttribute('aria-label', target.title);
            } else {
                target = document.createElement('div');
                target.className = 'news-card__date';
                target.textContent = label;
                target.title = d.toLocaleString(/^pt-br$/i.test(document.documentElement.lang || '') ? 'pt-BR' : 'fr-FR', { dateStyle:'full', timeStyle:'short' });
                target.setAttribute('aria-label', target.title);
                const eyebrow = card.querySelector('.news-card__eyebrow, .group-card__eyebrow, .msg-card__eyebrow');
                if (eyebrow && eyebrow.parentNode) {
                    eyebrow.parentNode.insertBefore(target, eyebrow.nextSibling);
                }
            }
            if (card.matches('.news-card,.msg-card,.secret-bulletin--firebase') && !card.querySelector('.custom-card-source,.card-source-meta')) {
                const note = document.createElement('div');
                note.className = 'card-source-meta';
                note.textContent = /^pt-br$/i.test(document.documentElement.lang || '')
                    ? 'Fonte não informada · verificação não indicada'
                    : 'Source non indiquée · vérification non renseignée';
                (card.querySelector('.news-card__content,.msg-card__body,.bulletin-content') || target.parentElement).append(note);
            }
        });
    }

    // ── Persistence localStorage (cache local uniquement) ───────────
    function _ccLoad() { try { return JSON.parse(localStorage.getItem(CC_KEY)) || []; } catch { return []; } }
    function _ccSave(cards) { try { localStorage.setItem(CC_KEY, JSON.stringify(cards)); } catch {} }
    function _ccAdd(card) { const c = _ccLoad(); c.push(card); _ccSave(c); }
    function _ccRemove(id) { _ccSave(_ccLoad().filter(c => c.id !== id)); }
    function _ccEsc(s) { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

    // ── Médias historiques ──────────────────────────────────────────
    // Les liens Discord CDN expirent (paramètres ex/is/hm). Les anciens
    // médias ont été ré-hébergés localement ; on réécrit ces URLs pour
    // que les cards restent lisibles sans modifier les données Firebase.
    const LEGACY_MEDIA_MAP = {
        'Screenrecorder-2026-11-14-22-22-02-5432.mp4': './shared/blox_leaks/Screenrecorder-2026-11-14-22-22-02-543~2.mp4',
        'image-2.png': './shared/blox_leaks/venom_troll.png',
        'HYmUNz0WoAACH2w.jpg': './shared/blox_leaks/venom_sneak_peek_1.jpg',
        'HYmUNzyWwAA_aff.jpg': './shared/blox_leaks/venom_sneak_peek_2.jpg',
    };
    function _resolveLegacyMedia(src) {
        if (!src || typeof src !== 'string') return src;
        if (!/(cdn\.discordapp\.com|media\.discordapp\.net)/i.test(src)) return src;
        const clean = src.split('?')[0].split('#')[0];
        const name = clean.slice(clean.lastIndexOf('/') + 1);
        return LEGACY_MEDIA_MAP[name] || src;
    }
    function _mediaPlaceholder(img) {
        if (!img || !img.parentNode) return;
        img.onerror = null;
        img.classList.add('is-media-missing');
        if (img.parentNode.querySelector('.media-missing-note')) return;
        const note = document.createElement('div');
        note.className = 'media-missing-note';
        note.textContent = /^pt-br$/i.test(document.documentElement.lang || '') ? 'Mídia indisponível' : 'Média indisponible';
        note.style.cssText = 'display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:180px;background:rgba(255,255,255,0.04);color:rgba(255,255,255,0.45);font-size:13px;';
        img.parentNode.appendChild(note);
    }

    // ── Miniature vidéo forcée en JS ─────────────────────────────────
    // (fonctionne aussi bien pour un lien classique que pour un data:URL,
    //  contrairement à l'astuce d'URL "#t=0.001" qui ne marche pas sur les data:)
    // Le cache par src évite de re-seeker/re-buffer la vidéo à chaque
    // nouvelle passe de rendu (groupes auto, snapshots Firebase, etc.)
    const _videoPosterCache = {};
    function _captureVideoPoster(video) {
        if (!video || video.dataset.posterSet) return;
        const src = video.getAttribute('src') || '';
        if (src && _videoPosterCache[src]) {
            video.poster = _videoPosterCache[src];
            video.dataset.posterSet = '1';
            return _videoPosterCache[src];
        }
        try {
            if (video.readyState >= 2 && video.videoWidth > 0) {
                const c = document.createElement('canvas');
                const maxW = 640;
                const scale = Math.min(1, maxW / video.videoWidth);
                c.width = Math.round(video.videoWidth * scale);
                c.height = Math.round(video.videoHeight * scale);
                c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
                const dataUrl = c.toDataURL('image/jpeg', 0.7);
                if (dataUrl && dataUrl.length > 500) {
                    if (src) _videoPosterCache[src] = dataUrl;
                    video.poster = dataUrl;
                    video.dataset.posterSet = '1';
                    return dataUrl;
                }
            }
        } catch(e) {}
        return null;
    }
    function _ensureVideoThumbnail(video) {
        if (!video || video.dataset.thumbFixed) return;
        video.dataset.thumbFixed = '1';
        // Poster déjà en cache → l'appliquer sans seeker (pas de buffer)
        const src = video.getAttribute('src') || '';
        if (src && _videoPosterCache[src]) {
            video.poster = _videoPosterCache[src];
            video.dataset.posterSet = '1';
            return;
        }
        const seek = () => {
            try {
                if (video.duration && isFinite(video.duration)) {
                    video.currentTime = Math.min(0.2, video.duration / 2);
                }
            } catch(e) {}
        };
        const tryPoster = () => {
            setTimeout(() => _captureVideoPoster(video), 150);
        };
        if (video.readyState >= 1) {
            seek();
            tryPoster();
        } else {
            video.addEventListener('loadedmetadata', () => {
                seek();
                tryPoster();
            }, { once: true });
        }
    }
    function _ensureAllVideoThumbnails(root) {
        (root || document).querySelectorAll('video.news-card__image').forEach(_ensureVideoThumbnail);
        (root || document).querySelectorAll('video.group-card__image').forEach(_replaceVideoWithThumb);
        (root || document).querySelectorAll('video.group-drawer__item-img').forEach(_replaceVideoWithThumb);
    }
    function _replaceVideoWithThumb(video) {
        if (!video || video.dataset.thumbReplaced) return;
        video.dataset.thumbReplaced = '1';
        const doReplace = () => {
            const dataUrl = _captureVideoPoster(video);
            if (dataUrl) {
                const img = document.createElement('img');
                img.src = dataUrl;
                img.className = video.className;
                img.alt = 'thumbnail';
                img.loading = 'lazy';
                img.style.cssText = video.style.cssText;
                if (video.parentNode) video.parentNode.replaceChild(img, video);
            }
        };
        // Poster déjà en cache → remplacer sans jamais seeker/buffer la vidéo
        const src = video.getAttribute('src') || '';
        if (src && _videoPosterCache[src]) {
            doReplace();
            return;
        }
        const seek = () => {
            try {
                if (video.duration && isFinite(video.duration)) {
                    video.currentTime = Math.min(0.2, video.duration / 2);
                }
            } catch(e) {}
        };
        if (video.readyState >= 1) {
            seek();
            setTimeout(doReplace, 200);
        } else {
            video.addEventListener('loadedmetadata', () => {
                seek();
                setTimeout(doReplace, 200);
            }, { once: true });
        }
    }

    // ── Rendu d'une update card ─────────────────────────────────────
    function _renderUpdateCard(update) {
        const grid = document.getElementById('updatesGrid');
        if (!grid) return;
        if (document.querySelector(`.update-card[onclick="openUpdateModal('${update.id}')"]`)) return;

        const e = _ccEsc;
        const linkedChips = _updateLinkedChipMarkup(update);
        let safeSourceUrl = '';
        try { const parsed = new URL(update.sourceUrl || ''); if (['http:', 'https:'].includes(parsed.protocol)) safeSourceUrl = e(parsed.href); } catch {}
        const isPtBRUpdate = /^pt-br$/i.test(document.documentElement.lang || '');
        const verificationLabel = update.verificationStatus === 'confirmed' ? (isPtBRUpdate ? 'Confirmado pela fonte' : 'Confirmé par la source') : update.verificationStatus === 'rumor' ? (isPtBRUpdate ? 'Rumor · não confirmado' : 'Rumeur · non confirmé') : (isPtBRUpdate ? 'A verificar' : 'À vérifier');
        const sourceMissing = isPtBRUpdate ? 'Fonte não informada' : 'Source non indiquée';
        const sourceMarkup = `<div class="custom-card-source"><span>${e(verificationLabel)}</span>${safeSourceUrl ? ` <a href="${safeSourceUrl}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">${isPtBRUpdate ? 'Fonte ↗' : 'Source ↗'}</a>` : `<span>${sourceMissing}</span>`}</div>`;

        // Utiliser shortDesc pour la card extérieure, avec fallback sur desc pour compatibilité
        const displayDesc = update.shortDesc || update.desc || '';

        const html = `<article class="update-card" data-update-firebase="true" onclick="openUpdateModal('${e(update.id)}')">
            <div class="update-card__cover">
                <span class="update-card__cover-kicker">${isPtBRUpdate ? 'Atualização' : 'Mise à jour'}</span>
                <span class="update-card__version">${e(update.version)}</span>
                <span class="update-card__date">${e(update.date)}</span>
            </div>
            <div class="update-card__body">
                <h2 class="update-card__title">${e(update.title)}</h2>
                <p class="update-card__desc">${e(displayDesc)}</p>
                ${sourceMarkup}
                <div class="update-card__linked">
                    ${linkedChips}
                    <button type="button" class="update-card__linked-add" data-update-id="${e(update.id)}"
                        onclick="openUpdateLinkedPicker(event,this.dataset.updateId)" aria-label="Ajouter des cards liées" title="Lier d’autres cards">+</button>
                </div>
                <div class="update-card__footer">
                    <span class="update-card__comments-pill">
                        <svg class="update-card__comment-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3.5-.7L4 20l1.4-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z"/></svg>
                        <span class="upd-comment-count" data-upd-id="${update.id}">—</span>
                    </span>
                    <span class="update-card__open-btn">Lire le résumé →</span>
                </div>
            </div>
        </article>`;

        grid.insertAdjacentHTML('beforeend', html);

        // Initialiser Firebase pour les commentaires
        _updEnsureFirebase(update.id);
    }

    // ── Rendu d'une card custom (depuis Firebase) ───────────────────
    function _renderOneCard(card) {
        const isPtBRCard = /^pt-br$/i.test(document.documentElement.lang || '');
        const cardText = (fr, pt) => isPtBRCard ? pt : fr;
        const section = document.getElementById(card.sectionId);
        if (!section) return;
        if (document.querySelector(`[data-cc-id="${card.id}"]`)) return;

        // Si la card appartient à un groupe, ne pas la rendre individuellement —
        // elle sera intégrée dans GROUP_DATA par _syncGroupCards
        if ((typeof CARD_GROUP_MAP !== 'undefined' && CARD_GROUP_MAP[card.id]) ||
            (GROUP_BADGE_MAP && GROUP_BADGE_MAP[card.badge])) return;
        let grid = section.querySelector('.news-grid');
        if (!grid) {
            grid = document.createElement('div');
            grid.className = 'news-grid';
            const ref = section.querySelector('.secret-bulletin');
            if (ref) ref.after(grid); else section.appendChild(grid);
        }
        const e = _ccEsc;
        let safeSourceUrl = '';
        try { const parsed = new URL(card.sourceUrl || ''); if (['http:', 'https:'].includes(parsed.protocol)) safeSourceUrl = e(parsed.href); } catch {}
        const verificationLabel = card.verificationStatus === 'confirmed' ? cardText('Confirmé par la source', 'Confirmado pela fonte') : card.verificationStatus === 'rumor' ? cardText('Rumeur · non confirmé', 'Rumor · não confirmado') : cardText('À vérifier', 'A verificar');
        const sourceMissing = cardText('Source non indiquée', 'Fonte não informada');
        const sourceMarkup = `<div class="custom-card-source"><span>${e(verificationLabel)}</span>${safeSourceUrl ? ` <a href="${safeSourceUrl}" target="_blank" rel="noopener noreferrer">${cardText('Source ↗', 'Fonte ↗')}</a>` : `<span>${sourceMissing}</span>`}</div>`;
        let html = '';
        const mediaSrc = _resolveLegacyMedia(card.src || '');

        const _cardTs = card.createdAt
            ? card.createdAt
            : (card.id && card.id.startsWith('cc_') ? parseInt(card.id.slice(3), 10) || Date.now() : Date.now());

        if (card.kind === 'message') {
            // ── Carte MESSAGE — style enquête / dossier ────────────────
            const initials = e(card.msgInitials || card.badge || '?');
            const cipherText = _msgCipher(card.msgText || card.title || '');
            const cardId = 'msg-' + card.id;
            html = `<article class="msg-card" data-cc-id="${card.id}" data-msg-card-id="${e(cardId)}" data-date="${_cardTs}">
                <div class="msg-card__tape"></div>
                <div class="msg-card__scan"></div>
                <div class="msg-card__header">
                    <div class="msg-card__stamp">${initials}</div>
                    <div class="msg-card__meta">
                        <div class="msg-card__eyebrow">📁 ${cardText('Dossier confidentiel', 'Dossiê confidencial')}</div>
                        <div class="msg-card__date">${relativeTime(new Date(_cardTs).toISOString())}</div>
                        <h2 class="msg-card__title">${e(card.title)}</h2>
                        <div class="msg-card__classified">⛔ ${cardText('CLASSIFIÉ', 'CLASSIFICADO')}</div>
                    </div>
                </div>
                <div class="msg-card__body">
                    <div class="msg-card__cipher">${e(cipherText)}</div>
                    ${sourceMarkup}
                </div>
                <div class="msg-card__footer">
                    <button class="msg-card__decrypt-btn" onclick="openDecryptModal('${e(card.id)}', '${e(card.title)}', '${e(mediaSrc || card.msgSrc || '')}')">
                        <span class="msg-card__decrypt-btn__icon">🔓</span>
                        ${cardText('Décrypter', 'Descriptografar')}
                    </button>
                </div>
                <div class="msg-card__bar"></div>
            </article>`;

        } else if (card.kind === 'actus') {
            // ── Carte ACTUS (style secret-bulletin) ───────────────────
            const dateLabel = relativeTime(new Date(_cardTs).toISOString());
            const contentRendered = typeof renderMarkdown === 'function'
                ? renderMarkdown(card.actusText || card.msgText || '')
                : e(card.actusText || '');
            const likeId = 'dossier-' + _plSlug(card.title);
            const actHtml = `<div class="secret-bulletin secret-bulletin--firebase" data-cc-id="${card.id}" data-date="${_cardTs}" style="margin-bottom:24px;">
                <div class="bulletin-topbar">
                    <span class="bulletin-topbar__label">Blox Leaks Network</span>
                    <span class="bulletin-topbar__dot"></span>
                    <span class="bulletin-topbar__label">${cardText('Actus', 'Notícias')}</span>
                    <span class="bulletin-topbar__status" style="animation:none;font-size:10px;color:rgba(255,255,255,0.35);">${dateLabel}</span>
                </div>
                <div class="bulletin-inner">
                <div class="bulletin-header">
                    <h2>${e(card.title)}</h2>
                    <div class="bulletin-meta">${cardText('STATUT : ACTIF', 'STATUS: ATIVO')}<br>${cardText('DATE', 'DATA')} : ${dateLabel}</div>
                </div>
                <div class="bulletin-content">
                    <p>${contentRendered}</p>
                    ${sourceMarkup}
                </div>
                <div class="card-comments-section" data-actus-comment-section="${e(card.id)}">
                    <div class="card-comments-toggle" onclick="this.classList.toggle('is-open');this.nextElementSibling.classList.toggle('is-open')">
                        <div class="card-comments-toggle__icon"><svg class="comment-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3.5-.7L4 20l1.4-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z"/></svg></div>
                        <span class="card-comments-toggle__label">${cardText('Commentaires', 'Comentários')}</span>
                        <span class="card-comments-toggle__count actus-cc-count" data-actus-id="${e(card.id)}">0</span>
                        <span class="card-comments-toggle__arrow">▾</span>
                    </div>
                    <div class="card-comments-body">
                        <div class="card-comment-login actus-cc-login" data-actus-id="${e(card.id)}">
                            <span class="comment-login-icon"><svg class="comment-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9h12a4 4 0 0 1 3.8 5.2l-1 3a2 2 0 0 1-3.3.8L14 14H10l-3.5 4a2 2 0 0 1-3.3-.8l-1-3A4 4 0 0 1 6 9Z"/><path d="M7 11v4m-2-2h4m8-1h.01M18 14h.01"/></svg></span>
                            <div style="flex:1;min-width:0">
                                <div style="font-weight:600;font-size:13px">${cardText('Connecte-toi pour commenter', 'Entre para comentar')}</div>
                                <div class="card-comment-login__sub">${cardText('Ton pseudo et ton avatar Discord seront utilisés', 'Seu nome de usuário e avatar do Discord serão usados')}</div>
                            </div>
                            <button class="card-comment-login__btn" onclick="_discordLogin()">${cardText('Se connecter', 'Entrar')}</button>
                        </div>
                        <div class="card-comment-write is-hidden actus-cc-write" data-actus-id="${e(card.id)}">
                            <div class="card-comment-avatar-wrap"></div>
                            <div class="card-comment-input-wrap" style="flex:1;min-width:0">
                                <textarea class="card-comment-input actus-cc-input" data-actus-id="${e(card.id)}"
                                    placeholder="${cardText('Écris un commentaire…', 'Escreva um comentário…')}" rows="1"
                                    oninput="autoResize(this);_actusUpdateCharCounter(this,'${e(card.id)}')" maxlength="240"></textarea>
                                <span class="card-comment-char-counter" data-actus-cc-counter="${e(card.id)}">240</span>
                                <button class="card-comment-submit" onclick="_actusPostComment('${e(card.id)}')">${cardText('Poster', 'Publicar')}</button>
                            </div>
                        </div>
                        <div class="actus-cc-status" data-actus-status="${e(card.id)}" role="status" aria-live="polite"></div>
                        <div class="card-comment-sort-bar" data-actus-sort-bar="${e(card.id)}">
                            <span class="card-comment-sort-label">${cardText('Trier :', 'Ordenar:')}</span>
                            <button class="card-comment-sort-btn active" data-actus-sort="top-${e(card.id)}" onclick="_actusSetSort('${e(card.id)}','top')">${commentIcon('trend')} Top</button>
                            <button class="card-comment-sort-btn" data-actus-sort="new-${e(card.id)}" onclick="_actusSetSort('${e(card.id)}','new')">${commentIcon('clock')} ${cardText('Récents', 'Recentes')}</button>
                        </div>
                        <div class="card-comment-divider">${cardText('Commentaires', 'Comentários')}</div>
                        <div class="card-comment-list actus-cc-list" data-actus-id="${e(card.id)}"></div>
                        <button class="card-comment-see-all actus-cc-seeall" data-actus-id="${e(card.id)}"
                            onclick="_actusOpenAllComments('${e(card.id)}')" style="display:none">${cardText('Voir tous les commentaires →', 'Ver todos os comentários →')}</button>
                    </div>
                </div>
                </div><!-- /bulletin-inner -->
            </div>`;
            // Pour les actus on insère dans la section (pas dans une grid)
            const tmp2 = document.createElement('div');
            tmp2.innerHTML = actHtml.trim();
            const actusEl = tmp2.firstChild;
            // Insérer en premier (nouveau en haut)
            const firstActus = section.querySelector('.secret-bulletin');
            if (firstActus) section.insertBefore(actusEl, firstActus);
            else section.appendChild(actusEl);
            _initActusComments(card.id);
            // Like button en bas à droite
            try {
                const likeId = 'dossier-' + _plSlug(card.title);
                const local  = _plLoadLocal();
                const liked  = (local[likeId] || {}).liked || false;
                const btnLike = _plMakeBtn(likeId, liked, _plGlobalCounts[likeId] || 0);
                if (btnLike) {
                    const wrap = document.createElement('div');
                    wrap.className = 'actus-like-wrap';
                    wrap.appendChild(btnLike);
                    actusEl.appendChild(wrap);
                }
            } catch(e) { console.warn('[actus] like button error:', e); }
            return;

        } else {
            // ── Carte STANDARD (leak / image / vidéo) ─────────────────
            const mediaTag  = card.mediaType === 'video'
                ? `<video src="${e(mediaSrc)}" class="news-card__image" preload="metadata" muted playsinline></video>`
                : `<img src="${e(mediaSrc)}" class="news-card__image" alt="${e(card.title)}" loading="lazy" decoding="async" onerror="_mediaPlaceholder(this)">`;
            const btnLabel = e(card.btnLabel || cardText("Voir l'image →", 'Ver imagem →'));
            const btnHtml  = card.mediaType === 'video'
                ? `<button class="news-card__button open-modal-btn" data-type="video" data-src="${e(mediaSrc)}">${btnLabel}</button>`
                : `<button class="news-card__button open-modal-btn" data-type="image" data-src="${e(mediaSrc)}">${btnLabel}</button>`;
            const dateLabel = relativeTime(new Date(_cardTs).toISOString());
            html = `<article class="news-card" data-cc-id="${card.id}" data-date="${_cardTs}">
                <div class="news-card__image-wrapper">
                    ${mediaTag}
                    <div class="news-card__badge">${e(card.badge)}</div>
                </div>
                <div class="news-card__content">
                    <div class="news-card__eyebrow">${e(card.eyebrow)}</div>
                    <div class="news-card__date">${dateLabel}</div>
                    <h2 class="news-card__title">${e(card.title)}</h2>
                    ${sourceMarkup}
                    ${btnHtml}
                </div>
                <div class="news-card__bar"></div>
            </article>`;
        }

        const tmp = document.createElement('div');
        tmp.innerHTML = html.trim();
        const el = tmp.firstChild;
        if (grid.firstChild) grid.insertBefore(el, grid.firstChild);
        else grid.appendChild(el);
        _ensureAllVideoThumbnails(el);
        if (_editMode && typeof tagEditables === 'function') tagEditables(el);

        // Like button (cartes standard et message seulement)
        try {
            const likeId = 'card-' + _plSlug(card.title + '-' + (card.src || card.id));
            const local  = _plLoadLocal();
            const liked  = (local[likeId] || {}).liked || false;
            const btnLike = _plMakeBtn(likeId, liked, _plGlobalCounts[likeId] || 0);
            const content = el.querySelector('.news-card__content');
            if (content && btnLike) {
                const footer = document.createElement('div');
                footer.className = 'post-like-card-footer';
                footer.appendChild(btnLike);
                content.appendChild(footer);
            }
        } catch(e) { console.warn('[_renderOneCard] like button error:', e); }

        // Badge « Nouveau » — injecter si la card est encore récente
        try {
            const sid = card.id;
            if (_nbIsNew(sid)) _nbInject(el);
        } catch(e) {}

        // Rebind modale
        el.querySelectorAll('.open-modal-btn').forEach(btn => {
            btn.addEventListener('click', _modalBtnHandler);
        });
    }

    function _renderCustomCards() {
        const cards = _ccLoad();
        _autoCreateGroups(cards);
        cards.forEach(_renderOneCard);
    }

    // ── Handler bouton modale (réutilisable) ────────────────────────
    function _modalBtnHandler(e) {
        e.preventDefault(); e.stopPropagation();
        const btn = e.currentTarget;
        const type = btn.getAttribute('data-type');
        const sourceUrl = btn.getAttribute('data-src');
        const card = btn.closest('.news-card');
        const section = btn.closest('[id^="cat-"]');
        const SECTION_LABELS = {
            'cat-fruit':'🍎 Fruits & Reworks','cat-vfx':'✨ VFX',
            'cat-gameplay':'🎮 Gameplay & Mécaniques',
            'cat-map':'🗺️ Map & Build','cat-gui':'💻 GUI & Systèmes',
            'cat-messages':'✉️ Messages & Lore','cat-actus':'📰 Actus','cat-updates':'🔄 Mises à jour'
        };
        const modal = document.getElementById('videoModal');
        const video = document.getElementById('fruitVideo');
        const modalImg = document.getElementById('modalImage');
        const modalBadge = document.getElementById('modalBadge');
        const modalSection = document.getElementById('modalSection');
        const modalTitle = document.getElementById('modalMetaTitle');
        const badgeText = card?.querySelector('.news-card__badge')?.textContent?.trim() || 'LEAK';
        const titleText = card?.querySelector('.news-card__title')?.textContent?.trim() || '';
        const sectionName = SECTION_LABELS[section?.id] || 'Blox Leaks';
        if (modalBadge)   modalBadge.textContent   = badgeText;
        if (modalSection) modalSection.textContent = sectionName;
        if (modalTitle)   modalTitle.textContent   = titleText;
        if (video)    video.style.display    = 'none';
        if (modalImg) modalImg.style.display = 'none';
        if (type === 'video' && video) {
            video.src = sourceUrl; video.style.display = 'block';
            video.currentTime = 0; video.play().catch(() => {});
        } else if (type === 'image' && modalImg) {
            modalImg.src = sourceUrl; modalImg.style.display = 'block';
        }
        // Commentaires par card
        const cardId = btn.getAttribute('data-card-id') || btoa(encodeURIComponent(sourceUrl||titleText)).replace(/[^a-zA-Z0-9]/g,'').slice(0,32);
        _cardCommentsOpen(cardId);
        _modalEditKey = 'modal_edit__' + btoa(encodeURIComponent(sourceUrl || titleText)).slice(0,48);
        _modalEditLoad(_modalEditKey);
        const edPanel = document.getElementById('modalEditorPanel');
        if (edPanel) edPanel.classList.remove('is-open');
        const edBtn = document.getElementById('modalEditToggle');
        if (edBtn) { edBtn.classList.remove('is-active'); edBtn.textContent = '✏️ Éditer'; }
        if (modal) modal.classList.add('is-active');
    }

    // ══════════════════════════════════════════════════════════════
    //  COMMANDE /NEW — Card éditable WYSIWYG + drag & drop
    // ══════════════════════════════════════════════════════════════
    let _ncmImageData = null;
    // Limite de sécurité : Firebase Realtime Database n'est pas fait pour stocker
    // de gros fichiers en base64 (une vidéo peut faire des dizaines de Mo une fois
    // encodée). Au-delà, l'écriture peut échouer silencieusement et la carte
    // disparaît au rechargement. On plafonne donc les images, et on interdit
    // complètement le dépôt de fichiers vidéo (il faut un lien hébergé ailleurs).
    const NCM_MAX_IMAGE_BYTES = 900 * 1024; // ~900 Ko

    // ── Toast unifié pour le wizard /new ─────────────────────────────
    function _ncmShowToast(label, text) {
        const toast = document.getElementById('newCardToast');
        if (!toast) return;
        toast.innerHTML = `<span class="toast-badge">${_ccEsc(label)}</span><span class="toast-title">${_ccEsc(text)}</span>`;
        toast.classList.add('is-visible');
        clearTimeout(toast._hide);
        toast._hide = setTimeout(() => toast.classList.remove('is-visible'), 3200);
    }

    function _ncmRejectFile(msg) {
        editLog('err', msg);
        _ncmShowToast('⚠️ Fichier refusé', msg);
    }

    function _ncmFileSelected(input) {
        const file = input.files[0];
        if (!file) return;
        if (file.type.startsWith('video/')) {
            _ncmRejectFile("Les vidéos ne peuvent pas être déposées en fichier : colle un lien hébergé dans le champ « URL de la vidéo » ci-dessous.");
            input.value = '';
            return;
        }
        if (file.size > NCM_MAX_IMAGE_BYTES) {
            _ncmRejectFile(`Image trop lourde (${(file.size/1024/1024).toFixed(1)} Mo) : compresse-la ou utilise un lien direct.`);
            input.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = e => { _ncmImageData = e.target.result; _ncmShowImage(_ncmImageData); };
        reader.readAsDataURL(file);
        input.value = '';
    }
    function _ncmShowImage(src) {
        const dz   = document.getElementById('ncmDropZone');
        const hint = document.getElementById('ncmDropHint');
        if (!dz) return;
        // Nettoyer
        dz.querySelectorAll('.ncm-card-img-loaded,.ncm-card-vid-loaded').forEach(el => el.remove());
        if (src) {
            if (hint) hint.style.display = 'none';
            const isVid = src.startsWith('data:video') || /\.(mp4|mov|webm|ogg)$/i.test(src);
            if (isVid) {
                const vid = document.createElement('video');
                vid.className = 'ncm-card-vid-loaded';
                vid.src = src; vid.autoplay = false; vid.muted = true; vid.controls = true;
                vid.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;border-radius:12px;';
                dz.prepend(vid);
            } else {
                const img = document.createElement('img');
                img.className = 'ncm-card-img-loaded';
                img.src = src;
                dz.prepend(img);
            }
        } else {
            if (hint) hint.style.display = '';
        }
    }
    function _ncmInitDropZone() {
        const dz = document.getElementById('ncmDropZone');
        if (!dz || dz._init) return;
        dz._init = true;
        dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag-over'); });
        dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
        dz.addEventListener('drop', e => {
            e.preventDefault(); dz.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            if (!file) return;
            const isImg = file.type.startsWith('image/');
            const isVid = file.type.startsWith('video/');
            if (!isImg && !isVid) return;
            if (isVid) {
                const radio = document.querySelector('#newCardModal input[name="ncmType"][value="video"]');
                if (radio) { radio.checked = true; _ncmTypeChange(); }
                _ncmRejectFile("Les vidéos ne peuvent pas être déposées en fichier : colle un lien hébergé dans le champ « URL de la vidéo » ci-dessous.");
                return;
            }
            // Sélectionner automatiquement le type image
            const radio = document.querySelector('#newCardModal input[name="ncmType"][value="image"]');
            if (radio) { radio.checked = true; _ncmTypeChange(); }
            if (file.size > NCM_MAX_IMAGE_BYTES) {
                _ncmRejectFile(`Image trop lourde (${(file.size/1024/1024).toFixed(1)} Mo) : compresse-la ou utilise un lien direct.`);
                return;
            }
            const reader = new FileReader();
            reader.onload = ev => { _ncmImageData = ev.target.result; _ncmShowImage(_ncmImageData); };
            reader.readAsDataURL(file);
        });
    }
    function _ncmTypeChange() {
        const isVideo = document.querySelector('#newCardModal input[name="ncmType"]:checked')?.value === 'video';
        document.getElementById('ncmPillImage')?.classList.toggle('active', !isVideo);
        document.getElementById('ncmPillVideo')?.classList.toggle('active', isVideo);
        const urlHint = document.getElementById('ncmUrlHint');
        if (urlHint) urlHint.textContent = isVideo
            ? 'Lien direct vers un fichier .mp4 ou .mov hébergé'
            : 'Lien direct vers l\'image (ou glisse-dépose ci-dessous)';
        const urlInputEl = document.getElementById('ncmSrc');
        if (urlInputEl) urlInputEl.placeholder = isVideo
            ? 'https://cdn.example.com/video.mp4'
            : 'https://cdn.example.com/image.png';
        const hint = document.getElementById('ncmDropHint');
        if (hint) {
            const icon = hint.querySelector('.ncm-card-empty-icon');
            const txt  = hint.querySelector('.ncm-card-empty-text');
            if (icon) icon.textContent = isVideo ? '🔗' : '🖼️';
            if (txt)  txt.innerHTML    = isVideo
                ? 'Colle un lien vidéo hébergé<br><span style="opacity:.5;font-size:11px">ci-dessous (pas de dépôt de fichier)</span>'
                : 'Glisse une image<br>ou clique ici';
        }
        const btn = document.getElementById('ncmEditBtn');
        if (btn) btn.textContent = isVideo ? 'VOIR LA VIDÉO' : "Voir l'image →";
        const fi = document.getElementById('ncmFileInput');
        if (fi) fi.accept = 'image/*';
        // Lier le champ URL : quand l'utilisateur tape dedans, ça annule le drag-drop
        const urlInput = document.getElementById('ncmSrc');
        if (urlInput && !urlInput._bound) {
            urlInput._bound = true;
            urlInput.addEventListener('input', () => {
                if (urlInput.value.trim()) {
                    _ncmImageData = null; // URL prime sur le drag
                    _ncmShowImage(null);  // effacer le preview drag
                }
            });
        }
    }
    function _ncmKindChange() {
        const kind      = document.querySelector('#newCardModal input[name="ncmKind"]:checked')?.value || 'standard';
        const isActus   = kind === 'actus';
        const isMessage = kind === 'message';
        const isUpdate  = kind === 'update';

        document.getElementById('ncmPreviewStandard').style.display = (!isActus && !isMessage && !isUpdate) ? 'block' : 'none';
        document.getElementById('ncmPreviewMessage').style.display  = isMessage ? 'block' : 'none';
        document.getElementById('ncmPreviewActus').style.display    = isActus   ? 'block' : 'none';
        document.getElementById('ncmPreviewUpdate').style.display   = isUpdate  ? 'block' : 'none';

        document.getElementById('ncmFieldsStandard').style.display = (!isActus && !isMessage && !isUpdate) ? '' : 'none';
        document.getElementById('ncmFieldsActus').style.display     = isActus   ? '' : 'none';
        document.getElementById('ncmFieldsMessage').style.display   = isMessage ? '' : 'none';
        document.getElementById('ncmFieldsUpdate').style.display    = isUpdate  ? '' : 'none';

        // Adapter les pills Kind
        document.querySelectorAll('#newCardModal label[id^="ncmKind"]').forEach(l => l.classList.remove('active'));
        const k = kind.charAt(0).toUpperCase() + kind.slice(1);
        document.getElementById('ncmKind' + k)?.classList.add('active');

        // Sync les champs "badge" et "titre" vers l'input de droite (pour submit)
        if (isMessage) {
            // Pour message, le titre vient de ncmMsgTitle
            const inp = document.getElementById('ncmTitleInput');
            if (inp) inp.value = document.getElementById('ncmMsgTitle')?.textContent || '';
        } else if (isActus) {
            const inp = document.getElementById('ncmTitleInput');
            if (inp) inp.value = document.getElementById('ncmActusTitle')?.textContent || '';
        } else if (isUpdate) {
            const inp = document.getElementById('ncmTitleInput');
            if (inp) inp.value = document.getElementById('ncmUpdateTitle')?.value || '';
        }

        // Reset à l'étape 1 quand on change de type
        _ncmGoToStep(1);
    }

    let _ncmSectionOptionsBuilt = false;
    function _cmdNew() {
        _ncmImageData = null;
        _ncmShowImage(null);
        const sel = document.getElementById('ncmSection');
        if (sel) {
            const prev = sel.value;
            if (!_ncmSectionOptionsBuilt) {
                _ncmSectionOptionsBuilt = true;
                sel.innerHTML = '';
                document.querySelectorAll('.category-section:not(#cat-actus):not(#cat-messages)').forEach(sec => {
                    const opt = document.createElement('option');
                    opt.value = sec.id;
                    opt.textContent = sec.id.replace('cat-', '');
                    sel.appendChild(opt);
                });
            }
            if (prev && [...sel.options].some(o => o.value === prev)) sel.value = prev;
        }
        // Reset kind → standard
        const kindRadio = document.querySelector('#newCardModal input[name="ncmKind"][value="standard"]');
        if (kindRadio) { kindRadio.checked = true; _ncmKindChange(); }

        // Reset media type → image
        const imgRadio = document.querySelector('#newCardModal input[name="ncmType"][value="image"]');
        if (imgRadio) imgRadio.checked = true;
        _ncmTypeChange();

        // Reset champs standard
        const badge = document.getElementById('ncmEditBadge'); if (badge) badge.textContent = 'EXCLU';
        const eye   = document.getElementById('ncmEditEyebrow'); if (eye) eye.textContent = 'Leak';
        const tit   = document.getElementById('ncmEditTitle'); if (tit) tit.textContent = 'Titre de la carte';
        const btn   = document.getElementById('ncmEditBtn'); if (btn) btn.textContent = "Voir l'image →";

        // Reset champs message
        const msgInit = document.getElementById('ncmMsgInitials'); if (msgInit) msgInit.textContent = 'E.';
        const msgTit  = document.getElementById('ncmMsgTitle'); if (msgTit) msgTit.textContent = 'Message de E. - Quake';
        const msgTxt  = document.getElementById('ncmMsgText'); if (msgTxt) msgTxt.textContent = 'Écris le contenu du message ici…';
        const msgSrcInp = document.getElementById('ncmMsgSrc'); if (msgSrcInp) msgSrcInp.value = '';
        const msgImgLbl = document.getElementById('ncmMsgImgLabel'); if (msgImgLbl) msgImgLbl.textContent = 'Image révélée au décryptage (cliquer ou URL)';
        const msgImgFld = document.getElementById('ncmMsgImgField'); if (msgImgFld) msgImgFld.classList.remove('has-img');
        _ncmMsgImageData = '';

        // Reset champs actus
        const actTit  = document.getElementById('ncmActusTitle'); if (actTit) actTit.textContent = 'DOSSIER #001 : TITRE DU DOSSIER';
        const actTxt  = document.getElementById('ncmActusText'); if (actTxt) actTxt.textContent = 'Écris le contenu du dossier ici…';
        const actCont = document.getElementById('ncmActusContent'); if (actCont) actCont.value = '';

        const videoInput = document.getElementById('ncmSrc'); if (videoInput) videoInput.value = '';
        const sourceInput = document.getElementById('ncmSourceUrl'); if (sourceInput) sourceInput.value = '';
        const verificationInput = document.getElementById('ncmVerificationStatus'); if (verificationInput) verificationInput.value = 'unverified';
        const bi = document.getElementById('ncmBadgeInput'); if (bi) bi.value = '';
        const ti = document.getElementById('ncmTitleInput'); if (ti) ti.value = '';

        _ncmInitDropZone();
        // Reset à l'étape 1
        const pages = document.querySelectorAll('#newCardModal .ncm-page');
        pages.forEach(p => p.classList.remove('active'));
        document.getElementById('ncmPage1')?.classList.add('active');
        document.querySelectorAll('#newCardModal .ncm-step').forEach(s => s.classList.remove('active', 'done'));
        document.getElementById('ncmStep1')?.classList.add('active');
        document.querySelectorAll('#newCardModal .ncm-step-line').forEach(l => l.classList.remove('active'));
        const backBtn = document.getElementById('ncmBtnBack');
        const nextBtn = document.getElementById('ncmBtnNext');
        const createBtn = document.getElementById('ncmBtnCreate');
        const info = document.getElementById('ncmFooterInfo');
        if (backBtn) backBtn.style.display = 'none';
        if (nextBtn) nextBtn.style.display = '';
        if (createBtn) createBtn.style.display = 'none';
        if (info) info.textContent = 'Étape 1 sur 3';
        document.getElementById('ncmHeaderSub').textContent = 'Choisis un type de carte';
        document.getElementById('newCardModal')?.classList.add('is-open');
    }

    async function _cmdNewSubmit() {
        const kind      = document.querySelector('#newCardModal input[name="ncmKind"]:checked')?.value || 'standard';
        const isActus   = kind === 'actus';
        const isMessage = kind === 'message';
        const isUpdate  = kind === 'update';

        // ── GESTION SPÉCIFIQUE POUR LES UPDATES ──
        if (isUpdate) {
            const version = document.getElementById('ncmUpdateVersion')?.value?.trim() || 'Update';
            const date    = document.getElementById('ncmUpdateDate')?.value?.trim() || new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
            const title   = document.getElementById('ncmUpdateTitle')?.value?.trim() || 'Sans titre';
            const shortDesc = document.getElementById('ncmUpdateShortDesc')?.value?.trim() || '';
            const fullDesc  = document.getElementById('ncmUpdateFullDesc')?.value?.trim() || '';
            const sourceUrl = document.getElementById('ncmSourceUrl')?.value?.trim() || '';
            const verificationStatus = document.getElementById('ncmVerificationStatus')?.value || 'unverified';
            if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) { editLog('err', 'Le lien source doit commencer par https:// ou http://.'); return; }
            if (verificationStatus === 'confirmed' && !sourceUrl) { editLog('err', 'Ajoute une source avant de marquer cette information comme confirmée.'); return; }

            if (!title) { editLog('err', 'Le titre est requis.'); return; }
            if (!version) { editLog('err', 'La version est requise.'); return; }

            // Récupérer les cards liées depuis le sélecteur
            const linkedCards = [];
            document.querySelectorAll('.ncm-linked-card-checkbox:checked').forEach(cb => {
                const data = JSON.parse(cb.dataset.cardData);
                linkedCards.push(data);
            });

            const updateId = 'upd_' + Date.now();
            const newUpdate = {
                id: updateId,
                version: version,
                date: date,
                title: title,
                shortDesc: shortDesc,
                fullDesc: fullDesc,
                linkedCards: linkedCards,
                sourceUrl, verificationStatus,
                createdAt: Date.now()
            };

            const createButton = document.getElementById('ncmBtnCreate');
            const footerInfo = document.getElementById('ncmFooterInfo');
            const originalButtonText = createButton?.textContent || 'Publier';
            if (!FB_DB) {
                if (footerInfo) {
                    footerInfo.textContent = 'Firebase est indisponible : l’update n’a pas été enregistrée.';
                    footerInfo.style.color = '#ff7777';
                }
                editLog('err', 'Firebase indisponible : update non enregistrée.');
                return;
            }

            if (createButton) { createButton.disabled = true; createButton.textContent = 'Enregistrement…'; }
            if (footerInfo) { footerInfo.textContent = 'Enregistrement de l’update dans Firebase…'; footerInfo.style.color = ''; }
            try {
                await callUpdateRelay('create', { update: newUpdate });
                if (!UPDATES_DATA.some(update => update.id === updateId)) UPDATES_DATA.push(newUpdate);
                _renderUpdateCard(newUpdate);
                document.getElementById('newCardModal')?.classList.remove('is-open');
                if (footerInfo) footerInfo.style.color = '';
                _ncmShowToast('UPDATE', title);
                editLog('ok', `Update « ${title} » enregistrée dans Firebase.`);
            } catch (error) {
                console.error('[Firebase update save]', error);
                if (createButton) { createButton.disabled = false; createButton.textContent = originalButtonText; }
                const message = `Échec de l’enregistrement${error?.message ? ` : ${error.message}` : '.'}`;
                if (footerInfo) { footerInfo.textContent = message; footerInfo.style.color = '#ff7777'; }
                editLog('err', message);
            }

            return;
        }

        // ── GESTION STANDARD (actus, message, leak) ──
        let sectionId;
        if (isActus)        sectionId = 'cat-actus';
        else if (isMessage) sectionId = 'cat-messages';
        else                sectionId = document.getElementById('ncmSection')?.value;

        const mediaType = document.querySelector('#newCardModal input[name="ncmType"]:checked')?.value || 'image';
        const sourceUrl = document.getElementById('ncmSourceUrl')?.value?.trim() || '';
        const verificationStatus = document.getElementById('ncmVerificationStatus')?.value || 'unverified';
        let badge, title, eyebrow, btnLabel, src, actusText, msgInitials, msgText;

        if (isMessage) {
            msgInitials = document.getElementById('ncmMsgInitials')?.textContent?.trim() || 'E.';
            title       = document.getElementById('ncmMsgTitle')?.textContent?.trim() || 'Message';
            msgText     = document.getElementById('ncmMsgText')?.textContent?.trim() || '';
            badge = 'Cryptage'; eyebrow = 'Cryptage'; btnLabel = 'Décrypter →';
            // Image révélée : URL tapée ou drag-drop
            src = document.getElementById('ncmMsgSrc')?.value?.trim() || _ncmMsgImageData || '';
        } else if (isActus) {
            title     = document.getElementById('ncmActusTitle')?.textContent?.trim() || 'Dossier';
            actusText = document.getElementById('ncmActusContent')?.value?.trim()
                     || document.getElementById('ncmActusText')?.textContent?.trim() || '';
            badge = '';
            eyebrow = 'Actus'; btnLabel = 'Lire →'; src = '';
        } else {
            badge    = document.getElementById('ncmEditBadge')?.textContent?.trim() || 'EXCLU';
            title    = document.getElementById('ncmEditTitle')?.textContent?.trim() || 'Sans titre';
            eyebrow  = document.getElementById('ncmEditEyebrow')?.textContent?.trim() || 'Leak';
            btnLabel = document.getElementById('ncmEditBtn')?.textContent?.trim() || "Voir →";
            const urlField = document.getElementById('ncmSrc')?.value?.trim() || '';
            if (mediaType === 'video') {
                // Une vidéo DOIT être un lien hébergé : jamais de base64 dans Firebase
                src = urlField;
            } else {
                // Priorité : URL tapée > drag-drop (si URL non vide, elle prime)
                src = urlField || _ncmImageData || '';
            }
        }

        // Validations
        if (!sectionId || !document.getElementById(sectionId)) {
            editLog('err', 'Section introuvable.'); return;
        }
        if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) { editLog('err', 'Le lien source doit commencer par https:// ou http://.'); return; }
        if (verificationStatus === 'confirmed' && !sourceUrl) { editLog('err', 'Ajoute une source avant de marquer cette information comme confirmée.'); return; }
        if (!title) { editLog('err', 'Le titre est requis.'); return; }
        if (!isActus && !isMessage && mediaType === 'video' && !src) {
            editLog('err', 'Une vidéo nécessite un lien (URL) hébergé — pas de dépôt de fichier.');
            return;
        }
        if (!isActus && !isMessage && !src) { editLog('err', 'Image, vidéo ou lien requis.'); return; }
        if (src && src.startsWith('data:') && src.length > 1300000) {
            editLog('err', 'Le fichier est trop volumineux pour être sauvegardé (Firebase). Utilise un lien direct.');
            return;
        }

        // ── Fermer le modal IMMÉDIATEMENT pour ne pas bloquer l'UX ──
        document.getElementById('newCardModal')?.classList.remove('is-open');

        const cardId = 'cc_' + Date.now();
        const newCard = {
            id: cardId, sectionId, badge, title,
            src: src || '', eyebrow, btnLabel, mediaType, kind,
            actusText: actusText || '', msgInitials: msgInitials || '',
            msgText: msgText || '', msgSrc: (isMessage ? src : '') || '',
            sourceUrl, verificationStatus,
            createdAt: Date.now()
        };

        // Rendu immédiat
        try { _renderOneCard(newCard); } catch(err) { console.error('[render]', err); }

        // Badge « Nouveau » — enregistrer le timestamp et injecter immédiatement
        try {
            const createdEl = document.querySelector(`[data-cc-id="${cardId}"]`);
            if (createdEl) {
                const sid = cardId;
                createdEl.dataset.staticId = sid;
                _nbRegister(sid);
                _nbInject(createdEl);
            }
        } catch(e) { console.warn('[new-badge]', e); }

        // Tri immédiat (affichage local, avant même la confirmation Firebase)
        try {
            document.querySelectorAll('.category-section:not(#cat-actus)').forEach(s => {
                _originalOrder.set(s.id, [...s.querySelectorAll('.news-grid > .news-card, .news-grid > .group-card')]);
            });
            _sortAllSections(false);
        } catch(e) { console.warn('[sort]', e); }

        // Sauvegarde Firebase — la carte affichée doit refléter la vraie sauvegarde
        if (FB_CC_REF && typeof callUpdateRelay === 'function') {
            callUpdateRelay('createCard', { card: newCard }).then(() => {
                editLog('ok', `Carte "${kind}" créée dans ${sectionId} : ${title}`);
                _ncmShowToast(badge || kind, title);
            }).catch(err => {
                const reason = err?.message || 'erreur inconnue';
                editLog('err', 'Création refusée par le relais sécurisé : ' + reason);
                console.error('[custom_cards] échec de sauvegarde :', err, newCard);
                // La carte ne sera pas là au rechargement : on le dit clairement
                // et on la retire pour ne pas laisser croire qu'elle est sauvegardée.
                const el = document.querySelector(`[data-cc-id="${cardId}"]`);
                if (el) el.remove();
                _ncmShowToast('⚠️ Non sauvegardée', 'Échec Firebase : ' + reason);
            });
        } else {
            const el = document.querySelector(`[data-cc-id="${cardId}"]`);
            if (el) el.remove();
            editLog('err', 'Relais sécurisé indisponible : la carte n’a pas été enregistrée.');
            _ncmShowToast('⚠️ Non sauvegardée', 'Relais sécurisé indisponible.');
        }
    }

    // ══════════════════════════════════════════════════════════════
    //  /NEW — Navigation entre étapes
    // ══════════════════════════════════════════════════════════════
    function _ncmGoToStep(step) {
        const kind = document.querySelector('#newCardModal input[name="ncmKind"]:checked')?.value || 'standard';
        const isUpdate = kind === 'update';
        const total = isUpdate ? 4 : 3;
        if (step < 1 || step > total) return;

        // Afficher/masquer le 4ème indicateur d'étape selon le type
        const step4 = document.getElementById('ncmStep4');
        const line3 = document.getElementById('ncmStepLine3');
        const step3Label = document.querySelector('#ncmStep3 .ncm-step-label');
        if (step4 && line3 && step3Label) {
            if (isUpdate) {
                step4.style.display = '';
                line3.style.display = '';
                step3Label.textContent = 'Détails';
            } else {
                step4.style.display = 'none';
                line3.style.display = 'none';
                step3Label.textContent = 'Publier';
            }
        }

        const pages = document.querySelectorAll('#newCardModal .ncm-page');
        const steps = document.querySelectorAll('#newCardModal .ncm-step');
        const lines = document.querySelectorAll('#newCardModal .ncm-step-line');
        const backBtn = document.getElementById('ncmBtnBack');
        const nextBtn = document.getElementById('ncmBtnNext');
        const createBtn = document.getElementById('ncmBtnCreate');
        const info = document.getElementById('ncmFooterInfo');
        const sub = document.getElementById('ncmHeaderSub');

        // Pour les updates, réorganiser l'ordre des pages
        // Étape 1 → ncmPage1, Étape 2 → ncmPage2, Étape 3 → ncmPage4, Étape 4 → ncmPage3
        pages.forEach(p => {
            p.classList.remove('active');
            p.style.display = 'none';
        });
        let targetPageId = '';
        if (isUpdate) {
            if (step === 1) targetPageId = 'ncmPage1';
            else if (step === 2) targetPageId = 'ncmPage2';
            else if (step === 3) targetPageId = 'ncmPage4';
            else if (step === 4) targetPageId = 'ncmPage3';
        } else {
            if (step === 1) targetPageId = 'ncmPage1';
            else if (step === 2) targetPageId = 'ncmPage2';
            else if (step === 3) targetPageId = 'ncmPage3';
        }
        if (targetPageId) {
            const targetPage = document.getElementById(targetPageId);
            if (targetPage) {
                targetPage.classList.add('active');
                targetPage.style.display = 'flex';
            }
        }
        steps.forEach((s, i) => {
            const idx = i + 1;
            s.classList.remove('active', 'done');
            if (idx < step) s.classList.add('done');
            else if (idx === step) s.classList.add('active');
        });
        lines.forEach((l, i) => {
            l.classList.toggle('active', i + 1 < step);
        });
        backBtn.style.display = step === 1 ? 'none' : '';
        if (step < total) {
            nextBtn.style.display = '';
            createBtn.style.display = 'none';
        } else {
            nextBtn.style.display = 'none';
            createBtn.style.display = '';
        }
        const labels = isUpdate
            ? ['', 'Choisis un type de carte', 'Informations de base', 'Description détaillée', 'Vérifie et publie']
            : ['', 'Choisis un type de carte', 'Remplis le contenu de la carte', 'Vérifie et publie'];
        if (sub) sub.textContent = labels[step] || '';
        if (info) info.textContent = `Étape ${step} sur ${total}`;
        // Mettre à jour le recap à l'arrivée sur la dernière étape
        if (step === total) _ncmUpdateRecap();

        // Charger le sélecteur de cards liées à l'arrivée sur l'étape 3 pour les updates
        if (isUpdate && step === 3) _ncmLoadLinkedCardsSelector();
    }

    // ── Charger le sélecteur de cards liées ───────────────────────────
    let _ncmLinkedCache = null;
    let _ncmLinkedCacheTs = 0;
    const _NCM_LINKED_CACHE_TTL = 60000;
    function _ncmLoadLinkedCardsSelector() {
        const selector = document.getElementById('ncmLinkedCardsSelector');
        if (!selector) return;

        // Restaurer depuis le cache si encore frais (évite un re-fetch + rebuild
        // à chaque ouverture du sélecteur pendant la même session)
        if (_ncmLinkedCache && (Date.now() - _ncmLinkedCacheTs) < _NCM_LINKED_CACHE_TTL) {
            selector.innerHTML = _ncmLinkedCache;
            _ncmBindLinkedFilters(selector);
            return;
        }

        // Map tout format de section vers un filtre normalisé
        const _ncmSectionFilter = (raw) => {
            const s = (raw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            if (s.includes('fruit')) return 'fruits';
            if (s.includes('vfx'))   return 'vfx';
            if (s.includes('gameplay')) return 'gameplay';
            if (s.includes('map'))   return 'map';
            if (s.includes('gui'))   return 'gui';
            if (s.includes('actus') || s.includes('actu')) return 'actus';
            if (s.includes('message') || s.includes('msg') || s.includes('lore')) return 'messages';
            return 'autre';
        };

        const buildSelector = firebaseCards => {
            const cards = [...(firebaseCards || [])].filter(card => card && typeof card === 'object');

            // Les cards déjà présentes dans les sections sont souvent statiques
            // et ne figurent donc pas dans /custom_cards. Les proposer aussi.
            const categoryLabels = {
                'cat-fruit':'Fruits & Reworks', 'cat-vfx':'VFX', 'cat-gameplay':'Gameplay',
                'cat-map':'Map', 'cat-gui':'GUI', 'cat-messages':'Messages cryptés',
                'cat-actus':'Actus'
            };
            document.querySelectorAll('#cat-fruit .news-card, #cat-fruit .group-card, #cat-vfx .news-card, #cat-vfx .group-card, #cat-gameplay .news-card, #cat-gameplay .group-card, #cat-map .news-card, #cat-map .group-card, #cat-gui .news-card, #cat-gui .group-card, #cat-messages .news-card, #cat-messages .group-card, #cat-messages .msg-card, #cat-actus .secret-bulletin, #cat-actus .news-card, #cat-actus .group-card').forEach((element, index) => {
                const sectionId = element.closest('[id^="cat-"]')?.id || '';
                const title = element.querySelector('.news-card__title, .group-card__title, .bulletin-header h2, .msg-card__title, h2')?.textContent?.trim();
                if (!title) return;
                const trigger = element.querySelector('.open-modal-btn[data-src], .news-card__button[data-src], [data-card-id][data-src]');
                const media = element.querySelector('.news-card__image, .group-card__image, .msg-card__image');
                const src = trigger?.dataset.src || media?.currentSrc || media?.src || '';
                const cardId = element.dataset.ccId || trigger?.dataset.cardId || element.dataset.staticId || `${sectionId}-${index}`;
                if (cards.some(card => String(card.id || card.cardId || '') === String(cardId))) return;
                const section = categoryLabels[sectionId] || element.closest('[id^="cat-"]')?.querySelector('.category-title')?.textContent?.trim() || 'Blox Leaks';
                const badge = element.querySelector('.news-card__badge, .group-card__badge, .bulletin-topbar__label')?.textContent?.trim() || (sectionId === 'cat-actus' ? 'ACTUS' : 'LEAK');
                cards.push({
                    id: cardId,
                    title,
                    label: title,
                    category: section,
                    section,
                    sectionId,
                    catColor: getComputedStyle(element).getPropertyValue('--cat-hex').trim() || '#cc0000',
                    imgSrc: media?.tagName === 'IMG' ? (media.currentSrc || media.src) : '',
                    src,
                    type: trigger?.dataset.type || (media?.tagName === 'VIDEO' ? 'video' : 'image'),
                    cardId: trigger?.dataset.cardId || cardId,
                    badge
                });
            });

            // N'afficher que les données de card valides et dédupliquer par ID.
            const unique = new Map();
            cards.filter(Boolean).forEach((card, index) => {
                const id = String(card.id || card.cardId || `card-${index}`);
                if (!unique.has(id)) unique.set(id, { ...card, id });
            });
            const allCards = [...unique.values()];

            if (allCards.length === 0) {
                selector.innerHTML = '<div class="ncm-field-info" style="text-align:center;padding:20px;">Aucune card disponible</div>';
                return;
            }

            const filterKeys = ['tout','fruits','vfx','gameplay','map','gui','actus','messages'];
            const filterLabels = {
                'tout':'Tout','fruits':'Fruits','vfx':'VFX','gameplay':'Gameplay',
                'map':'Map','gui':'GUI','actus':'Actus','messages':'Messages'
            };

            const cardItems = allCards.map(card => {
                const cardData = {
                    label: card.title || card.label || 'Sans titre',
                    category: card.category || card.section || 'Leak',
                    catColor: /^#[0-9a-f]{6}$/i.test(card.catColor || '') ? card.catColor : '#ffda00',
                    imgSrc: card.imgSrc || card.src || '',
                    type: card.type || 'image',
                    src: card.src || '',
                    cardId: card.cardId || card.id || '',
                    badge: card.badge || card.kind || 'LEAK',
                    section: card.section || card.sectionId || 'Blox Leaks'
                };
                const secFilter = _ncmSectionFilter(cardData.section);
                const img = cardData.imgSrc
                    ? (cardData.imgSrc.indexOf('data:') === 0
                        ? `<div style="width:100%;height:80px;background:${cardData.catColor}20;display:flex;align-items:center;justify-content:center;border-radius:6px 6px 0 0;font-size:24px;">🖼️</div>`
                        : `<img src="${_ccEsc(cardData.imgSrc)}" loading="lazy" decoding="async" style="width:100%;height:80px;object-fit:cover;border-radius:6px 6px 0 0;">`)
                    : `<div style="width:100%;height:80px;background:${cardData.catColor}20;display:flex;align-items:center;justify-content:center;border-radius:6px 6px 0 0;font-size:24px;">📄</div>`;

                return {
                    secFilter,
                    html: `
                        <label class="ncm-linked-card-item" data-filter="${secFilter}" style="display:block;cursor:pointer;position:relative;border-radius:8px;overflow:hidden;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);transition:all 0.2s;">
                            <input type="checkbox" class="ncm-linked-card-checkbox" data-card-data='${_ccEsc(JSON.stringify(cardData)).replace(/'/g, '&#39;')}' style="position:absolute;top:6px;right:6px;width:18px;height:18px;cursor:pointer;z-index:2;">
                            ${img}
                            <div style="padding:8px;">
                                <div style="font-weight:600;font-size:12px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px;">${_ccEsc(cardData.label)}</div>
                                <div style="font-size:10px;color:rgba(255,255,255,0.5);">${_ccEsc(cardData.badge)}</div>
                            </div>
                        </label>`
                };
            });

            selector.innerHTML = `
                <div class="ncm-linked-cards-filters" style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
                    ${filterKeys.map(k => `
                        <button class="ncm-filter-btn${k==='tout'?' active':''}" data-filter="${k}" style="padding:6px 12px;border-radius:6px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#fff;font-size:12px;cursor:pointer;transition:all 0.2s;">
                            ${filterLabels[k]}
                        </button>
                    `).join('')}
                </div>
                <div class="ncm-linked-cards-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;">
                    ${cardItems.map(ci => ci.html).join('')}
                </div>
            `;

            _ncmLinkedCache = selector.innerHTML;
            _ncmLinkedCacheTs = Date.now();

            // Ajouter les styles (une seule fois, pas un <style> à chaque ouverture)
            if (!document.getElementById('ncmLinkedStyle')) {
                const style = document.createElement('style');
                style.id = 'ncmLinkedStyle';
                style.textContent = `
                    .ncm-linked-card-item:hover { background: rgba(255,255,255,0.08); border-color: rgba(255,218,0,0.3); transform: translateY(-2px); }
                    .ncm-linked-card-item input:checked { accent-color: #ffda00; }
                    .ncm-linked-card-item:has(input:checked) { border-color: #ffda00; background: rgba(255,218,0,0.08); }
                    .ncm-filter-btn:hover { background: rgba(255,255,255,0.1) !important; }
                    .ncm-filter-btn.active { background: rgba(255,218,0,0.2) !important; border-color: rgba(255,218,0,0.5) !important; }
                `;
                document.head.appendChild(style);
            }

            _ncmBindLinkedFilters(selector);
        };

        if (typeof FB_CC_REF === 'undefined' || !FB_CC_REF) {
            buildSelector([]);
            return;
        }
        FB_CC_REF.once('value', snap => {
            const raw = snap.val();
            const firebaseCards = raw ? (Array.isArray(raw) ? raw : Object.values(raw)) : [];
            buildSelector(firebaseCards);
        }, error => {
            console.warn('[new-card] Impossible de charger custom_cards ; affichage des cards de la page.', error);
            buildSelector([]);
        });
    }

    function _ncmBindLinkedFilters(selector) {
        const filterBtns = selector.querySelectorAll('.ncm-filter-btn');
        const items = selector.querySelectorAll('.ncm-linked-card-item');
        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const filter = btn.dataset.filter;
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                items.forEach(item => {
                    item.style.display = (filter === 'tout' || item.dataset.filter === filter) ? '' : 'none';
                });
            });
        });
    }

    function _ncmNextStep() {
        const active = document.querySelector('#newCardModal .ncm-step.active');
        if (!active) return;
        const cur = parseInt(active.dataset.step, 10);
        _ncmGoToStep(cur + 1);
    }

    function _ncmPrevStep() {
        const active = document.querySelector('#newCardModal .ncm-step.active');
        if (!active) return;
        const cur = parseInt(active.dataset.step, 10);
        _ncmGoToStep(cur - 1);
    }

    function _ncmUpdateRecap() {
        const kind = document.querySelector('#newCardModal input[name="ncmKind"]:checked')?.value || 'standard';
        const isActus = kind === 'actus';
        const isMessage = kind === 'message';
        const isUpdate = kind === 'update';
        const wrap = document.getElementById('ncmRecapCard');
        const details = document.getElementById('ncmRecapDetails');
        if (!wrap || !details) return;
        // Cloner la preview active dans le recap
        let previewId = 'ncmPreviewStandard';
        if (isActus) previewId = 'ncmPreviewActus';
        else if (isMessage) previewId = 'ncmPreviewMessage';
        else if (isUpdate) previewId = 'ncmPreviewUpdate';
        const src = document.getElementById(previewId);
        wrap.innerHTML = '';
        if (src) {
            const clone = src.cloneNode(true);
            // Supprimer les contenteditable et hints du clone
            clone.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
            const hint = clone.querySelector('.ncm-preview-hint');
            if (hint) hint.style.display = 'none';
            wrap.appendChild(clone);
        }
        // Détails
        let title = '', section = '', mediaInfo = '';
        if (isActus) {
            title = document.getElementById('ncmActusTitle')?.textContent?.trim() || 'Dossier';
            section = 'Actus';
            mediaInfo = 'Article + commentaires';
        } else if (isMessage) {
            title = document.getElementById('ncmMsgTitle')?.textContent?.trim() || 'Message';
            section = 'Messages cryptés';
            mediaInfo = 'Texte crypté + image';
        } else if (isUpdate) {
            title = document.getElementById('ncmUpdateTitle')?.value?.trim() || 'Sans titre';
            section = 'Updates';
            const version = document.getElementById('ncmUpdateVersion')?.value?.trim() || 'Update';
            mediaInfo = `Version: ${version}`;
        } else {
            title = document.getElementById('ncmEditTitle')?.textContent?.trim() || 'Sans titre';
            const secEl = document.getElementById('ncmSection');
            section = secEl ? secEl.options[secEl.selectedIndex]?.textContent || '—' : '—';
            const isVideo = document.querySelector('#newCardModal input[name="ncmType"]:checked')?.value === 'video';
            mediaInfo = isVideo ? 'Vidéo' : 'Image';
        }
        details.innerHTML = `
            <div class="ncm-recap-row"><span>Type</span><strong>${isActus ? 'Actus / Dossier' : isMessage ? 'Message crypté' : isUpdate ? 'Mise à jour' : 'Leak / Showcase'}</strong></div>
            <div class="ncm-recap-row"><span>Titre</span><strong>${_ccEsc(title)}</strong></div>
            <div class="ncm-recap-row"><span>Section</span><strong>${section}</strong></div>
            <div class="ncm-recap-row"><span>Média</span><strong>${mediaInfo}</strong></div>
        `;
    }

    let _ncmActusPreviewTimer = null;
    function _ncmActusSyncPreview() {
        clearTimeout(_ncmActusPreviewTimer);
        _ncmActusPreviewTimer = setTimeout(() => {
            const ta = document.getElementById('ncmActusContent');
            const preview = document.getElementById('ncmActusText');
            if (!ta || !preview) return;
            let val = ta.value;
            val = val.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
            val = val.replace(/\*(.+?)\*/g, '<i>$1</i>');
            // Colored highlights: ==[#HEX]text== (renderMarkdown format) and legacy ==#HEX text==
            val = val.replace(/==\[#([0-9a-fA-F]{3,6})\](.+?)==/g,
                (m, color, txt) => `<mark class="hl-mark" style="--hlc:#${color}">${txt}</mark>`);
            val = val.replace(/==#([0-9a-fA-F]{6}) (.+?)==/g,
                (m, color, txt) => `<mark class="hl-mark" style="--hlc:#${color}">${txt}</mark>`);
            val = val.replace(/==(.+?)==/g, '<mark class="hl-mark" style="--hlc:#ffd000">$1</mark>');
            val = val.replace(/__(.+?)__/g, '<u>$1</u>');
            val = val.replace(/~~(.+?)~~/g, '<s>$1</s>');
            val = val.replace(/\n/g, '<br>');
            preview.innerHTML = val || 'Écris le contenu du dossier ici…';
        }, 120);
    }

    function _ncmWrapSelection(ta, before, after, savedSelection) {
        const start = savedSelection && savedSelection.textareaId === ta.id ? savedSelection.start : ta.selectionStart;
        const end = savedSelection && savedSelection.textareaId === ta.id ? savedSelection.end : ta.selectionEnd;
        const text = ta.value;
        const selected = text.substring(start, end) || 'texte';
        ta.value = text.substring(0, start) + before + selected + after + text.substring(end);
        const newPos = start + before.length;
        ta.selectionStart = newPos;
        ta.selectionEnd = newPos + selected.length;
        ta.focus();

        // Sync preview selon le textarea
        if (ta.id === 'ncmActusContent') {
            _ncmActusSyncPreview();
        } else if (ta.id === 'ncmUpdateShortDesc') {
            const preview = document.getElementById('ncmUpdateShortDescPreview');
            if (preview) preview.textContent = ta.value || '';
        }
    }

    let _ncmHlColor = '#ffc832';
    let _ncmHlPending = false;

    function _ncmFormatText(type, textareaId, savedSelection) {
        const ta = document.getElementById(textareaId || 'ncmActusContent');
        if (!ta) return;
        const map = {
            bold: ['**', '**'],
            italic: ['*', '*'],
            underline: ['__', '__'],
            strike: ['~~', '~~'],
        };
        if (type === 'highlight') {
            const tag = '==[#' + _ncmHlColor.replace('#','') + ']';
            const close = '==';
            _ncmWrapSelection(ta, tag, close, savedSelection);
            return;
        }
        const pair = map[type];
        if (pair) _ncmWrapSelection(ta, pair[0], pair[1]);
    }

    let _ncmHlSelection = null;
    ['ncmHlColorInput', 'ncmHlColorInputFull'].forEach(inputId => {
        document.getElementById(inputId)?.addEventListener('pointerdown', () => {
            const textareaId = inputId === 'ncmHlColorInputFull' ? 'ncmUpdateFullDesc' : 'ncmActusContent';
            const ta = document.getElementById(textareaId);
            if (!ta) return;
            _ncmHlSelection = { textareaId, start: ta.selectionStart, end: ta.selectionEnd };
            _ncmHlPending = true;
        });
    });

    document.addEventListener('change', function(e) {
        if (e.target.id === 'ncmHlColorInput') {
            _ncmHlColor = e.target.value;
            const swatch = document.getElementById('ncmHlSwatch');
            if (swatch) swatch.style.background = _ncmHlColor;
            if (_ncmHlPending) {
                _ncmHlPending = false;
                _ncmFormatText('highlight', 'ncmActusContent', _ncmHlSelection);
                _ncmHlSelection = null;
            }
        }
        if (e.target.id === 'ncmHlColorInputFull') {
            _ncmHlColor = e.target.value;
            const swatch = document.getElementById('ncmHlSwatchFull');
            if (swatch) swatch.style.background = _ncmHlColor;
            if (_ncmHlPending) {
                _ncmHlPending = false;
                _ncmFormatText('highlight', 'ncmUpdateFullDesc', _ncmHlSelection);
                _ncmHlSelection = null;
            }
        }
    });

    // ── Ctrl+Shift+E unifié ──────────────────────────────────────────
    // inline editor → sélecteur de couleur  ·  textarea /new → surlignage
    // ailleurs → bascule du mode édition
    document.addEventListener('keydown', function(e) {
        if (!(e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'e')) return;
        const inlineTa = document.getElementById('editInlineTextarea');
        const taActus  = document.getElementById('ncmActusContent');
        const taFull   = document.getElementById('ncmUpdateFullDesc');
        const taShort  = document.getElementById('ncmUpdateShortDesc');
        const active   = document.activeElement;
        if (inlineTa && active === inlineTa) {
            e.preventDefault();
            _fmtHlPending = true;
            document.getElementById('fmtHlColorInput')?.click();
            return;
        }
        if ((taActus && active === taActus) || (taFull && active === taFull) || (taShort && active === taShort)) {
            e.preventDefault();
            e.stopPropagation();
            _ncmHlPending = true;
            const inputId = active === taFull ? 'ncmHlColorInputFull' : 'ncmHlColorInput';
            _ncmHlSelection = { textareaId: active.id, start: active.selectionStart, end: active.selectionEnd };
            document.getElementById(inputId)?.click();
            return;
        }
        e.preventDefault();
        toggleEditMode();
    });

    // ══════════════════════════════════════════════════════════════
    //  COMMANDE /DELETE — Suppression de N'IMPORTE QUELLE carte
    // ══════════════════════════════════════════════════════════════
    let _editingCustomCardId = '';
    function _openCustomCardEdit(cardId) {
        const card = _ccLoad().find(item => item.id === cardId);
        if (!card) { editLog('err', 'Cette card n’est plus disponible dans Firebase.'); return; }
        let modal = document.getElementById('editCustomCardModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'editCustomCardModal';
            modal.innerHTML = `<form class="ecm-panel" role="dialog" aria-modal="true" aria-labelledby="ecmTitle" onsubmit="event.preventDefault();_saveCustomCardEdit()">
                <h2 class="ecm-title" id="ecmTitle">✏️ Modifier la card</h2>
                <p class="ecm-note">Corrige le lien ou les informations puis enregistre. Cette modification ne renvoie pas de notification.</p>
                <label class="ecm-field">Titre<input id="ecmCardTitle" maxlength="300" required></label>
                <label class="ecm-field">Lien de l’image ou de la vidéo<input id="ecmCardSrc" type="text" spellcheck="false"></label>
                <label class="ecm-field">Badge<input id="ecmCardBadge" maxlength="100"></label>
                <label class="ecm-field">Petit texte au-dessus du titre<input id="ecmCardEyebrow" maxlength="160"></label>
                <label class="ecm-field">Texte du bouton<input id="ecmCardButton" maxlength="100"></label>
                <label class="ecm-field">Section<select id="ecmCardSection"></select></label>
                <label class="ecm-field">Média<select id="ecmCardMedia"><option value="image">Image</option><option value="video">Vidéo</option></select></label>
                <label class="ecm-field">Lien de la source (facultatif)<input id="ecmCardSource" type="url" inputmode="url"></label>
                <label class="ecm-field">Fiabilité<select id="ecmCardVerification"><option value="unverified">À vérifier</option><option value="rumor">Rumeur / non confirmé</option><option value="confirmed">Confirmé par la source indiquée</option></select></label>
                <div class="ecm-status" id="ecmCardStatus" aria-live="polite"></div>
                <div class="ecm-actions"><button class="ecm-cancel" type="button" onclick="_closeCustomCardEdit()">Annuler</button><button class="ecm-save" id="ecmCardSave" type="submit">Enregistrer</button></div>
            </form>`;
            modal.addEventListener('click', event => { if (event.target === modal) _closeCustomCardEdit(); });
            document.body.appendChild(modal);
        }
        _editingCustomCardId = card.id;
        const sectionSelect = document.getElementById('ecmCardSection');
        sectionSelect.innerHTML = '';
        document.querySelectorAll('.category-section').forEach(section => {
            const option = document.createElement('option');
            option.value = section.id;
            option.textContent = section.querySelector('h2')?.textContent?.trim() || section.id.replace('cat-', '');
            sectionSelect.appendChild(option);
        });
        document.getElementById('ecmCardTitle').value = card.title || '';
        document.getElementById('ecmCardSrc').value = card.src || '';
        document.getElementById('ecmCardBadge').value = card.badge || '';
        document.getElementById('ecmCardEyebrow').value = card.eyebrow || '';
        document.getElementById('ecmCardButton').value = card.btnLabel || '';
        sectionSelect.value = card.sectionId || '';
        document.getElementById('ecmCardMedia').value = card.mediaType === 'video' ? 'video' : 'image';
        document.getElementById('ecmCardSource').value = card.sourceUrl || '';
        document.getElementById('ecmCardVerification').value = card.verificationStatus || 'unverified';
        document.getElementById('ecmCardStatus').textContent = '';
        document.getElementById('ecmCardSave').disabled = false;
        modal.classList.add('is-open');
        document.getElementById('ecmCardTitle').focus();
    }

    function _closeCustomCardEdit() {
        document.getElementById('editCustomCardModal')?.classList.remove('is-open');
        _editingCustomCardId = '';
    }

    async function _saveCustomCardEdit() {
        const cardId = _editingCustomCardId;
        const original = _ccLoad().find(item => item.id === cardId);
        const status = document.getElementById('ecmCardStatus');
        const saveButton = document.getElementById('ecmCardSave');
        if (!original || !status || !saveButton) return;
        const updated = {
            ...original,
            title: document.getElementById('ecmCardTitle').value.trim(),
            src: document.getElementById('ecmCardSrc').value.trim(),
            badge: document.getElementById('ecmCardBadge').value.trim(),
            eyebrow: document.getElementById('ecmCardEyebrow').value.trim(),
            btnLabel: document.getElementById('ecmCardButton').value.trim(),
            sectionId: document.getElementById('ecmCardSection').value,
            mediaType: document.getElementById('ecmCardMedia').value,
            sourceUrl: document.getElementById('ecmCardSource').value.trim(),
            verificationStatus: document.getElementById('ecmCardVerification').value,
            updatedAt: Date.now(),
        };
        if (!updated.title || !document.getElementById(updated.sectionId)) {
            status.textContent = 'Le titre et une section valide sont nécessaires.';
            return;
        }
        if (updated.kind !== 'actus' && updated.kind !== 'message' && updated.mediaType === 'video' && !updated.src) {
            status.textContent = 'Ajoute le lien de la vidéo.';
            return;
        }
        if (updated.sourceUrl && !/^https?:\/\//i.test(updated.sourceUrl)) { status.textContent = 'Le lien source doit commencer par https:// ou http://.'; return; }
        if (updated.verificationStatus === 'confirmed' && !updated.sourceUrl) { status.textContent = 'Ajoute une source avant de marquer cette information comme confirmée.'; return; }
        saveButton.disabled = true;
        status.style.color = '#c9d9ff';
        status.textContent = 'Enregistrement sans notification…';
        try {
            await callUpdateRelay('updateCard', { card: updated });
            const cards = _ccLoad().map(item => item.id === cardId ? updated : item);
            _ccSave(cards);
            document.querySelectorAll(`[data-cc-id="${cardId}"]`).forEach(element => element.remove());
            cards.forEach(_renderOneCard);
            _autoCreateGroups(cards);
            _syncGroupCards(cards);
            document.querySelectorAll('.category-section:not(#cat-actus)').forEach(section => {
                _originalOrder.set(section.id, [...section.querySelectorAll('.news-grid > .news-card, .news-grid > .group-card')]);
            });
            _sortAllSections(false);
            _injectDateLabels();
            if (_activeGroupDrawerId && GROUP_DATA[_activeGroupDrawerId]) openGroupDrawer(_activeGroupDrawerId);
            _closeCustomCardEdit();
            editLog('ok', `Card « ${updated.title} » modifiée sans envoyer de notification.`);
            _cmdDelete();
        } catch (error) {
            status.style.color = '#ffb0b0';
            status.textContent = `Échec de l’enregistrement : ${error?.message || 'erreur inconnue'}`;
            saveButton.disabled = false;
        }
    }

    let _dcmCurrentFilter = 'all';
    let _dcmFilterTimer = null;

    function _cmdDelete() {
        const list = document.getElementById('dcmList');
        if (!list) return;

        const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
        const requestMode = _isModeratorRequestMode();
        const headerTitle = document.querySelector('#deleteCardModal .dcm-header-title');
        const headerSub = document.querySelector('#deleteCardModal .dcm-header-sub');
        const headerIcon = document.querySelector('#deleteCardModal .dcm-header-icon');
        if (headerTitle) headerTitle.textContent = requestMode
            ? (isPt ? 'Pedir a exclusão de um card' : 'Demander une suppression')
            : (isPt ? 'Excluir um card' : 'Supprimer une carte');
        if (headerSub) headerSub.textContent = requestMode
            ? (isPt ? 'O proprietário confirma antes da exclusão' : 'Le propriétaire confirme avant la suppression')
            : (isPt ? 'Ação irreversível — é preciso digitar a senha' : 'Action irréversible — mot de passe requis');
        if (headerIcon) headerIcon.textContent = requestMode ? '📨' : '🗑️';

        // Reset search + filtre
        const searchEl = document.getElementById('dcmSearch');
        if (searchEl) searchEl.value = '';
        _dcmCurrentFilter = 'all';
        document.querySelectorAll('.dcm-filter-btn').forEach(b => b.classList.toggle('is-active', b.dataset.filter === 'all'));

        // Collecter toutes les cards par section
        const sections = [
            { id: 'cat-actus',  label: 'Actus',   filter: 'actus',  icon: '📰' },
            { id: 'cat-fruit',  label: 'Fruits & Reworks', filter: 'fruit', icon: '🍎' },
            { id: 'cat-vfx',   label: 'VFX',      filter: 'vfx',    icon: '✨' },
            { id: 'cat-gameplay', label: 'Gameplay', filter: 'gameplay', icon: '🎮' },
            { id: 'cat-map',   label: 'Map',       filter: 'map',    icon: '🗺️' },
            { id: 'cat-gui',   label: 'GUI',       filter: 'gui',    icon: '🖥️' },
            { id: 'cat-messages', label: 'Messages',  filter: 'msg',    icon: '🔐' },
            { id: 'cat-updates', label: 'Updates', filter: 'updates', icon: '🆙' },
        ];
        const counts = { all: 0, actus: 0, fruit: 0, vfx: 0, gameplay: 0, map: 0, gui: 0, msg: 0, groupe: 0, updates: 0 };
        let html = '';
        let totalIdx = 0;

        sections.forEach(sec => {
            const secEl = document.getElementById(sec.id);
            if (!secEl) return;
            const isUpdatesSection = sec.filter === 'updates';
            const cards = [...secEl.querySelectorAll('.news-card, .group-card, .secret-bulletin, .msg-card' + (isUpdatesSection ? ', .update-card' : ''))];
            if (cards.length === 0) return;

            html += `<div class="dcm-section-sep" data-sep-filter="${sec.filter}">${sec.icon} ${sec.label} <span style="color:rgba(255,255,255,0.35);font-weight:400">(${cards.length})</span></div>`;

            cards.forEach(card => {
                const isGroup  = card.classList.contains('group-card');
                const isActus  = card.classList.contains('secret-bulletin');
                const isMsg    = card.classList.contains('msg-card');
                const isUpdate = card.classList.contains('update-card');
                const title    = card.querySelector('.news-card__title,.group-card__title,.msg-card__title,.update-card__title,h2')?.textContent?.trim() || 'Sans titre';
                const badge    = card.querySelector('.news-card__badge,.group-card__badge')?.textContent?.trim() || (isActus?'ACTUS':isMsg?'MSG':isUpdate?'UPDATE':'');
                const ccId     = card.dataset.ccId || null;
                const updateId = isUpdate ? (card.getAttribute('onclick')?.match(/openUpdateModal\('([^']+)'\)/)?.[1] || null) : null;
                const staticId = card.dataset.staticId || ('static_' + (totalIdx++));
                const uid      = updateId || ccId || staticId;
                const imgEl    = card.querySelector('.news-card__image,.group-card__image');
                const imgSrc   = imgEl?.tagName === 'IMG' ? imgEl.src : '';
                const isVideo  = imgEl?.tagName === 'VIDEO';
                const isDataUrl = imgSrc && imgSrc.indexOf('data:') === 0;
                const thumb    = isActus ? `<span style="font-size:22px">📰</span>`
                    : isMsg    ? `<span style="font-size:22px">🔐</span>`
                    : isUpdate  ? `<span style="font-size:22px">🆙</span>`
                    : (imgSrc && !isDataUrl)
                        ? `<img src="${_ccEsc(imgSrc)}" alt="" loading="lazy" decoding="async" style="width:56px;height:56px;object-fit:cover;border-radius:6px;">`
                    : `<span style="font-size:20px">${isGroup?'📦':isVideo?'🎬':'🖼️'}</span>`;
                const typeLabel = isActus?' · actus':isMsg?' · message':isUpdate?' · update':isGroup?' · groupe':ccId?' · firebase':' · statique';

                html += `<div class="dcm-item" id="dcm-item-${uid}"
                    data-section="${sec.filter}" data-title="${_ccEsc(title.toLowerCase())}"
                    data-badge="${_ccEsc(badge.toLowerCase())}">
                    <div class="dcm-item-thumb">${thumb}</div>
                    <div class="dcm-item-info">
                        <div class="dcm-item-top">
                            <span class="dcm-item-badge">${_ccEsc(badge||sec.label)}</span>
                            <span class="dcm-item-type">${typeLabel}</span>
                        </div>
                        <div class="dcm-item-title">${_ccEsc(title)}</div>
                    </div>
                    <div class="dcm-item-actions">
                        ${ccId ? `<button class="dcm-item-edit" onclick="_openCustomCardEdit('${ccId}')">Modifier</button>` : ''}
                        <button class="dcm-item-del" onclick="_dcmOpenConfirm('${uid}')">Supprimer</button>
                    </div>
                </div>
                <div class="dcm-confirm-zone" id="dcm-confirm-${uid}" data-section="${sec.filter}">
                    <div class="dcm-confirm-label">🔒 Mot de passe requis pour supprimer <strong style="color:#fff">"${_ccEsc(title)}"</strong></div>
                    <input class="dcm-confirm-pwd" type="password" placeholder="Entrer le mot de passe…"
                        id="dcm-pwd-${uid}"
                        onkeydown="if(event.key==='Enter')_cmdDeleteConfirm('${uid}','${ccId||''}','${staticId}','${updateId||''}')">
                    <div class="dcm-confirm-status" id="dcm-status-${uid}" aria-live="polite"></div>
                    <div class="dcm-confirm-actions">
                        <button class="dcm-confirm-cancel" onclick="_dcmCloseConfirm('${uid}')">Annuler</button>
                        <button class="dcm-confirm-ok" onclick="_cmdDeleteConfirm('${uid}','${ccId||''}','${staticId}','${updateId||''}')">🗑️ Supprimer</button>
                    </div>
                </div>`;

                counts[sec.filter] = (counts[sec.filter] || 0) + 1;
                counts.all++;
            });
        });

        // Groupes inline
        const groupItems = [];
        Object.entries(GROUP_DATA).forEach(([gid, g]) => {
            (g.items||[]).forEach((item, idx) => {
                if (!item._ccId && !item._staticId) return;
                groupItems.push({ gid, idx, item, groupBadge: g.badge });
            });
        });
        if (groupItems.length > 0) {
            html += `<div class="dcm-section-sep" data-sep-filter="groupe">📦 Items dans les groupes <span style="color:rgba(255,255,255,0.35);font-weight:400">(${groupItems.length})</span></div>`;
            groupItems.forEach(({ gid, idx: gi, item, groupBadge }) => {
                const uid = 'grp_' + gid + '_' + gi;
                const groupCcId = item._ccId || '';
                const groupStaticId = item._staticId || '';
                const thumb = item.type === 'video' ? `<span style="font-size:22px">🎬</span>` : `<span style="font-size:22px">🖼️</span>`;
                html += `<div class="dcm-item" id="dcm-item-${uid}" data-section="groupe" data-title="${_ccEsc((item.label||'').toLowerCase())}" data-badge="${_ccEsc((item.badge||groupBadge||gid).toLowerCase())}">
                    <div class="dcm-item-thumb">${thumb}</div>
                    <div class="dcm-item-info">
                        <div class="dcm-item-top">
                            <span class="dcm-item-badge">${_ccEsc(item.badge||groupBadge||gid)}</span>
                            <span class="dcm-item-type"> · dans ${gid}</span>
                        </div>
                        <div class="dcm-item-title">${_ccEsc(item.label||'Sans titre')}</div>
                    </div>
                    <div class="dcm-item-actions">
                        ${groupCcId ? `<button class="dcm-item-edit" onclick="_openCustomCardEdit('${groupCcId}')">Modifier</button>` : ''}
                        <button class="dcm-item-del" onclick="_dcmOpenConfirm('${uid}')">Supprimer</button>
                    </div>
                </div>
                <div class="dcm-confirm-zone" id="dcm-confirm-${uid}" data-section="groupe">
                    <div class="dcm-confirm-label">🔒 Mot de passe requis pour supprimer <strong style="color:#fff">"${_ccEsc(item.label||'')}"</strong></div>
                    <input class="dcm-confirm-pwd" type="password" placeholder="Entrer le mot de passe…"
                        id="dcm-pwd-${uid}" onkeydown="if(event.key==='Enter')_cmdDeleteConfirm('${uid}','${groupCcId}','${groupStaticId}')">
                    <div class="dcm-confirm-status" id="dcm-status-${uid}" aria-live="polite"></div>
                    <div class="dcm-confirm-actions">
                        <button class="dcm-confirm-cancel" onclick="_dcmCloseConfirm('${uid}')">Annuler</button>
                        <button class="dcm-confirm-ok" onclick="_cmdDeleteConfirm('${uid}','${groupCcId}','${groupStaticId}')">🗑️ Supprimer</button>
                    </div>
                </div>`;
                counts.groupe++;
                counts.all++;
            });
        }

        if (counts.all === 0) {
            html = '<div class="dcm-empty"><div class="dcm-empty-icon">🗂️</div><div class="dcm-empty-text">Aucune carte dans la page</div></div>';
        }
        list.innerHTML = html;
        _dcmUpdateCounts(counts);
        document.getElementById('deleteCardModal')?.classList.add('is-open');
    }

    function _dcmUpdateCounts(counts) {
        ['all','actus','fruit','vfx','gameplay','map','gui','msg','groupe','updates'].forEach(k => {
            const el = document.getElementById('dcmCount-' + k);
            if (el) el.textContent = counts[k] || 0;
        });
    }

    function _dcmSetFilter(filter) {
        _dcmCurrentFilter = filter;
        document.querySelectorAll('.dcm-filter-btn').forEach(b => b.classList.toggle('is-active', b.dataset.filter === filter));
        _dcmApplyFilterSearch();
    }

    function _dcmFilter() {
        clearTimeout(_dcmFilterTimer);
        _dcmFilterTimer = setTimeout(_dcmApplyFilterSearch, 120);
    }

    function _dcmApplyFilterSearch() {
        const list = document.getElementById('dcmList');
        if (!list) return;
        const q = (document.getElementById('dcmSearch')?.value || '').toLowerCase().trim();
        const f = _dcmCurrentFilter;
        const items = list.querySelectorAll('.dcm-item');
        const visibleBySection = new Map();
        items.forEach(item => {
            const secMatch = f === 'all' || item.dataset.section === f;
            const titleMatch = !q || (item.dataset.title || '').includes(q) || (item.dataset.badge || '').includes(q);
            const show = secMatch && titleMatch;
            item.style.display = show ? '' : 'none';
            if (show) visibleBySection.set(item.dataset.section, true);
        });
        // Séparateurs : cacher si aucun item visible dans leur section
        list.querySelectorAll('.dcm-section-sep').forEach(sep => {
            const secFilter = sep.dataset.sepFilter;
            sep.style.display = (f === 'all' || secFilter === f) && visibleBySection.has(secFilter) ? '' : 'none';
        });
        // Cacher aussi les confirm-zones qui ne sont pas visibles
        list.querySelectorAll('.dcm-confirm-zone').forEach(z => {
            const uid = z.id.replace('dcm-confirm-', '');
            const item = document.getElementById('dcm-item-' + uid);
            if (item && item.style.display === 'none') z.classList.remove('is-open');
        });
    }
    function _isModeratorRequestMode() {
        const access = window.BloxModerator?.access;
        return !!(access?.isModerator && !access?.isOwner);
    }

    function _dcmOpenConfirm(uid) {
        document.querySelectorAll('.dcm-confirm-zone').forEach(z => z.classList.remove('is-open'));
        const zone = document.getElementById('dcm-confirm-' + uid);
        if (zone) {
            const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
            zone.classList.add('is-open');
            const status = document.getElementById('dcm-status-' + uid);
            const input = zone.querySelector('.dcm-confirm-pwd');
            const label = zone.querySelector('.dcm-confirm-label');
            const button = zone.querySelector('.dcm-confirm-ok');
            const requestMode = _isModeratorRequestMode();
            if (status) {
                status.textContent = requestMode
                    ? (isPt ? 'O proprietário será avisado por notificação e no Discord.' : 'Le propriétaire sera prévenu par notification et sur Discord.')
                    : '';
                status.style.color = requestMode ? 'rgba(255,208,138,.75)' : '';
            }
            if (input) {
                input.type = requestMode ? 'text' : 'password';
                input.value = '';
                input.placeholder = requestMode
                    ? (isPt ? 'Motivo da exclusão (opcional)…' : 'Motif de la suppression (optionnel)…')
                    : (isPt ? 'Digite a senha…' : 'Entrer le mot de passe…');
            }
            if (label) {
                const title = label.querySelector('strong')?.outerHTML || '';
                label.innerHTML = requestMode
                    ? (isPt ? `📨 Pedir a exclusão de ${title}` : `📨 Demander la suppression de ${title}`)
                    : (isPt ? `🔒 Senha necessária para excluir ${title}` : `🔒 Mot de passe requis pour supprimer ${title}`);
            }
            if (button) button.textContent = requestMode
                ? (isPt ? '📨 Pedir' : '📨 Demander')
                : (isPt ? '🗑️ Excluir' : '🗑️ Supprimer');
            input?.focus();
        }
    }
    function _dcmCloseConfirm(uid) {
        const zone = document.getElementById('dcm-confirm-' + uid);
        if (zone) {
            const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
            zone.classList.remove('is-open');
            const p = document.getElementById('dcm-pwd-' + uid); if(p) p.value='';
            const status = document.getElementById('dcm-status-' + uid); if(status) status.textContent='';
            const button = zone.querySelector('.dcm-confirm-ok');
            if (button) {
                button.disabled = false;
                button.textContent = _isModeratorRequestMode()
                    ? (isPt ? '📨 Pedir' : '📨 Demander')
                    : (isPt ? '🗑️ Excluir' : '🗑️ Supprimer');
            }
        }
    }
    async function _cmdDeleteConfirm(uid, ccId, staticId, updateId) {
        const isPt = /^pt-br$/i.test(document.documentElement.lang || '');
        const zone = document.getElementById('dcm-confirm-' + uid);
        const status = document.getElementById('dcm-status-' + uid);
        const input = document.getElementById('dcm-pwd-' + uid);
        const button = zone?.querySelector('.dcm-confirm-ok');
        const pwd = input?.value || '';
        const requestMode = _isModeratorRequestMode();
        const fail = message => {
            if (status) { status.style.color = '#ff9a9a'; status.textContent = message; }
            if (button) { button.disabled = false; button.textContent = requestMode ? (isPt ? '📨 Pedir' : '📨 Demander') : (isPt ? '🗑️ Excluir' : '🗑️ Supprimer'); }
        };
        if (status) status.textContent = '';

        // Un modérateur ne supprime pas directement : sa demande part au
        // propriétaire (notification push + MP Discord) pour confirmation.
        if (requestMode) {
            const kind = updateId ? 'update' : ccId ? 'custom' : 'static';
            const targetId = updateId || ccId || staticId;
            const title = zone?.querySelector('.dcm-confirm-label strong')?.textContent?.trim() || (isPt ? 'Card sem título' : 'Card sans titre');
            if (!targetId) { fail(isPt ? 'Alvo da exclusão não encontrado.' : 'Cible de suppression introuvable.'); return; }
            if (!window.BloxModerator?.requestDeletion) {
                fail(isPt ? 'O módulo de moderação não foi carregado. Recarrega a página.' : 'Le module de modération n’est pas chargé. Recharge la page.');
                return;
            }
            if (button) { button.disabled = true; button.textContent = isPt ? 'Enviando…' : 'Envoi…'; }
            if (status) { status.style.color = '#ffd08a'; status.textContent = isPt ? 'Enviando o pedido…' : 'Envoi de la demande…'; }
            try {
                await window.BloxModerator.requestDeletion({ kind, targetId, title, reason: pwd });
                if (status) {
                    status.style.color = '#7ee2a8';
                    status.textContent = isPt
                        ? 'Pedido enviado. O proprietário deve confirmar antes da exclusão.'
                        : 'Demande envoyée. Le propriétaire doit la confirmer avant la suppression.';
                }
                if (button) button.textContent = isPt ? '✓ Pedido enviado' : '✓ Demande envoyée';
                setTimeout(() => _dcmCloseConfirm(uid), 3000);
            } catch (error) {
                editLog('err', 'Demande de suppression refusée : ' + (error?.message || error));
                fail(error?.message || (isPt ? 'Não foi possível enviar o pedido.' : 'Impossible d’envoyer la demande.'));
            }
            return;
        }

        if (pwd !== 'N30l!x€') {
            editLog('err', 'Mot de passe incorrect.');
            if (input) { input.style.borderColor='rgba(255,50,50,0.7)'; setTimeout(()=>input.style.borderColor='',1400); input.focus(); }
            fail(isPt ? 'Senha incorreta. Verifique e tente novamente.' : 'Mot de passe incorrect. Vérifie-le puis réessaie.');
            return;
        }
        if (button) { button.disabled = true; button.textContent = isPt ? 'Excluindo…' : 'Suppression…'; }
        if (status) { status.style.color = '#ffd08a'; status.textContent = isPt ? 'Excluindo…' : 'Suppression en cours…'; }

        // ── GESTION SPÉCIFIQUE POUR LES UPDATES ──
        if (updateId) {
            try {
                await callUpdateRelay('delete', { updateId });
            } catch (error) {
                editLog('err', 'Suppression refusée : ' + (error?.message || error));
                fail('Suppression refusée : ' + (error?.message || 'le relais est indisponible.'));
                return;
            }
            // Supprimer de UPDATES_DATA
            const idx = UPDATES_DATA.findIndex(u => u.id === updateId);
            if (idx !== -1) {
                UPDATES_DATA.splice(idx, 1);
            }

            // Supprimer l'élément DOM
            const cardEl = document.querySelector(`.update-card[onclick="openUpdateModal('${updateId}')"]`);
            if (cardEl) cardEl.remove();

            editLog('ok', 'Update supprimée.');
            _cmdDelete();
            return;
        }

        // ── GESTION STANDARD (actus, message, leak) ──
        if (ccId) {
            try {
                await callUpdateRelay('deleteCard', { cardId: ccId });
            } catch (error) {
                editLog('err', 'Suppression refusée par le relais sécurisé : ' + (error?.message || error));
                fail('Suppression refusée : ' + (error?.message || 'le relais est indisponible.'));
                return;
            }
            _ccRemove(ccId);
            // Retirer des groupes si la carte était dedans
            Object.values(GROUP_DATA).forEach(g => {
                g.items = g.items.filter(it => it._ccId !== ccId);
            });
            Object.keys(GROUP_DATA).forEach(k => {
                if (k.startsWith('auto_') && GROUP_DATA[k].items.length < 2) {
                    delete GROUP_DATA[k];
                    const gcEl = document.querySelector(`[data-auto-group="${k}"]`);
                    if (gcEl) gcEl.remove();
                }
            });
            const el = document.querySelector(`[data-cc-id="${ccId}"]`);
            if (el) el.remove();
        } else {
            // Chercher dans tous les types : news-card, group-card, secret-bulletin
            try {
                await callUpdateRelay('deleteStaticCard', { staticId });
            } catch (error) {
                editLog('err', 'Suppression refusée par le relais sécurisé : ' + (error?.message || error));
                fail('Suppression refusée : ' + (error?.message || 'le relais est indisponible.'));
                return;
            }
            const el = document.querySelector(`[data-static-id="${staticId}"]`);
            if (el) el.remove();
            _removeGroupStaticItem(staticId);
        }
        document.querySelectorAll('.category-section:not(#cat-actus)').forEach(s => {
            _originalOrder.set(s.id, [...s.querySelectorAll('.news-grid > .news-card, .news-grid > .group-card')]);
        });
        _sortAllSections(false);
        editLog('ok', 'Élément supprimé.');
        _cmdDelete();
    }


    // ══════════════════════════════════════════════════════════════
    //  COMMANDES TEXTUELLES
    // ══════════════════════════════════════════════════════════════
    function handleEditCmd(e) {
        if (e.key !== 'Enter') return;
        const inp = document.getElementById('editCmdInput');
        const raw = (inp?.value || '').trim();
        inp.value = '';
        if (!raw) return;
        const cmd  = raw.split(' ')[0].toLowerCase();
        const args = raw.slice(cmd.length).trim();

        if (cmd === '/reset') {
            callUpdateRelay('resetContentEdits').then(() => {
                localStorage.removeItem(EDIT_KEY);
                editLog('ok', 'Toutes les modifications ont été réinitialisées. Rechargez la page.');
            }).catch(err => editLog('err', 'Réinitialisation refusée par le relais sécurisé : ' + (err?.message || err)));
        } else if (cmd === '/list') {
            const edits = loadEdits();
            const keys  = Object.keys(edits);
            if (keys.length === 0) { editLog('info', 'Aucune modification enregistrée.'); }
            else keys.forEach(k => editLog('info', k + ' → "' + (edits[k]||'').slice(0,30) + '"'));
        } else if (cmd === '/export') {
            const blob = new Blob([JSON.stringify(loadEdits(), null, 2)], {type:'application/json'});
            const a = Object.assign(document.createElement('a'), {href:URL.createObjectURL(blob), download:'blox_edits.json'});
            a.click(); editLog('ok', 'Export téléchargé.');
        } else if (cmd === '/new') {
            _cmdNew();
        } else if (cmd === '/delete' || cmd === '/supp') {
            _cmdDelete();
        } else if (cmd === '/help') {
            editLog('info', '/new — créer une carte  |  /delete — supprimer une carte');
            editLog('info', '/list — voir les édits  |  /export — JSON  |  /reset — tout effacer');
        } else {
            editLog('err', 'Commande inconnue : ' + cmd + '. Tape /help.');
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        applyStoredEdits();

        // 1. Assigner des IDs stables aux cards statiques (avant tout)
        _assignStaticIds();
        _assignGroupStaticIds();
        _nbApplyAll();   // badges « Nouveau » sur les cards récentes
        _injectDateLabels();   // dates relatives sur les cards
        _ensureAllVideoThumbnails(document);

        // 2. Appliquer les suppressions de cards statiques depuis Firebase
        if (FB_DELETED_REF) {
            FB_DELETED_REF.on('value', snap => {
                const deletedIds = snap.val() || [];
                const deletedList = Array.isArray(deletedIds)
                    ? deletedIds
                    : Object.keys(deletedIds).filter(sid => deletedIds[sid]);
                deletedList.forEach(sid => {
                    // Les anciennes suppressions de cards restaurées n'ont pas
                    // de date dans deleted_static_meta : on les ignore.
                    if (RESTORED_STATIC_IDS.has(sid) && !_deletedStaticMeta[sid]) return;
                    const el = document.querySelector(`[data-static-id="${sid}"]`);
                    if (el) el.remove();
                    _removeGroupStaticItem(sid);
                });
            });
            // Charge les dates de suppression et retire les cards restaurées
            // qui ont été supprimées à nouveau depuis le déploiement.
            FB_DB.ref('deleted_static_meta').on('value', snap => {
                Object.keys(_deletedStaticMeta).forEach(key => delete _deletedStaticMeta[key]);
                Object.assign(_deletedStaticMeta, snap.val() || {});
                RESTORED_STATIC_IDS.forEach(sid => {
                    if (!_deletedStaticMeta[sid]) return;
                    const el = document.querySelector(`[data-static-id="${sid}"]`);
                    if (el) el.remove();
                    _removeGroupStaticItem(sid);
                });
            }, err => console.warn('[deleted-static-meta] lecture impossible:', err));
        }

        // 3. Firebase est la source de vérité pour les cards custom
        //    → on rend uniquement depuis Firebase (pas depuis localStorage)
        //    → coalescing : on traite le dernier snapshot par burst (évite
        //      les passes complètes répétées pendant une sync/des pushes multiples)
        if (FB_CC_REF) {
            let _ccSnapTimer = null;
            let _ccLastIds = null;
            FB_CC_REF.on('value', snap => {
                clearTimeout(_ccSnapTimer);
                _ccSnapTimer = setTimeout(() => {
                    const raw = snap.val();
                    const fbCards = raw
                        ? (Array.isArray(raw) ? raw : Object.values(raw))
                        : [];
                    // Réécrire les anciens médias Discord expirés vers les copies locales.
                    fbCards.forEach(c => { if (c && c.src) c.src = _resolveLegacyMedia(c.src); });
                    _ccSave(fbCards);
                    const ids = fbCards.map(c => c.id).sort().join(',');
                    if (_ccLastIds === ids) return;
                    _ccLastIds = ids;
                    _autoCreateGroups(fbCards);
                    fbCards.forEach(_renderOneCard);
                    // Retirer du DOM les cards supprimées
                    const fbIds = new Set(fbCards.map(c => c.id));
                    document.querySelectorAll('[data-cc-id]').forEach(el => {
                        if (!fbIds.has(el.dataset.ccId)) el.remove();
                    });
                    // Remettre à jour _originalOrder avec les nouvelles cards, puis trier
                    document.querySelectorAll('.category-section:not(#cat-actus)').forEach(s => {
                        _originalOrder.set(s.id, [...s.querySelectorAll('.news-grid > .news-card, .news-grid > .group-card')]);
                    });
                    _sortAllSections(false);
                    // Synchroniser les group-cards avec les cards Firebase
                    _syncGroupCards(fbCards);
                    _injectDateLabels();
                    // _syncGroupCards peut écraser le src des images éditées → réappliquer
                    _reapplyImageEdits();
                }, 120);
            });
        } else {
            _renderCustomCards();
            _injectDateLabels();
        }

        const toast = document.getElementById('editModeToast');
        if (toast) {
            // Délai pour laisser le script OAuth initialiser _getDiscordUser
            setTimeout(() => {
                const _toastUser = typeof _getDiscordUser === 'function' ? _getDiscordUser() : null;
                if (_isDiscordEditor(_toastUser)) {
                    toast.classList.add('is-visible');
                    setTimeout(() => { toast.classList.remove('is-visible'); }, 3500);
                }
            }, 1200);
        }
        document.querySelectorAll('.news-card__badge').forEach(badge => {
            if (badge.textContent.trim().toUpperCase().includes('NOUVEAU')) {
                badge.style.cssText += 'background:linear-gradient(135deg,#ff1a1a,#cc0000)!important;box-shadow:0 2px 10px rgba(204,0,0,0.5)!important;left:auto!important;right:14px!important;';
            }
        });
    });
    
