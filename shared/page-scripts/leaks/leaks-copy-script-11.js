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
                ids.forEach(id => _updDeleted.add(String(id)));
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
                `<mark style="color:#${c};background:${_hexToRgba('#'+c,0.12)};padding:2px 8px;border-radius:6px;font-weight:bold">${t}</mark>`)
            .replace(/==(.+?)==/g,
                '<mark style="color:#cc0000;background:rgba(255,26,26,0.1);padding:2px 8px;border-radius:6px;font-weight:bold">$1</mark>')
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

        // Grille de vraies cards liées
        const grid = document.getElementById('updModalLinkedGrid');
        grid.innerHTML = upd.linkedCards.map(c => {
            const hasMedia = !!c.src;
            const img = c.imgSrc
                ? `<img src="${c.imgSrc}" class="update-modal__linked-img" alt="${c.label}" loading="lazy">`
                : `<div class="update-modal__linked-img--placeholder">${c.emoji}</div>`;
            const clickHandler = hasMedia
                ? `onclick="event.preventDefault();closeUpdateModal(null);setTimeout(()=>_openCardModalDirect({type:'${c.type}',src:'${c.src}',cardId:'${c.cardId||''}',badge:'${c.badge||'LEAK'}',title:'${c.label}',section:'${c.section||'Blox Leaks'}'}),300)"`
                : `onclick="event.preventDefault()"`;
            const cursor = hasMedia ? '' : 'style="cursor:default;opacity:0.6"';
            return `<div class="update-modal__linked-card" ${clickHandler} ${cursor}
                        style="--cat-hex:${c.catColor||'#ffda00'}">
                        ${img}
                        <div class="update-modal__linked-info">
                            <div class="update-modal__linked-badge">${c.category}</div>
                            <div class="update-modal__linked-title">${c.label}</div>
                            ${hasMedia ? `<div style="font-size:10px;color:#888;margin-top:2px">Cliquer pour ouvrir →</div>` : ''}
                        </div>
                    </div>`;
        }).join('');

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
                    onclick="_updSetSort('${updId}','top')">⭐ Top</button>
                <button class="card-comment-sort-btn ${(_updSortMode[updId]||'new')==='new'?'active':''}"
                    onclick="_updSetSort('${updId}','new')">🕐 Récents</button>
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
            ? `<div class="card-comments-empty">💬 Sois le premier à commenter cette update !</div>`
            : shown.map(c => _updRenderItem(c, updId)).join('');
        _imgHydrate(list);

        if (seeAll) seeAll.style.display = sorted.length > (_updShown[updId]||UPD_CC_MAX) ? 'block' : 'none';
    }

    // ── Render item — identique à _actusRenderItem ───────────────
    function _updRenderItem(c, updId) {
        const db      = _updCommentsDB[updId] || [];
        const _isMod  = window.currentUser && MODERATORS.includes(window.currentUser.username);
        const _canDel = window.currentUser && (_isMod || c.username === window.currentUser.username);
        const pfx     = 'up-' + updId + '-';
        const isPinned = !!c.pinned;
        const isFirst  = db.length === 1 && db[0].id === c.id;

        // Réponses
        const replies = (c.replies||[]).map(r => {
            const canDelR = window.currentUser && (_isMod || r.username === window.currentUser.username);
            return `<div class="comment-reply" id="${pfx}reply-${r.id}">
                ${avatarHTML(r, 30)}
                <div class="comment-reply__body">
                    <div class="comment-reply__header">
                        ${discordTag()}
                        <span class="comment-item__username">${r.username}</span>
                        <span class="comment-item__time" title="${r.time}">${relativeTime(r.time)}</span>
                    </div>
                    <div class="comment-reply__text">${r.text}</div>
                    <div class="comment-item__actions" style="margin-top:7px">
                        <button class="comment-btn ${r.likedByMe?'comment-btn--liked':''}"
                            onclick="_updLikeReply('${updId}','${c.id}','${r.id}',this)">
                            ${r.likedByMe?'❤️':'🤍'} <span class="comment-btn__like-count">${r.likes||0}</span>
                        </button>
                        ${canDelR?`<button class="comment-btn comment-btn--delete" onclick="_updDeleteReply('${updId}','${c.id}','${r.id}')">🗑 Suppr.</button>`:''}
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
            <button class="reaction-add-btn" onclick="_updOpenEmoji(event,'${updId}','${c.id}')" title="Ajouter une réaction">+</button>
        </div>`;

        return `<div class="comment-item${isPinned?' comment-item--pinned':''}" id="${pfx}comment-${c.id}">
            ${avatarHTML(c, 38)}
            <div class="comment-item__body">
                <div class="comment-item__header">
                    ${discordTag()}
                    <span class="comment-item__username">${c.username}</span>
                    ${isFirst?`<span class="comment-first-badge">Premier 🎉</span>`:''}
                    ${isPinned?`<span class="comment-pin-badge">📌 Épinglé</span>`:''}
                    <span class="comment-item__time" title="${c.time}">${relativeTime(c.time)}</span>
                </div>
                <div class="comment-item__text">${c.text}</div>
                ${_imgThumbs(c)}
                ${reactBar}
                <div class="comment-item__actions">
                    <button class="comment-btn ${c.likedByMe?'comment-btn--liked':''}"
                        onclick="_updLikeComment('${c.id}','${updId}',this)">
                        ${c.likedByMe?'❤️':'🤍'} <span class="comment-btn__like-count">${c.likes||0}</span>
                    </button>
                    ${window.currentUser?`<button class="comment-btn" onclick="_actusToggleReplyBox('${pfx}rw-${c.id}')">↩ Répondre</button>`:''}
                    ${_canDel?`<button class="comment-btn comment-btn--delete" onclick="_updDeleteComment('${c.id}','${updId}')">🗑 Suppr.</button>`:''}
                    ${_isMod&&!isPinned?`<button class="comment-btn" onclick="_updPinComment('${updId}','${c.id}')" title="Épingler">📌</button>`:''}
                    ${_isMod&&isPinned?`<button class="comment-btn is-pinned" onclick="_updUnpinComment('${updId}','${c.id}')" title="Désépingler">📌</button>`:''}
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
        const txt = (inp?.value||'').trim();
        const check = typeof _filterComment === 'function' ? _filterComment(txt) : {blocked:false};
        if (check.blocked) { _showCommentWarning?.('Contenu inapproprié.'); return; }
        const taken = _imgTake(document.getElementById('updWriteBox-' + updId));
        if (!txt && !taken.imgs.length) return;
        const c = { id: uid(), username: window.currentUser.username, avatar: window.currentUser.avatar||'',
            text: txt, time: isoNow(), likes:0, likedByMe:false, pinned:false, replies:[], reactions:{}, images: [] };
        if (taken.imgs.length) {
            try { c.images = await _imgUpload(taken.imgs); }
            catch(e) { console.error('[updates] image upload error:', e); }
        }
        (_updCommentsDB[updId] = _updCommentsDB[updId]||[]).unshift(c);
        _updFirebaseSave(updId);
        inp.value=''; inp.style.height='';
        _updUpdateCharCounter(inp, updId);
        _updRenderComments(updId);
    };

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
    window._updPostReply = function(updId, cid, rwId) {
        if (!window.currentUser) return;
        const box = document.getElementById(rwId);
        const ta  = box?.querySelector('textarea');
        const txt = (ta?.value||'').trim(); if (!txt) return;
        const c   = (_updCommentsDB[updId]||[]).find(x=>x.id===cid); if(!c) return;
        c.replies = c.replies||[];
        c.replies.push({ id:uid(), username:window.currentUser.username, avatar:window.currentUser.avatar||'',
            text:txt, time:isoNow(), likes:0, likedByMe:false });
        _updFirebaseSave(updId);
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
        const db = _updCommentsDB[updId]; if (!db) return;
        if (typeof FB_DB === 'undefined' || !FB_DB) return;
        FB_DB.ref('update_comments/' + updId)
            .set(db.map(x => { const n={...x}; delete n.likedByMe; delete n.myReactions;
                n.replies = (n.replies||[]).map(r=>{ const q={...r}; delete q.likedByMe; return q; });
                return n; }))
            .catch(e => console.error('[updates] save error:', e));
    }

    // ── Lancer l'init quand Firebase est prêt ────────────────────
    (function _tryInitUpdates(tries=0) {
        if (typeof FB_DB !== 'undefined' && FB_DB) _initUpdates();
        else if (tries < 25) setTimeout(()=>_tryInitUpdates(tries+1), 300);
    })();
    
