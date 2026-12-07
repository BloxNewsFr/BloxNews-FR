    /* ════════════════════════════════════════════════════════════════
       MODAL DÉCRYPTAGE — révélation de l'image + commentaires
    ═══════════════════════════════════════════════════════════════ */
    let _ncmMsgImageData = ''; // base64 drag-drop image

    // Génère un texte "chiffré" visuel à partir du vrai texte
    function _msgCipher(text) {
        const chars = 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWwXxYyZz0123456789!@#$%^&*';
        return text.split('').map(c => {
            if (c === ' ') return ' ';
            if (c === '\n') return '\n';
            // 1 char sur 3 reste lisible, le reste est chiffré
            return Math.random() > 0.33 ? chars[Math.floor(Math.random() * chars.length)] : c;
        }).join('');
    }

    // Drag-drop image pour la card message dans /new
    function _ncmMsgFileSelected(input) {
        const file = input.files?.[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = e => {
            _ncmMsgImageData = e.target.result;
            const lbl = document.getElementById('ncmMsgImgLabel');
            const fld = document.getElementById('ncmMsgImgField');
            if (lbl) lbl.textContent = '✅ ' + file.name;
            if (fld) fld.classList.add('has-img');
        };
        reader.readAsDataURL(file);
    }
    function _ncmMsgSrcChange(val) {
        const lbl = document.getElementById('ncmMsgImgLabel');
        const fld = document.getElementById('ncmMsgImgField');
        if (val.trim()) {
            if (lbl) lbl.textContent = '🔗 URL définie';
            if (fld) fld.classList.add('has-img');
            _ncmMsgImageData = ''; // URL prime sur drag-drop
        } else {
            if (lbl) lbl.textContent = 'Image révélée au décryptage (cliquer ou URL)';
            if (fld) fld.classList.remove('has-img');
        }
    }

    /*
     * Images a afficher quand on clique sur "Decrypter" pour les anciennes cards.
     *
     * 1. Mets tes fichiers dans :
     *    ./shared/blox_leaks/Decrypt/
     *
     * 2. Remplis la ligne de la card concernee avec le nom exact du fichier :
     *    'static-shafi-felku-magnet': './shared/blox_leaks/Decrypt/mon-image.png',
     *
     * Les ids disponibles actuellement :
     * - static-shafi-felku-magnet
     * - static-shafi-discord-magnet
     * - static-e-quake
     */
    const STATIC_DECRYPT_IMAGES = {
        'static-shafi-felku-magnet': './shared/blox_leaks/Decrypt/shafi_magnet.png',
        'static-shafi-discord-magnet': './shared/blox_leaks/Decrypt/shafi_discord.png',
        'static-e-quake': './shared/blox_leaks/Decrypt/e_quake.png'
    };

    // Ouvre le modal décryptage
    function openDecryptModal(cardId, title, imgSrc) {
        const modal = document.getElementById('decryptModal');
        if (!modal) return;
        document.getElementById('decryptTitle').textContent = title || '—';
        const img = document.getElementById('decryptImg');
        const overlay = document.getElementById('decryptRevealOverlay');
        const imgWrap = document.getElementById('decryptImgWrap');
        const resolvedImgSrc = imgSrc || STATIC_DECRYPT_IMAGES[cardId] || '';

        // Toujours jouer l'animation "DÉCRYPTAGE EN COURS…" à l'ouverture
        overlay.classList.remove('done');
        if (resolvedImgSrc) {
            imgWrap.style.display = '';
            imgWrap.style.minHeight = '';
            img.src = resolvedImgSrc;
            img.style.display = 'block';
            setTimeout(() => overlay.classList.add('done'), 1400);
        } else {
            imgWrap.style.display = '';
            imgWrap.style.minHeight = '100px';
            img.src = '';
            img.style.display = 'none';
            setTimeout(() => {
                overlay.classList.add('done');
                imgWrap.style.minHeight = '';
                imgWrap.style.display = 'none';
            }, 1400);
        }

        // Commentaires
        _dcOpen('decrypt-' + cardId);

        modal.classList.add('is-active');
        document.body.style.overflow = 'hidden';
    }

    function closeDecryptModal() {
        const modal = document.getElementById('decryptModal');
        if (!modal) return;
        modal.classList.remove('is-active');
        document.body.style.overflow = '';
        document.getElementById('decryptImg').src = '';
        document.getElementById('decryptImgWrap').style.display = '';
        document.getElementById('decryptRevealOverlay').classList.remove('done');
        _dcClose();
    }

    // Commentaires pour le modal décryptage — système dédié sur _dcDB (comme _cc*/_actus*)
    let _dcCardId = null, _dcRef = null, _dcListener = null, _dcDB = [], _dcShown = 5;

    function _dcOpen(cardId) {
        if (_dcRef && _dcListener) { _dcRef.off('value', _dcListener); }
        _dcCardId = cardId; _dcDB = []; _dcShown = 5;
        _dcRef = FB_DB.ref('card_comments/' + cardId);
        _dcUpdateLogin();
        document.getElementById('decryptCommentCountBadge').textContent = '0';
        document.getElementById('decryptCommentList').innerHTML = '';
        document.getElementById('decryptCommentsBody').classList.remove('is-open');
        document.getElementById('decryptCommentsToggle').classList.remove('is-open');
        document.getElementById('decryptCommentMoreBtn').style.display = 'none';
        _dcListener = _dcRef.on('value', snap => {
            let val = snap.val();
            if (!val) { _dcDB = []; }
            else {
                if (!Array.isArray(val)) val = Object.keys(val).sort((a,b)=>Number(a)-Number(b)).map(k=>val[k]);
                const likes    = {};
                const myReacts = {};
                _dcDB.forEach(c => { likes[c.id] = c.likedByMe; myReacts[c.id] = c.myReactions || {}; });
                _dcDB = val.map(c => ({
                    ...c,
                    likedByMe:   !!likes[c.id],
                    myReactions: myReacts[c.id] || {}
                }));
            }
            _dcRender();
        }, err => console.warn('[decrypt-comments]', err));
    }

    function _dcClose() {
        if (_dcRef && _dcListener) { _dcRef.off('value', _dcListener); _dcListener = null; }
        _dcCardId = null; _dcDB = [];
    }

    function _dcUpdateLogin() {
        if (!window.currentUser && typeof _getDiscordUser === 'function') {
            const cached = _getDiscordUser();
            if (cached) window.currentUser = typeof _commentUserFromDiscord === 'function'
                ? _commentUserFromDiscord(cached)
                : { id: cached.id, username: cached.username, avatar: _discordAvatarUrl(cached) };
        }
        const banner = document.getElementById('decryptCommentLoginBanner');
        const box    = document.getElementById('decryptCommentWriteBox');
        const wrap   = document.getElementById('decryptCommentAvatarWrap');
        if (!banner || !box) return;
        if (window.currentUser) {
            banner.style.display = 'none';
            box.classList.remove('is-hidden');
            if (wrap) wrap.innerHTML = avatarHTML(window.currentUser, 28);
            _imgBindWriteBox(box);
        } else {
            banner.style.display = 'flex';
            box.classList.add('is-hidden');
        }
    }

    function toggleDecryptComments() {
        const body = document.getElementById('decryptCommentsBody');
        const tog  = document.getElementById('decryptCommentsToggle');
        const open = body.classList.toggle('is-open');
        tog?.classList.toggle('is-open', open);
        if (open) { _dcUpdateLogin(); _dcRender(); }
    }

    function _dcRender() {
        const list  = document.getElementById('decryptCommentList');
        const more  = document.getElementById('decryptCommentMoreBtn');
        const badge = document.getElementById('decryptCommentCountBadge');
        if (!list) return;
        const pinned = _dcDB.filter(c => c.pinned);
        const rest   = _dcDB.filter(c => !c.pinned).sort((a,b) => new Date(b.time) - new Date(a.time));
        const sorted = [...pinned, ...rest];
        badge.textContent = sorted.length;
        const shown = sorted.slice(0, _dcShown);
        if (shown.length === 0) {
            list.innerHTML = `<div class="card-comments-empty">🔓 Sois le premier à commenter ce document déclassifié !</div>`;
        } else {
            list.innerHTML = shown.map(c => _dcRenderItem(c)).join('');
            _imgHydrate(list);
        }
        if (more) more.style.display = sorted.length > _dcShown ? 'block' : 'none';
    }

    function _dcSave() {
        if (!_dcCardId) return Promise.resolve(false);
        return window._persistCardComments(_dcCardId, _dcDB)
            .catch(e => { console.error('[decrypt-comments] write error:', e); return false; });
    }

    function _dcRenderItem(c) {
        const _isMod  = window.currentUser && MODERATORS.includes(window.currentUser.username);
        const _canDel = window.currentUser && (_isMod || _profileOwns(c));
        const isPinned = !!c.pinned;
        const isFirst  = _dcDB.length > 0 && _dcDB.reduce((oldest, x) =>
            x.time < oldest.time ? x : oldest, _dcDB[0]).id === c.id;
        const pfx      = 'dc-';
        const replies = (c.replies||[]).map(r => {
            const canDelR = window.currentUser && (_isMod || _profileOwns(r));
            return `<div class="comment-reply" id="${pfx}reply-${r.id}">
                ${avatarHTML(r, 30)}
                <div class="comment-reply__body">
                    <div class="comment-reply__header">
                        ${discordTag()}
                        <span class="comment-item__username">${_profileEscape(_profileCommentName(r))}</span>
                        <span class="comment-item__time" title="${r.time}">${relativeTime(r.time)}</span>
                    </div>
                    <div class="comment-reply__text">${r.text}</div>
                    <div class="comment-item__actions" style="margin-top:7px">
                        <button class="comment-btn ${r.likedByMe?'comment-btn--liked':''}"
                            onclick="_dcLikeReply('${c.id}','${r.id}',this)">
                            ${commentIcon('heart',r.likedByMe)} <span class="comment-btn__like-count">${r.likes||0}</span>
                        </button>
                        ${canDelR?`<button class="comment-btn comment-btn--delete" onclick="_dcDeleteReply('${c.id}','${r.id}')">${commentIcon('trash')} Supprimer</button>`:''}
                    </div>
                </div>
            </div>`;
        }).join('');
        const reacts   = c.reactions  || {};
        const myReacts = c.myReactions || {};
        const pills    = REACTION_EMOJIS
            .filter(em => reacts[em] > 0)
            .map(em => `<button class="reaction-btn${myReacts[em]?' reacted':''}"
                onclick="_dcToggleReaction('${c.id}','${em}')" title="${em}">
                ${em} <span class="reaction-btn__count">${reacts[em]||0}</span></button>`).join('');
        const reactBar = `<div class="comment-reactions" id="${pfx}reacts-${c.id}">
            ${pills}
            <button class="reaction-add-btn" onclick="_dcOpenEmoji(event,'${c.id}')" title="Ajouter une réaction">${commentIcon('plus')}</button>
        </div>`;
        return `<div class="comment-item${isPinned?' comment-item--pinned':''}" id="${pfx}comment-${c.id}">
            ${avatarHTML(c, 38)}
            <div class="comment-item__body">
                <div class="comment-item__header">
                    ${discordTag()}
                    <span class="comment-item__username">${_profileEscape(_profileCommentName(c))}</span>
                    ${isFirst?`<span class="comment-first-badge">Premier 🎉</span>`:''}
                    ${isPinned?`<span class="comment-pin-badge">${commentIcon('pin')} Épinglé</span>`:''}
                    <span class="comment-item__time" title="${c.time}">${relativeTime(c.time)}</span>
                </div>
                <div class="comment-item__text">${c.text}</div>
                ${_imgThumbs(c)}
                ${reactBar}
                <div class="comment-item__actions">
                    <button class="comment-btn ${c.likedByMe?'comment-btn--liked':''}"
                        onclick="_dcLikeComment('${c.id}',this)">
                        ${commentIcon('heart',c.likedByMe)} <span class="comment-btn__like-count">${c.likes||0}</span>
                    </button>
                    ${window.currentUser?`<button class="comment-btn" onclick="_ccToggleReplyBox('${pfx}rw-${c.id}')">${commentIcon('reply')} Répondre</button>`:''}
                    ${_canDel?`<button class="comment-btn comment-btn--delete" onclick="_dcDelete('${c.id}')">${commentIcon('trash')} Supprimer</button>`:''}
                    ${_isMod&&!isPinned?`<button class="comment-btn comment-btn--pin" onclick="_dcPinComment('${c.id}')" title="Épingler">${commentIcon('pin')}</button>`:''}
                    ${_isMod&&isPinned?`<button class="comment-btn comment-btn--pin is-pinned" onclick="_dcUnpinComment('${c.id}')" title="Désépingler">${commentIcon('pin')}</button>`:''}
                </div>
                ${replies?`<div class="comment-replies">${replies}</div>`:''}
                <div class="comment-reply-write" id="${pfx}rw-${c.id}">
                    ${window.currentUser ? avatarHTML(window.currentUser, 30) : ''}
                    <textarea class="comment-reply-input" placeholder="Ta réponse…" rows="1" oninput="autoResize(this)"></textarea>
                    <button class="comment-reply-submit" onclick="_dcPostReply('${c.id}','${pfx}rw-${c.id}')">Poster</button>
                </div>
            </div>
        </div>`;
    }

    function _dcLikeComment(cid, btn) {
        if (!window.currentUser) return;
        const c = _dcDB.find(x => x.id === cid); if (!c) return;
        c.likedByMe = !c.likedByMe;
        c.likes = Math.max(0, (c.likes||0) + (c.likedByMe ? 1 : -1));
        if (c.likedByMe) { spawnLikeParticles(btn); animateLikeBtn(btn); }
        btn.className = 'comment-btn' + (c.likedByMe?' comment-btn--liked':'');
        btn.innerHTML = commentIcon('heart',c.likedByMe) + ' <span class="comment-btn__like-count">' + c.likes + '</span>';
        _dcSave();
    }

    function _dcDelete(cid) {
        const c = _dcDB.find(x => x.id === cid);
        _pendingDelete = () => {
            _imgDelete(c?.images);
            _dcDB = _dcDB.filter(x => x.id !== cid);
            _dcSave();
            _dcRender();
        };
        openDeleteModal();
    }

    function _dcPostReply(cid, wrapId) {
        if (!window.currentUser) return;
        const wrap = document.getElementById(wrapId);
        if (!wrap) return;
        const ta = wrap.querySelector('textarea');
        const txt = (ta?.value||'').trim(); if (!txt) return;
        const check = _filterComment(txt);
        if (check.blocked) { _showCommentWarning('Contenu inapproprié.'); return; }
        const c = _dcDB.find(x => x.id === cid); if (!c) return;
        if (!c.replies) c.replies = [];
        c.replies.push({ id: uid(), ..._profileCommentFields(),
            text: txt, time: isoNow(), likes: 0, likedByMe: false });
        ta.value = ''; ta.style.height = '';
        wrap.style.display = 'none';
        _dcSave();
        _dcRender();
    }

    function _dcLikeReply(cid, rid, btn) {
        if (!window.currentUser) return;
        const c = _dcDB.find(x => x.id === cid); if (!c) return;
        const r = (c.replies||[]).find(x => x.id === rid); if (!r) return;
        r.likedByMe = !r.likedByMe;
        r.likes = Math.max(0, (r.likes||0) + (r.likedByMe ? 1 : -1));
        if (r.likedByMe) { spawnLikeParticles(btn); animateLikeBtn(btn); }
        btn.className = 'comment-btn' + (r.likedByMe?' comment-btn--liked':'');
        btn.innerHTML = commentIcon('heart',r.likedByMe) + ' <span class="comment-btn__like-count">' + r.likes + '</span>';
        _dcSave();
    }

    function _dcDeleteReply(cid, rid) {
        _pendingDelete = () => {
            const c = _dcDB.find(x => x.id === cid); if (!c) return;
            c.replies = (c.replies||[]).filter(r => r.id !== rid);
            _dcSave();
            _dcRender();
        };
        openDeleteModal();
    }

    function _dcToggleReaction(cid, em) {
        const c = _dcDB.find(x => x.id === cid); if (!c) return;
        c.reactions   = c.reactions   || {};
        c.myReactions = c.myReactions || {};
        if (c.myReactions[em]) {
            c.reactions[em] = Math.max(0, (c.reactions[em]||0) - 1);
            delete c.myReactions[em];
            if (c.reactions[em] <= 0) delete c.reactions[em];
        } else {
            c.reactions[em] = (c.reactions[em]||0) + 1;
            c.myReactions[em] = true;
            const els = document.querySelectorAll(`[onclick*="_dcToggleReaction('${c.id}','${em}')"]`);
            els.forEach(el => { spawnEmojiParticles(el, em); animateLikeBtn(el); });
        }
        _dcSave();
        _dcRender();
    }

    function _dcOpenEmoji(e, cid) {
        const existing = document.getElementById('dc-emoji-picker');
        if (existing) { existing.remove(); return; }
        const picker = document.createElement('div');
        picker.id = 'dc-emoji-picker';
        picker.style.cssText = 'position:absolute;z-index:999;display:flex;gap:4px;padding:6px 8px;background:rgba(255,255,255,0.96);border:1px solid rgba(0,0,0,0.1);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,0.18);';
        REACTION_EMOJIS.forEach(em => {
            const b = document.createElement('button');
            b.textContent = em;
            b.style.cssText = 'border:none;background:transparent;font-size:18px;cursor:pointer;padding:2px 4px;border-radius:6px;transition:background 0.12s;';
            b.onmouseenter = () => b.style.background = 'rgba(0,0,0,0.06)';
            b.onmouseleave = () => b.style.background = 'transparent';
            b.onclick = (ev) => { ev.stopPropagation(); _dcToggleReaction(cid, em); picker.remove(); };
            picker.appendChild(b);
        });
        const rect = e.target.getBoundingClientRect();
        picker.style.left = Math.min(rect.left, window.innerWidth - 320) + 'px';
        picker.style.top = (rect.bottom + 4) + 'px';
        document.body.appendChild(picker);
        setTimeout(() => { const cl = () => { picker.remove(); document.removeEventListener('click', cl); }; document.addEventListener('click', cl); }, 10);
    }

    function _dcPinComment(cid) {
        if (!isMod()) return;
        const c = _dcDB.find(x => x.id === cid); if (!c) return;
        c.pinned = true;
        _dcSave();
        _dcRender();
    }

    function _dcUnpinComment(cid) {
        if (!isMod()) return;
        const c = _dcDB.find(x => x.id === cid); if (!c) return;
        c.pinned = false;
        _dcSave();
        _dcRender();
    }

    async function postDecryptComment() {
        if (!window.currentUser || !_dcCardId) return;
        const inp = document.getElementById('decryptCommentInput');
        const txt = (inp?.value||'').trim();
        const check = _filterComment(txt);
        if (check.blocked) { _showCommentWarning('Contenu inapproprié.'); return; }
        const taken = _imgTake(document.getElementById('decryptCommentWriteBox'));
        if (!txt && !taken.imgs.length) return;
        const c = { id: uid(), ..._profileCommentFields(),
            text: txt, time: isoNow(), likes: 0, likedByMe: false,
            replies: [], reactions: {}, myReactions: {}, pinned: false, images: [] };
        if (taken.imgs.length) {
            try { c.images = await _imgUpload(taken.imgs); }
            catch(e) { console.error('[decrypt-comments] image upload error:', e); }
        }
        _dcDB.unshift(c);
        _dcSave();
        inp.value = ''; inp.style.height = '';
        _dcRender();
    }

    function loadMoreDecryptComments() { _dcShown += 5; _dcRender(); }

    /* ════════════════════════════════════════════════════════════════
        ÉDITEUR DE CONTENU DANS LA LIGHTBOX (/edit modal)
    ═══════════════════════════════════════════════════════════════ */
    const MODAL_EDIT_STORE = 'bloxleaks_modal_edits';
    let _modalEditKey = null;
    let _modalEditOriginal = {}; // backup avant modification

    function _modalEditGetAll() {
        try { return JSON.parse(localStorage.getItem(MODAL_EDIT_STORE) || '{}'); } catch(e) { return {}; }
    }
    function _modalEditSaveAll(data) {
        try { localStorage.setItem(MODAL_EDIT_STORE, JSON.stringify(data)); } catch(e) {}
    }

    function _modalEditLoad(key) {
        const all = _modalEditGetAll();
        const data = all[key] || {};
        // Remplir les textareas (mode édition)
        document.getElementById('modal-ta-desc').value    = data.desc    || '';
        document.getElementById('modal-ta-theory').value  = data.theory  || '';
        document.getElementById('modal-ta-notes').value   = data.notes   || '';
        _modalEditOriginal = { ...data };
        // Afficher le contenu en lecture pour tous
        _mcdRefresh(data);
    }

    function _mcdRefresh(data) {
        const desc   = (data.desc   || '').trim();
        const theory = (data.theory || '').trim();
        const notes  = (data.notes  || '').trim();
        const display = document.getElementById('modalContentDisplay');
        if (!display) return;

        // Peupler les panneaux texte
        document.getElementById('mcd-text-desc').textContent   = desc;
        document.getElementById('mcd-text-theory').textContent = theory;
        document.getElementById('mcd-text-notes').textContent  = notes;

        // Afficher / masquer les onglets selon le contenu
        const tabDesc   = document.getElementById('mcd-tab-desc');
        const tabTheory = document.getElementById('mcd-tab-theory');
        const tabNotes  = document.getElementById('mcd-tab-notes');
        if (tabDesc)   tabDesc.classList.toggle('is-hidden',   !desc);
        if (tabTheory) tabTheory.classList.toggle('is-hidden', !theory);
        if (tabNotes)  tabNotes.classList.toggle('is-hidden',  !notes);

        // Montrer la zone globale uniquement s'il y a du contenu
        const hasAny = !!(desc || theory || notes);
        display.classList.toggle('has-content', hasAny);

        // Sélectionner le premier onglet visible
        if (hasAny) {
            const firstKey = desc ? 'desc' : theory ? 'theory' : 'notes';
            _mcdTab(firstKey);
        }
    }

    function _mcdTab(key) {
        ['desc','theory','notes'].forEach(k => {
            document.getElementById('mcd-tab-'   + k)?.classList.toggle('active', k === key);
            document.getElementById('mcd-panel-' + k)?.classList.toggle('active', k === key);
        });
    }

    function _modalEditToggle() {
        const panel = document.getElementById('modalEditorPanel');
        const btn   = document.getElementById('modalEditToggle');
        const isOpen = panel.classList.toggle('is-open');
        btn.classList.toggle('is-active', isOpen);
        btn.textContent = isOpen ? '✕ Fermer' : '✏️ Éditer';
        // Reset tab to first
        if (isOpen) _modalEditTab(document.querySelector('.modal-editor-tab'), 'desc');
    }

    function _modalEditTab(el, key) {
        document.querySelectorAll('.modal-editor-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.modal-editor-field').forEach(f => f.classList.remove('active'));
        if (el) el.classList.add('active');
        const field = document.getElementById('modal-field-' + key);
        if (field) field.classList.add('active');
        // Focus le textarea
        setTimeout(() => document.getElementById('modal-ta-' + key)?.focus(), 60);
    }

    function _modalEditSave() {
        if (!_modalEditKey) return;
        const all = _modalEditGetAll();
        all[_modalEditKey] = {
            desc:   document.getElementById('modal-ta-desc').value.trim(),
            theory: document.getElementById('modal-ta-theory').value.trim(),
            notes:  document.getElementById('modal-ta-notes').value.trim(),
            savedAt: new Date().toISOString()
        };
        _modalEditSaveAll(all);
        _modalEditOriginal = { ...all[_modalEditKey] };
        // Rafraîchir l'affichage immédiatement
        _mcdRefresh(all[_modalEditKey]);
        // Toast
        const tag = document.getElementById('modalEditSavedTag');
        if (tag) {
            tag.classList.add('is-visible');
            clearTimeout(tag._t);
            tag._t = setTimeout(() => tag.classList.remove('is-visible'), 2000);
        }
    }

    function _modalEditDiscard() {
        if (!_modalEditKey) return;
        document.getElementById('modal-ta-desc').value    = _modalEditOriginal.desc    || '';
        document.getElementById('modal-ta-theory').value  = _modalEditOriginal.theory  || '';
        document.getElementById('modal-ta-notes').value   = _modalEditOriginal.notes   || '';
    }
    
