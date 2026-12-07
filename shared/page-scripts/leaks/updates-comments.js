    /* ════════════════════════════════════════════════════════════════
       SYSTÈME UPDATES — v2
       Commentaires identiques au système actus (réponses, réactions,
       pin, emoji picker, relativeTime, avatarHTML…)
    ════════════════════════════════════════════════════════════════ */

    // ── Données des updates ──────────────────────────────────────
    // linkedCards : données de la vraie card à ouvrir dans le modal existant
    //   type     : 'image' ou 'video'
    //   src      : chemin vers le fichier (même valeur que data-src sur la card)
    //   cardId   : data-card-id de la card (optionnel, pour les commentaires)
    //   badge    : texte du badge (ex: 'LEAK', 'REWORK'…)
    //   section  : nom de la section (ex: '🍎 Fruits & Reworks')
    //   imgSrc   : miniature à afficher dans la grille du modal (peut être identique à src)
    //   emoji    : affiché si imgSrc est vide
    //   label    : titre de la card
    //   category : catégorie (affiché sous la miniature)
    //   catColor : couleur du badge catégorie
    const UPDATES_DATA = [];

    // ── State commentaires ───────────────────────────────────────
    const _updCommentsDB  = {};
    const _updShown       = {};
    const _updSortMode    = {};
    const _updFbListeners = {};   // pour ne pas attacher 2× le même listener
    const UPD_CC_MAX      = 5;
    let   _updModalCurrent = null;

    // ── Init compteurs Firebase et chargement des updates depuis Firebase ──
    const _updDeleted = new Set();

    function _updRenderGrid() {
        const grid = document.getElementById('updatesGrid');
        if (!grid) return;
        grid.innerHTML = '';
        UPDATES_DATA.forEach(upd => {
            if (_updDeleted.has(String(upd.id))) return;
            _renderUpdateCard(upd);
        });
    }

    function _initUpdates() {
        // 0. Suivre les ids d'updates supprimées (persistés via deleted_static_ids)
        if (typeof FB_DELETED_REF !== 'undefined' && FB_DELETED_REF) {
            FB_DELETED_REF.on('value', snap => {
                _updDeleted.clear();
                const val = snap.val();
                const ids = Array.isArray(val) ? val : (val ? Object.values(val) : []);
                ids.forEach(id => {
                    const sid = String(id);
                    if (window.BLOX_RESTORED_STATIC_IDS?.has?.(sid) && !window.BLOX_DELETED_STATIC_META?.[sid]) return;
                    _updDeleted.add(sid);
                });
                _updRenderGrid();
            });
        }

        // 1. Charger les updates depuis Firebase
        if (typeof FB_DB !== 'undefined' && FB_DB) {
            FB_DB.ref('updates').on('value', snap => {
                const raw = snap.val();
                const fbUpdates = raw
                    ? (Array.isArray(raw) ? raw : Object.values(raw))
                    : [];

                // Fusionner avec UPDATES_DATA statique (pour garder l'exemple)
                // mais prioriser les données Firebase. On garde les updates `upd-*`
                // statiques dans la liste : la card HTML les référence encore
                // (openUpdateModal('upd-001')) et _renderUpdateCard évite les doublons.
                const merged = [...UPDATES_DATA];

                fbUpdates.forEach(fbUpd => {
                    const existingIdx = merged.findIndex(u => u.id === fbUpd.id);
                    if (existingIdx !== -1) {
                        merged[existingIdx] = fbUpd;
                    } else {
                        merged.push(fbUpd);
                    }
                });

                // Mettre à jour UPDATES_DATA
                UPDATES_DATA.length = 0;
                UPDATES_DATA.push(...merged);

                // Re-render toutes les updates (les ids supprimées sont filtrées)
                _updRenderGrid();
            });
        }

        // 2. Initialiser les compteurs de commentaires
        UPDATES_DATA.forEach(upd => {
            if (_updDeleted.has(String(upd.id))) return;
            if (typeof FB_DB === 'undefined' || !FB_DB) return;
            FB_DB.ref('update_comments/' + upd.id).on('value', snap => {
                const val = snap.val();
                const count = val
                    ? (Array.isArray(val) ? val.filter(Boolean).length : Object.keys(val).length)
                    : 0;
                document.querySelectorAll(`.upd-comment-count[data-upd-id="${upd.id}"]`)
                    .forEach(el => el.textContent = count);
            });
        });
    }

    // ── Rendu Markdown simple ─────────────────────────────────────
    function _renderMarkdown(text) {
        if (!text) return '';
        let html = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            // Surlignage ==[#hex]texte== ou ==texte==
            .replace(/==\[#([0-9a-fA-F]{3,6})\](.+?)==/g, (m, c, t) =>
                `<mark class="hl-mark" style="--hlc:#${c}">${t}</mark>`)
            .replace(/==(.+?)==/g,
                '<mark class="hl-mark" style="--hlc:#ffd000">$1</mark>')
            // Gras **texte**
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            // Italique *texte*
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            // Souligné __texte__
            .replace(/__(.*?)__/g, '<u>$1</u>')
            // Barré ~~texte~~
            .replace(/~~(.*?)~~/g, '<s>$1</s>')
            // Sauts de ligne
            .replace(/\n/g, '<br>');
        return html;
    }

    function _updateLinkedChipMarkup(update) {
        const e = _ccEsc;
        return (Array.isArray(update?.linkedCards) ? update.linkedCards : [])
            .map(card => `<span class="update-card__chip">${e(card.label || 'Card')}</span>`).join('');
    }

    function _renderUpdateLinkedGrid(update) {
        const grid = document.getElementById('updModalLinkedGrid');
        if (!grid) return;
        grid.replaceChildren();
        const linkedCards = Array.isArray(update?.linkedCards) ? update.linkedCards : [];
        linkedCards.forEach(card => {
            const item = document.createElement('div');
            item.className = 'update-modal__linked-card';
            item.style.setProperty('--cat-hex', card.catColor || '#ffda00');
            const hasMedia = typeof card.src === 'string' && !!card.src;
            if (hasMedia) {
                item.addEventListener('click', () => {
                    closeUpdateModal(null);
                    setTimeout(() => _openCardModalDirect({
                        type: card.type || 'image', src: card.src, cardId: card.cardId || '',
                        badge: card.badge || 'LEAK', title: card.label || 'Card',
                        section: card.section || 'Blox Leaks'
                    }), 300);
                });
            } else {
                item.style.cursor = 'default';
                item.style.opacity = '0.65';
            }

            if (card.imgSrc) {
                const img = document.createElement('img');
                img.src = card.imgSrc;
                img.alt = card.label || '';
                img.loading = 'lazy';
                img.className = 'update-modal__linked-img';
                item.appendChild(img);
            } else {
                const placeholder = document.createElement('div');
                placeholder.className = 'update-modal__linked-img--placeholder';
                placeholder.textContent = card.emoji || '📄';
                item.appendChild(placeholder);
            }

            const info = document.createElement('div');
            info.className = 'update-modal__linked-info';
            const badge = document.createElement('div');
            badge.className = 'update-modal__linked-badge';
            badge.textContent = card.category || 'Card liée';
            const title = document.createElement('div');
            title.className = 'update-modal__linked-title';
            title.textContent = card.label || 'Card sans titre';
            info.append(badge, title);
            if (hasMedia) {
                const hint = document.createElement('div');
                hint.style.cssText = 'font-size:10px;color:#888;margin-top:2px';
                hint.textContent = 'Cliquer pour ouvrir →';
                info.appendChild(hint);
            }
            item.appendChild(info);
            grid.appendChild(item);
        });
        if (!linkedCards.length) {
            const empty = document.createElement('div');
            empty.className = 'update-modal__linked-empty';
            empty.textContent = 'Aucune card liée pour le moment.';
            grid.appendChild(empty);
        }
    }

    function _linkedPickerMatch(a, b) {
        if (a.cardId && b.cardId) return String(a.cardId) === String(b.cardId);
        if (a.src && b.src) return String(a.src) === String(b.src);
        return String(a.label || '') === String(b.label || '');
    }

    let _updLinkedPickerUpdateId = null;
    async function openUpdateLinkedPicker(event, targetUpdateId = _updModalCurrent) {
        event?.preventDefault();
        event?.stopPropagation();
        if (!_editMode || !_isDiscordEditor() || !targetUpdateId) return;
        const overlay = document.getElementById('updLinkedPickerOverlay');
        const content = document.getElementById('updLinkedPickerContent');
        const status = document.getElementById('updLinkedPickerStatus');
        const update = UPDATES_DATA.find(item => item.id === targetUpdateId);
        if (!overlay || !content || !update) return;

        _updLinkedPickerUpdateId = targetUpdateId;
        overlay.classList.add('is-open');
        overlay.setAttribute('aria-hidden', 'false');
        const subtitle = overlay.querySelector('.update-linked-picker__sub');
        if (subtitle) subtitle.textContent = `Pour « ${update.title || 'cette update'} » — sélectionne les cards à afficher.`;
        content.innerHTML = '<div style="text-align:center;padding:24px;color:#858895">Chargement des cards…</div>';
        status.textContent = 'Tu peux sélectionner plusieurs cards.';
        const source = document.getElementById('ncmLinkedCardsSelector');
        if (source) source.innerHTML = '';
        _ncmLinkedCache = null;
        _ncmLinkedCacheTs = 0;
        _ncmLoadLinkedCardsSelector();

        const startedAt = Date.now();
        while (source && !source.querySelector('.ncm-linked-card-checkbox') && Date.now() - startedAt < 6000) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        if (!source || !source.querySelector('.ncm-linked-card-checkbox')) {
            content.innerHTML = '<div style="text-align:center;padding:24px;color:#858895">Aucune card disponible pour le moment.</div>';
            status.textContent = 'Réessaie dans quelques instants.';
            return;
        }

        content.innerHTML = source.innerHTML;
        const checkboxes = [...content.querySelectorAll('.ncm-linked-card-checkbox')];
        checkboxes.forEach(input => {
            input.checked = false;
            try {
                const candidate = JSON.parse(input.dataset.cardData || '{}');
                input.checked = (update.linkedCards || []).some(current => _linkedPickerMatch(current, candidate));
            } catch (_) {}
        });
        if (typeof _ncmBindLinkedFilters === 'function') _ncmBindLinkedFilters(content);
    }

    function closeUpdateLinkedPicker(event) {
        event?.preventDefault();
        event?.stopPropagation();
        const overlay = document.getElementById('updLinkedPickerOverlay');
        overlay?.classList.remove('is-open');
        overlay?.setAttribute('aria-hidden', 'true');
        _updLinkedPickerUpdateId = null;
    }

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !document.getElementById('updLinkedPickerOverlay')?.classList.contains('is-open')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        closeUpdateLinkedPicker(null);
    }, true);

    async function saveUpdateLinkedCards() {
        const updateId = _updLinkedPickerUpdateId || _updModalCurrent;
        const update = UPDATES_DATA.find(item => item.id === updateId);
        const content = document.getElementById('updLinkedPickerContent');
        const status = document.getElementById('updLinkedPickerStatus');
        const saveButton = document.getElementById('updLinkedPickerSave');
        if (!_editMode || !_isDiscordEditor() || !updateId || !update || !content || !saveButton) return;
        const linkedCards = [];
        content.querySelectorAll('.ncm-linked-card-checkbox:checked').forEach(input => {
            try { linkedCards.push(JSON.parse(input.dataset.cardData || '{}')); } catch (_) {}
        });

        saveButton.disabled = true;
        status.textContent = 'Enregistrement…';
        try {
            let latestUpdate = update;
            if (typeof FB_DB !== 'undefined' && FB_DB) {
                const snapshot = await FB_DB.ref(`updates/${updateId}`).once('value');
                latestUpdate = snapshot.val() || update;
            }
            const updatedRecord = { ...latestUpdate, id: updateId, linkedCards };
            await callUpdateRelay('create', { update: updatedRecord });
            Object.assign(update, updatedRecord);
            if (_updModalCurrent === updateId) _renderUpdateLinkedGrid(update);
            const outerCard = [...document.querySelectorAll('#updatesGrid .update-card')]
                .find(card => card.getAttribute('onclick') === `openUpdateModal('${updateId}')`);
            const outerLinks = outerCard?.querySelector('.update-card__linked');
            if (outerLinks) outerLinks.innerHTML = _updateLinkedChipMarkup(update);
            editLog('ok', `Cards liées mises à jour pour « ${update.title} ».`);
            closeUpdateLinkedPicker(null);
        } catch (error) {
            status.textContent = error?.message || 'Échec de l’enregistrement. Réessaie.';
            editLog('err', 'Impossible de modifier les cards liées : ' + (error?.message || error));
        } finally {
            saveButton.disabled = false;
        }
    }

    // ── Ouvrir le modal ──────────────────────────────────────────
    function openUpdateModal(updId) {
        const upd = UPDATES_DATA.find(u => u.id === updId);
        if (!upd) return;
        _updModalCurrent = updId;

        document.getElementById('updModalVersion').textContent = upd.version;
        document.getElementById('updModalDate').textContent    = upd.date;
        document.getElementById('updModalTitle').textContent   = upd.title;

        // Utiliser fullDesc avec rendu markdown, fallback sur desc pour compatibilité
        const descContent = upd.fullDesc || upd.desc || '';
        const renderedDesc = _renderMarkdown(descContent);
        document.getElementById('updModalDesc').innerHTML = renderedDesc;

        _renderUpdateLinkedGrid(upd);

        // Commentaires — init Firebase une seule fois par update
        _updEnsureFirebase(updId);

        const ov = document.getElementById('updateModalOverlay');
        ov.setAttribute('aria-hidden', 'false');
        ov.classList.add('is-open');
        document.body.style.overflow = 'hidden';

        // Render UI (après que l'overlay est visible)
        _updRenderCommentUI(updId);

        // Re-tagger les éléments éditables (les IDs du modal existent maintenant dans le DOM)
        if (typeof _editMode !== 'undefined' && _editMode && typeof tagEditables === 'function') {
            setTimeout(tagEditables, 50);
        }
    }

    // ── Fermer le modal ──────────────────────────────────────────
    function closeUpdateModal(e) {
        if (e && e.target !== document.getElementById('updateModalOverlay')) return;
        const ov = document.getElementById('updateModalOverlay');
        ov.classList.remove('is-open');
        ov.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        _updModalCurrent = null;
    }

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && document.getElementById('updateModalOverlay')?.classList.contains('is-open'))
            closeUpdateModal(null);
    });

    // ── Firebase : attacher listener une seule fois ───────────────
    function _updEnsureFirebase(updId) {
        if (_updFbListeners[updId]) return;
        if (typeof FB_DB === 'undefined' || !FB_DB) return;
        _updFbListeners[updId] = true;
        if (!_updCommentsDB[updId])  _updCommentsDB[updId]  = [];
        if (!_updShown[updId])       _updShown[updId]       = UPD_CC_MAX;
        if (!_updSortMode[updId])    _updSortMode[updId]    = 'new';

        FB_DB.ref('update_comments/' + updId).on('value', snap => {
            let val = snap.val();
            if (!val) {
                _updCommentsDB[updId] = [];
            } else {
                if (!Array.isArray(val))
                    val = Object.keys(val).sort((a,b)=>Number(a)-Number(b)).map(k=>val[k]);
                // Préserver likedByMe et myReactions locaux
                const likes    = {};
                const myReacts = {};
                (_updCommentsDB[updId]||[]).forEach(c => {
                    likes[c.id]    = c.likedByMe;
                    myReacts[c.id] = c.myReactions || {};
                });
                _updCommentsDB[updId] = val.filter(Boolean).map(c => ({
                    ...c,
                    likedByMe:   !!likes[c.id],
                    myReactions: myReacts[c.id] || {}
                }));
            }
            // Màj compteur card
            const count = (_updCommentsDB[updId]||[]).length;
            document.querySelectorAll(`.upd-comment-count[data-upd-id="${updId}"]`)
                .forEach(el => el.textContent = count);
            // Màj liste si le modal est ouvert sur cet update
            if (_updModalCurrent === updId) _updRenderComments(updId);
        }, err => console.warn('[updates] Firebase error', updId, err));
    }

    // ── Render bloc commentaires complet ─────────────────────────
    function _updRenderCommentUI(updId) {
        const container = document.getElementById('updModalComments');
        if (!container) return;

        if (!window.currentUser && typeof _getDiscordUser === 'function') {
            const cached = _getDiscordUser();
            if (cached) window.currentUser = { username: cached.username, avatar: _discordAvatarUrl(cached), id: cached.id };
        }

        const user = window.currentUser;
        const loginBanner = !user ? `
            <div class="card-comments-login-banner">
                ${DISCORD_ICON}
                <span>Connecte-toi avec Discord pour commenter</span>
                <button class="cc-login-btn" onclick="_discordLogin()">Se connecter</button>
            </div>` : '';

        const writeBox = user ? `
            <div class="card-comment-write" id="updWriteBox-${updId}">
                <div class="card-comment-avatar-wrap">${avatarHTML(user, 34)}</div>
                <div class="card-comment-input-wrap" style="flex:1;min-width:0">
                    <textarea class="card-comment-input upd-cc-input" data-upd-id="${updId}"
                        placeholder="Écris un commentaire sur cette update…" rows="1"
                        oninput="autoResize(this);_updUpdateCharCounter(this,'${updId}')" maxlength="240"></textarea>
                    <span class="card-comment-char-counter" data-upd-cc-counter="${updId}">240</span>
                    <button class="card-comment-submit" onclick="_updPostComment('${updId}')">Poster</button>
                </div>
            </div>` : '';

        container.innerHTML = `
            ${loginBanner}
            ${writeBox}
            <div class="card-comment-sort-bar">
                <span class="card-comment-sort-label">Trier :</span>
                <button class="card-comment-sort-btn ${(_updSortMode[updId]||'new')==='top'?'active':''}"
                    onclick="_updSetSort('${updId}','top')">${commentIcon('trend')} Top</button>
                <button class="card-comment-sort-btn ${(_updSortMode[updId]||'new')==='new'?'active':''}"
                    onclick="_updSetSort('${updId}','new')">${commentIcon('clock')} Récents</button>
            </div>
            <div class="card-comment-divider">Commentaires</div>
            <div class="card-comment-list upd-cc-list" data-upd-id="${updId}"></div>
            <button class="card-comment-see-all upd-cc-seeall" data-upd-id="${updId}"
                onclick="_updShowMore('${updId}')" style="display:none">Voir tous les commentaires →</button>
        `;
        _updRenderComments(updId);
        _imgBindWriteBox(document.getElementById('updWriteBox-' + updId));
    }

    // ── Render liste ─────────────────────────────────────────────
    function _updRenderComments(updId) {
        const list   = document.querySelector(`.upd-cc-list[data-upd-id="${updId}"]`);
        const seeAll = document.querySelector(`.upd-cc-seeall[data-upd-id="${updId}"]`);
        if (!list) return;

        const db     = _updCommentsDB[updId] || [];
        const sort   = _updSortMode[updId]   || 'new';
        const pinned = db.filter(c => c.pinned);
        const rest   = db.filter(c => !c.pinned);
        if (sort === 'top') rest.sort((a,b)=>(b.likes||0)-(a.likes||0));
        else                rest.sort((a,b)=>new Date(b.time)-new Date(a.time));
        const sorted = [...pinned, ...rest];
        const shown  = sorted.slice(0, _updShown[updId] || UPD_CC_MAX);

        list.innerHTML = shown.length === 0
            ? `<div class="card-comments-empty">${commentIcon('chat')} Sois le premier à commenter cette update !</div>`
            : shown.map(c => _updRenderItem(c, updId)).join('');
        _imgHydrate(list);

        if (seeAll) seeAll.style.display = sorted.length > (_updShown[updId]||UPD_CC_MAX) ? 'block' : 'none';
    }

    // ── Render item — identique à _actusRenderItem ───────────────
    function _updRenderItem(c, updId) {
        const db      = _updCommentsDB[updId] || [];
        const _isMod  = window.currentUser && MODERATORS.includes(window.currentUser.username);
        const _canDel = window.currentUser && (_isMod || _profileOwns(c));
        const pfx     = 'up-' + updId + '-';
        const isPinned = !!c.pinned;
        const isFirst  = db.length === 1 && db[0].id === c.id;

        // Réponses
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
                            onclick="_updLikeReply('${updId}','${c.id}','${r.id}',this)">
                            ${commentIcon('heart',r.likedByMe)} <span class="comment-btn__like-count">${r.likes||0}</span>
                        </button>
                        ${canDelR?`<button class="comment-btn comment-btn--delete" onclick="_updDeleteReply('${updId}','${c.id}','${r.id}')">${commentIcon('trash')} Supprimer</button>`:''}
                    </div>
                </div>
            </div>`;
        }).join('');

        // Réactions
        const reacts   = c.reactions  || {};
        const myReacts = c.myReactions || {};
        const pills    = REACTION_EMOJIS
            .filter(em => reacts[em] > 0)
            .map(em => `<button class="reaction-btn${myReacts[em]?' reacted':''}"
                onclick="_updToggleReaction('${updId}','${c.id}','${em}')" title="${em}">
                ${em} <span class="reaction-btn__count">${reacts[em]||0}</span></button>`).join('');
        const reactBar = `<div class="comment-reactions" id="${pfx}reacts-${c.id}">
            ${pills}
            <button class="reaction-add-btn" onclick="_updOpenEmoji(event,'${updId}','${c.id}')" title="Ajouter une réaction">${commentIcon('plus')}</button>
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
                        onclick="_updLikeComment('${c.id}','${updId}',this)">
                        ${commentIcon('heart',c.likedByMe)} <span class="comment-btn__like-count">${c.likes||0}</span>
                    </button>
                    ${window.currentUser?`<button class="comment-btn" onclick="_actusToggleReplyBox('${pfx}rw-${c.id}')">${commentIcon('reply')} Répondre</button>`:''}
                    ${_canDel?`<button class="comment-btn comment-btn--delete" onclick="_updDeleteComment('${c.id}','${updId}')">${commentIcon('trash')} Supprimer</button>`:''}
                    ${_isMod&&!isPinned?`<button class="comment-btn" onclick="_updPinComment('${updId}','${c.id}')" title="Épingler">${commentIcon('pin')}</button>`:''}
                    ${_isMod&&isPinned?`<button class="comment-btn is-pinned" onclick="_updUnpinComment('${updId}','${c.id}')" title="Désépingler">${commentIcon('pin')}</button>`:''}
                </div>
                ${replies?`<div class="comment-replies">${replies}</div>`:''}
                <div class="comment-reply-write" id="${pfx}rw-${c.id}">
                    ${window.currentUser ? avatarHTML(window.currentUser, 30) : ''}
                    <textarea class="comment-reply-input" placeholder="Ta réponse…" rows="1" oninput="autoResize(this)"></textarea>
                    <button class="comment-reply-submit" onclick="_updPostReply('${updId}','${c.id}','${pfx}rw-${c.id}')">Poster</button>
                </div>
            </div>
        </div>`;
    }

    // ── Post commentaire ─────────────────────────────────────────
    window._updPostComment = async function(updId) {
        if (!window.currentUser) return;
        const inp = document.querySelector(`.upd-cc-input[data-upd-id="${updId}"]`);
        if (!inp) return;
        const txt = (inp?.value||'').trim();
        const check = typeof _filterComment === 'function' ? _filterComment(txt) : {blocked:false};
        if (check.blocked) { _showCommentWarning?.('Contenu inapproprié.'); return; }
        const taken = _imgTake(document.getElementById('updWriteBox-' + updId));
        if (!txt && !taken.imgs.length) return;
        const c = { id: uid(), ..._profileCommentFields(),
            text: txt, time: isoNow(), likes:0, likedByMe:false, pinned:false, replies:[], reactions:{}, images: [] };
        if (taken.imgs.length) {
            try { c.images = await _imgUpload(taken.imgs); }
            catch(e) { console.error('[updates] image upload error:', e); }
        }
        const comments = (_updCommentsDB[updId] = _updCommentsDB[updId]||[]);
        comments.unshift(c);
        _updRenderComments(updId);
        const result = await _updFirebaseSave(updId);
        if (!result.ok) {
            _updCommentsDB[updId] = comments.filter(item => item.id !== c.id);
            _updRenderComments(updId);
            const denied = String(result.error?.code || result.error?.message || '').includes('PERMISSION_DENIED');
            _updShowWriteError(updId, denied
                ? 'Commentaire non enregistré : les règles Firebase refusent l’écriture dans les commentaires des updates.'
                : 'Impossible d’enregistrer le commentaire. Vérifie ta connexion et réessaie.');
            return;
        }
        inp.value=''; inp.style.height='';
        _updUpdateCharCounter(inp, updId);
        _updRenderComments(updId);
    };

    function _updShowWriteError(updId, message) {
        const box = document.getElementById('updWriteBox-' + updId);
        if (!box) return;
        let error = box.parentElement?.querySelector('.upd-comment-write-error');
        if (!error) {
            error = document.createElement('div');
            error.className = 'upd-comment-write-error';
            error.setAttribute('role', 'status');
            error.style.cssText = 'margin:6px 0 0 48px;color:#c62828;font:500 12px/1.4 Inter,sans-serif';
            box.after(error);
        }
        error.textContent = message;
    }

    // ── Like commentaire ─────────────────────────────────────────
    const _updLikeLock = new Set();
    window._updLikeComment = function(cid, updId, btn) {
        if (_updLikeLock.has(cid) || !window.currentUser) return;
        _updLikeLock.add(cid);
        const c = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c){_updLikeLock.delete(cid);return;}
        c.likedByMe = !c.likedByMe;
        c.likes     = Math.max(0,(c.likes||0)+(c.likedByMe?1:-1));
        if (c.likedByMe) { animateLikeBtn(btn); spawnEmojiParticles(btn,'❤️'); }
        _updFirebaseSave(updId);
        _updRenderComments(updId);
        setTimeout(()=>_updLikeLock.delete(cid), 600);
    };

    // ── Delete commentaire ───────────────────────────────────────
    window._updDeleteComment = function(cid, updId) {
        if (!window.currentUser) return;
        const _del = (_updCommentsDB[updId]||[]).find(x=>x.id===cid);
        _pendingDelete = () => {
            _imgDelete(_del?.images);
            _updCommentsDB[updId] = (_updCommentsDB[updId]||[]).filter(c=>c.id!==cid);
            _updFirebaseSave(updId);
            _updRenderComments(updId);
        };
        openDeleteModal();
    };

    // ── Reply ────────────────────────────────────────────────────
    window._updPostReply = async function(updId, cid, rwId) {
        if (!window.currentUser) return;
        const box = document.getElementById(rwId);
        const ta  = box?.querySelector('textarea');
        const txt = (ta?.value||'').trim(); if (!txt) return;
        const c   = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c) return;
        c.replies = c.replies||[];
        const reply = { id:uid(), ..._profileCommentFields(), text:txt, time:isoNow(), likes:0, likedByMe:false };
        c.replies.push(reply);
        const saved = await _updFirebaseSave(updId);
        if (saved.ok) {
            try {
                const session = JSON.parse(localStorage.getItem('bloxbulletin_discord_token') || 'null');
                const token = typeof session === 'string' ? session : session?.token;
                if (token) await fetch(UPDATE_RELAY_ENDPOINT, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'notifyReply', kind: 'update', updateId: updId,
                        commentId: String(c.id), replyId: reply.id, discordAccessToken: token })
                });
            } catch (error) { console.warn('[updates] Discord reply notification unavailable', error); }
        }
        ta.value=''; ta.style.height='';
        _updRenderComments(updId);
    };

    window._updLikeReply = function(updId, cid, rid, btn) {
        if (!window.currentUser) return;
        const c = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c) return;
        const r = (c.replies||[]).find(x=>x.id===rid); if(!r) return;
        r.likedByMe = !r.likedByMe;
        r.likes     = Math.max(0,(r.likes||0)+(r.likedByMe?1:-1));
        _updFirebaseSave(updId); _updRenderComments(updId);
    };

    window._updDeleteReply = function(updId, cid, rid) {
        if (!window.currentUser) return;
        _pendingDelete = () => {
            const c = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c) return;
            c.replies = (c.replies||[]).filter(r=>r.id!==rid);
            _updFirebaseSave(updId); _updRenderComments(updId);
        };
        openDeleteModal();
    };

    // ── Réactions ────────────────────────────────────────────────
    const _updReactLock = new Set();
    window._updToggleReaction = function(updId, cid, em) {
        const key = updId+'|'+cid+'|'+em;
        if (_updReactLock.has(key)) return;
        _updReactLock.add(key); setTimeout(()=>_updReactLock.delete(key), 800);
        const c = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c) return;
        c.reactions   = c.reactions   || {};
        c.myReactions = c.myReactions || {};
        const had = !!c.myReactions[em];
        c.myReactions[em] = !had;
        c.reactions[em]   = Math.max(0,(c.reactions[em]||0)+(had?-1:1));
        if (c.reactions[em]===0) delete c.reactions[em];
        if (!had) {
            const els = document.querySelectorAll(`[onclick*="_updToggleReaction('${updId}','${cid}','${em}')"]`);
            els.forEach(el=>{ spawnEmojiParticles(el,em); animateLikeBtn(el); });
        }
        _updRenderComments(updId); _updFirebaseSave(updId);
    };

    window._updOpenEmoji = function(e, updId, cid) {
        e.stopPropagation();
        const existing = document.getElementById('updEmojiPicker');
        if (existing) { existing.remove(); return; }
        const btn  = e.currentTarget;
        const rect = btn.getBoundingClientRect();
        const picker = document.createElement('div');
        picker.id = 'updEmojiPicker';
        picker.className = 'emoji-picker-dropdown';
        picker.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.bottom+4}px;z-index:99999`;
        picker.innerHTML = REACTION_EMOJIS.map(em =>
            `<button class="emoji-picker-btn" onclick="event.stopPropagation();_updToggleReaction('${updId}','${cid}','${em}');document.getElementById('updEmojiPicker')?.remove()">${em}</button>`
        ).join('');
        document.body.appendChild(picker);
        setTimeout(()=>document.addEventListener('click',()=>picker.remove(),{once:true}),0);
    };

    // ── Pin/Unpin ────────────────────────────────────────────────
    window._updPinComment = function(updId, cid) {
        const c = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c) return;
        (_updCommentsDB[updId]||[]).forEach(x=>x.pinned=false);
        c.pinned = true;
        _updFirebaseSave(updId); _updRenderComments(updId);
    };
    window._updUnpinComment = function(updId, cid) {
        const c = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c) return;
        c.pinned = false;
        _updFirebaseSave(updId); _updRenderComments(updId);
    };

    // ── Sort ─────────────────────────────────────────────────────
    window._updSetSort = function(updId, mode) {
        _updSortMode[updId] = mode;
        _updRenderCommentUI(updId);
    };
    window._updShowMore = function(updId) {
        _updShown[updId] = (_updShown[updId]||UPD_CC_MAX) + UPD_CC_MAX;
        _updRenderComments(updId);
    };

    // ── Char counter ─────────────────────────────────────────────
    window._updUpdateCharCounter = function(textarea, updId) {
        const counter = document.querySelector(`[data-upd-cc-counter="${updId}"]`);
        if (!counter) return;
        const rem = 240 - (textarea.value||'').length;
        counter.textContent = Math.max(0, rem);
        counter.className = 'card-comment-char-counter' + (rem<20?' danger':rem<50?' warn':'');
    };

    // ── Firebase save ─────────────────────────────────────────────
    function _updFirebaseSave(updId) {
        const db = _updCommentsDB[updId]; if (!db) return Promise.resolve({ok:false, error:new Error('Comments unavailable')});
        if (typeof FB_DB === 'undefined' || !FB_DB) return Promise.resolve({ok:false, error:new Error('Firebase unavailable')});
        return FB_DB.ref('update_comments/' + updId)
            .set(db.map(x => { const n={...x}; delete n.likedByMe; delete n.myReactions;
                n.replies = (n.replies||[]).map(r=>{ const q={...r}; delete q.likedByMe; return q; });
                return n; }))
            .then(() => ({ok:true}))
            .catch(e => { console.error('[updates] save error:', e); return {ok:false, error:e}; });
    }

    // ── Lancer l'init quand Firebase est prêt ────────────────────
    (function _tryInitUpdates(tries=0) {
        if (typeof FB_DB !== 'undefined' && FB_DB) _initUpdates();
        else if (tries < 25) setTimeout(()=>_tryInitUpdates(tries+1), 300);
    })();
    
