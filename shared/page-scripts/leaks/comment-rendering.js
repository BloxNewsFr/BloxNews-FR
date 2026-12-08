    /* ─── Helpers timestamp relatif ────────────────────────────────── */
    function relativeTime(isoOrStr) {
        if (!isoOrStr || isoOrStr === "à l'instant") return "à l'instant";
        const d = new Date(isoOrStr);
        if (isNaN(d.getTime())) return isoOrStr;
        const diff = Date.now() - d.getTime();
        const s = Math.floor(diff / 1000);
        if (s < 60)  return "à l'instant";
        const m = Math.floor(s / 60);
        if (m < 60)  return `il y a ${m}min`;
        const h = Math.floor(m / 60);
        if (h < 24)  return `il y a ${h}h`;
        const j = Math.floor(h / 24);
        if (j < 30)  return `il y a ${j}j`;
        return d.toLocaleDateString('fr-FR', { day:'numeric', month:'short' });
    }
    function isoNow() { return new Date().toISOString(); }

    /* ─── Modérateurs ─── */
    const MODERATORS = ["fn_n0klip", "neolixx", "bryanbg"];

    // Les modérateurs nommés reçoivent la permission `moderateComments` via
    // le relais. La liste historique reste acceptée en secours.
    function _isCommentModerator() {
        if (!window.currentUser) return false;
        if (MODERATORS.includes(window.currentUser.username)) return true;
        return window.BloxModerator?.canModerateComments?.() === true;
    }
    window._isCommentModerator = _isCommentModerator;

    function _profileCommentFields(user = window.currentUser) {
        if (!user) return {};
        return window.BloxProfile?.commentIdentity(user) || { userId: user.id || null, username: user.username, discordUsername: user.username, avatar: user.avatar || '' };
    }
    function _profileCommentName(item) { return window.BloxProfile?.commentName(item) || item?.username || 'Membre'; }
    function _profileEscape(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]); }
    function _profileOwns(item) {
        const user = window.currentUser;
        if (!user || !item) return false;
        const identity = _profileCommentFields(user);
        return (!!identity.userId && String(identity.userId) === String(item.userId || '')) ||
            String(identity.discordUsername || user.username || '').toLowerCase() === String(item.discordUsername || item.username || '').toLowerCase();
    }
    window.addEventListener('blox-profile-preferences-changed', event => {
        const mode = event.detail?.commentSort === 'recent' ? 'recent' : 'top';
        if (typeof sortMode !== 'undefined') { sortMode = mode === 'recent' ? 'new' : 'top'; if (typeof renderList === 'function') renderList(); }
        if (typeof _actusSortMode !== 'undefined') {
            Object.keys(_actusSortMode).forEach(cardId => { _actusSortMode[cardId] = mode === 'recent' ? 'new' : 'top'; _actusRenderComments(cardId); });
        }
    });

    /* ─── Firebase INIT ─── */
    firebase.initializeApp({
        apiKey: "AIzaSyBkJsHWyoiEeqmEktUlgcED-8mBPnar_0w",
        authDomain: "blox-bulletin-comments.firebaseapp.com",
        databaseURL: "https://blox-bulletin-comments-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "blox-bulletin-comments",
        storageBucket: "blox-bulletin-comments.firebasestorage.app",
        messagingSenderId: "774633429491",
        appId: "1:774633429491:web:d1f534a0df346fbea79a86",
        measurementId: "G-DKKQK7N4DQ"
    });
    var FB_DB  = firebase.database();
    const FB_REF = FB_DB.ref('comments');

    /* ─── Persistance ─── */
    function loadLocal() { try { return JSON.parse(localStorage.getItem("bloxleaks_comments")) || []; } catch { return []; } }
    function saveLocal() { try { localStorage.setItem("bloxleaks_comments", JSON.stringify(COMMENTS_DB)); } catch {} }
    function toArray(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.values(v); return []; }
    function saveDB() {
    saveLocal();
    const clean = COMMENTS_DB.map(c => {
        const newC = {
            ...c,
            likedByMe: false,
            reactions: c.reactions || {}
        };
        delete newC.myReactions;

        newC.replies = toArray(c.replies).map(r => {
            const newR = { ...r, likedByMe: false, reactions: r.reactions || {} };
            delete newR.myReactions;
            return newR;
        });

        return newC;
    });

    FB_REF.set(clean).catch(e => console.error("Firebase Error: ", e));
}

    /* ─── Base de données & état ─── */
    const COMMENTS_DB = [];
    const MAX_SHOWN   = 4;
    window.currentUser = null;
    let   sortMode    = window.BloxProfile?.preferences().commentSort === 'recent' ? 'new' : 'top'; // 'top' | 'new'
    document.getElementById('sortTop')?.classList.toggle('active', sortMode === 'top');
    document.getElementById('sortNew')?.classList.toggle('active', sortMode === 'new');

    /* ─── Sort ─── */
    function setSort(mode) {
        sortMode = mode;
        window.BloxProfile?.saveCommentSort(mode === 'new' ? 'recent' : 'top');
        document.getElementById('sortTop')?.classList.toggle('active', mode === 'top');
        document.getElementById('sortNew')?.classList.toggle('active', mode === 'new');
        renderList();
    }

    /* ─── Écoute Firebase ─── */
    FB_REF.on('value', snap => {
        let val = snap.val();
        if (!val) { COMMENTS_DB.length = 0; saveLocal(); renderList(); return; }
        if (!Array.isArray(val)) val = Object.keys(val).sort((a,b)=>Number(a)-Number(b)).map(k=>val[k]);
        if (val.length === 0) { COMMENTS_DB.length = 0; saveLocal(); renderList(); return; }
        const likes = {}, myReacts = {};
        COMMENTS_DB.forEach(c => {
            likes[c.id] = c.likedByMe;
            myReacts[c.id] = c.myReactions || {};
            toArray(c.replies).forEach(r => { likes[`${c.id}_r${r.id}`] = r.likedByMe; });
        });
        COMMENTS_DB.length = 0;
        val.forEach(c => {
            c.replies     = toArray(c.replies);
            c.likedByMe   = !!likes[c.id];
            c.myReactions = myReacts[c.id] || {};
            c.reactions   = c.reactions || {};
            c.replies.forEach(r => { r.likedByMe = !!likes[`${c.id}_r${r.id}`]; });
            COMMENTS_DB.push(c);
        });
        saveLocal();
        if (document.getElementById("commentBody")?.classList.contains("is-open")) renderList();
        if (document.getElementById("commentsModal")?.classList.contains("is-active")) renderModal();
    }, err => {
        console.error('[commentaires] Firebase inaccessible en lecture :', err);
    });

    (function initLocal() {
        const legacy = loadLocal();
        if (legacy.length > 0) {
            legacy.forEach(c => { c.reactions = c.reactions || {}; c.myReactions = c.myReactions || {}; });
            COMMENTS_DB.push(...legacy);
        }
    })();

    /* ════════════════════════════════════════════════════════════════
       COMMENTAIRES PAR CARD (lightbox)
    ═══════════════════════════════════════════════════════════════ */
    const CARD_COMMENTS_MAX = 5;
    let _ccCardId     = null;
    let _ccRef        = null;
    let _ccListener   = null;
    let _ccDB         = [];
    let _ccShown      = CARD_COMMENTS_MAX;

    function _cardCommentsOpen(cardId) {
        // Détacher l'ancien listener
        if (_ccRef && _ccListener) { _ccRef.off('value', _ccListener); }
        _ccCardId = cardId;
        _ccDB = [];
        _ccShown = CARD_COMMENTS_MAX;
        _ccRef = FB_DB.ref('card_comments/' + cardId);

        // Reset UI
        const body = document.getElementById('cardCommentsBody');
        const tog  = document.getElementById('cardCommentsToggle');
        if (body) { body.classList.remove('is-open'); }
        if (tog)  { tog.classList.remove('is-open'); }
        document.getElementById('cardCommentCountBadge').textContent = '0';
        document.getElementById('cardCommentList').innerHTML = '';
        document.getElementById('cardCommentMoreBtn').style.display = 'none';

        // Login state
        _ccUpdateLoginState();

        // Firebase listener
        _ccListener = _ccRef.on('value', snap => {
            let val = snap.val();
            if (!val) { _ccDB = []; } else {
                if (!Array.isArray(val)) val = Object.keys(val).sort((a,b)=>Number(a)-Number(b)).map(k=>val[k]);
                const likes = {};
                const myReacts = {};
                _ccDB.forEach(c => {
                    likes[c.id] = c.likedByMe;
                    myReacts[c.id] = c.myReactions;
                });
                _ccDB = val.map(c => ({ ...c, likedByMe: !!likes[c.id], myReactions: myReacts[c.id] || {} }));
            }
            _ccRender();
        }, err => { console.warn('[card-comments] Firebase error:', err); });
    }

    function _cardCommentsClose() {
        if (_ccRef && _ccListener) { _ccRef.off('value', _ccListener); _ccListener = null; }
        _ccCardId = null; _ccDB = [];
    }

    // Le client n'a pas de jeton Firebase : toutes les écritures passent par
    // le relais sécurisé, qui vérifie l'identité Discord et les droits.
    window._persistCardComments = async function(cardId, comments) {
        if (!cardId) throw new Error('Card introuvable.');
        if (typeof callUpdateRelay !== 'function') throw new Error('Le relais de commentaires n’est pas disponible.');
        const clean = (Array.isArray(comments) ? comments : []).map(comment => {
            const copy = { ...comment };
            delete copy.likedByMe;
            delete copy.myReactions;
            copy.replies = (copy.replies || []).map(reply => {
                const replyCopy = { ...reply };
                delete replyCopy.likedByMe;
                delete replyCopy.myReactions;
                return replyCopy;
            });
            return copy;
        });
        const result = await callUpdateRelay('setCardComments', { cardId, comments: clean });
        return result;
    };

    function _ccPersist() {
        return window._persistCardComments(_ccCardId, _ccDB)
            .catch(error => console.error('[card-comments] write error:', error));
    }

    function _ccUpdateLoginState() {
        if (!window.currentUser && typeof _getDiscordUser === 'function') {
            const cached = _getDiscordUser();
            if (cached) window.currentUser = typeof _commentUserFromDiscord === 'function'
                ? _commentUserFromDiscord(cached)
                : { id: cached.id, username: cached.username, avatar: _discordAvatarUrl(cached) };
        }
        const banner = document.getElementById('cardCommentLoginBanner');
        const box    = document.getElementById('cardCommentWriteBox');
        const wrap   = document.getElementById('cardCommentAvatarWrap');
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

    function toggleCardComments() {
        const body = document.getElementById('cardCommentsBody');
        const tog  = document.getElementById('cardCommentsToggle');
        if (!body) return;
        const open = body.classList.toggle('is-open');
        tog?.classList.toggle('is-open', open);
        if (open) { _ccUpdateLoginState(); _ccRender(); }
    }

    function _ccRender() {
        const list = document.getElementById('cardCommentList');
        const more = document.getElementById('cardCommentMoreBtn');
        const badge= document.getElementById('cardCommentCountBadge');
        if (!list) return;
        const sorted = [..._ccDB].sort((a,b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return new Date(b.time) - new Date(a.time);
        });
        badge.textContent = sorted.length;
        const shown = sorted.slice(0, _ccShown);
        if (shown.length === 0) {
            list.innerHTML = `<div class="card-comments-empty">${commentIcon('chat')} Sois le premier à commenter ce leak !</div>`;
        } else {
            list.innerHTML = shown.map(c => _ccRenderItem(c)).join('');
            _imgHydrate(list);
        }
        if (more) more.style.display = sorted.length > _ccShown ? 'block' : 'none';
    }

    function _ccRenderItem(c) {
        const _isMod  = _isCommentModerator();
        const _canDel = window.currentUser && (_isMod || _profileOwns(c));
        const isPinned = !!c.pinned;
        const isFirst  = _ccDB.length > 0 && _ccDB.reduce((oldest, x) =>
            x.time < oldest.time ? x : oldest, _ccDB[0]).id === c.id;
        const pfx      = 'cc-';
        // Replies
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
                            onclick="_ccLikeReply('${c.id}','${r.id}',this)">
                            ${commentIcon('heart',r.likedByMe)} <span class="comment-btn__like-count">${r.likes||0}</span>
                        </button>
                        ${canDelR?`<button class="comment-btn comment-btn--delete" onclick="_ccDeleteReply('${c.id}','${r.id}')">${commentIcon('trash')} Supprimer</button>`:''}
                    </div>
                </div>
            </div>`;
        }).join('');
        // Reactions
        const reacts   = c.reactions  || {};
        const myReacts = c.myReactions || {};
        const pills    = REACTION_EMOJIS
            .filter(em => reacts[em] > 0)
                .map(em => `<button class="reaction-btn${myReacts[em]?' reacted':''}"
                onclick="_ccToggleReaction('${c.id}','${em}')" title="${em}">
                ${em} <span class="reaction-btn__count">${reacts[em]||0}</span></button>`).join('');
        const reactBar = `<div class="comment-reactions" id="${pfx}reacts-${c.id}">
            ${pills}
            <button class="reaction-add-btn" onclick="_ccOpenEmoji(event,'${c.id}')" title="Ajouter une réaction">${commentIcon('plus')}</button>
        </div>`;
        return `<div class="comment-item${isPinned?' comment-item--pinned':''}" id="cc-${c.id}">
            ${avatarHTML(c, 28)}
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
                        onclick="_ccLikeComment('${c.id}',this)">
                        ${commentIcon('heart',c.likedByMe)} <span class="comment-btn__like-count">${c.likes||0}</span>
                    </button>
                    ${window.currentUser?`<button class="comment-btn" onclick="_ccToggleReplyBox('${pfx}rw-${c.id}')">${commentIcon('reply')} Répondre</button>`:''}
                    ${_canDel?`<button class="comment-btn comment-btn--delete" onclick="_ccDelete('${c.id}')">${commentIcon('trash')} Supprimer</button>`:''}
                    ${_isMod&&!isPinned?`<button class="comment-btn comment-btn--pin" onclick="_ccPinComment('${c.id}')" title="Épingler">${commentIcon('pin')}</button>`:''}
                    ${_isMod&&isPinned?`<button class="comment-btn comment-btn--pin is-pinned" onclick="_ccUnpinComment('${c.id}')" title="Désépingler">${commentIcon('pin')}</button>`:''}
                </div>
                ${replies?`<div class="comment-replies">${replies}</div>`:''}
                <div class="comment-reply-write" id="${pfx}rw-${c.id}">
                    ${avatarHTML(window.currentUser,30)}
                    <textarea class="comment-reply-input" placeholder="Ta réponse..." rows="1" oninput="autoResize(this)"></textarea>
                    <button class="comment-reply-submit" onclick="_ccPostReply('${c.id}','${pfx}rw-${c.id}')">Poster</button>
                </div>
            </div>
        </div>`;
    }

    async function postCardComment() {
        if (!window.currentUser || !_ccCardId) return;
        const inp = document.getElementById('cardCommentInput');
        const txt = (inp?.value||'').trim();
        const check = _filterComment(txt);
        if (check.blocked) { _showCommentWarning('Contenu inapproprié.'); return; }
        const taken = _imgTake(document.getElementById('cardCommentWriteBox'));
        if (!txt && !taken.imgs.length) return;
        const c = { id: uid(), ..._profileCommentFields(),
            text: txt, time: isoNow(), likes: 0, likedByMe: false,
            replies: [], reactions: {}, myReactions: {}, pinned: false, images: [] };
        if (taken.imgs.length) {
            try { c.images = await _imgUpload(taken.imgs); }
            catch(e) { console.error('[card-comments] image upload error:', e); }
        }
        _ccDB.unshift(c);
        _ccRender();
        inp.value = ''; inp.style.height = '';
        _ccPersist()
            .catch(e => {
                // On retire immédiatement le commentaire optimiste : sans cela
                // il disparaît au rechargement et l'utilisateur croit l'avoir publié.
                _ccDB = _ccDB.filter(x => x.id !== c.id);
                _ccRender();
                console.error('[card-comments] write error:', e);
                _showCommentWarning(e?.message || 'Impossible d’enregistrer le commentaire.');
            });
    }

    function _ccLikeComment(cid, btn) {
        const c = _ccDB.find(x => x.id === cid); if (!c) return;
        c.likedByMe = !c.likedByMe;
        c.likes = Math.max(0, (c.likes||0) + (c.likedByMe ? 1 : -1));
        btn.className = 'comment-btn' + (c.likedByMe?' comment-btn--liked':'');
        btn.innerHTML = commentIcon('heart',c.likedByMe) + ' <span class="comment-btn__like-count">' + c.likes + '</span>';
        _ccPersist()
            .catch(e => console.error('[card-comments] like error:', e));
    }

    function _ccDelete(cid) {
        const c = _ccDB.find(x => x.id === cid);
        _pendingDelete = () => {
            _imgDelete(c?.images);
            _ccDB = _ccDB.filter(x => x.id !== cid);
            _ccPersist()
                .catch(e => console.error('[card-comments] delete error:', e));
            _ccRender();
        };
        openDeleteModal();
    }

    function _ccToggleReplyBox(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.style.display = el.style.display === 'flex' ? 'none' : 'flex';
        if (el.style.display === 'flex') {
            const ta = el.querySelector('textarea');
            if (ta) { ta.focus(); }
        }
    }

    function _ccPostReply(cid, wrapId) {
        if (!window.currentUser) return;
        const wrap = document.getElementById(wrapId);
        if (!wrap) return;
        const ta = wrap.querySelector('textarea');
        const txt = (ta?.value||'').trim(); if (!txt) return;
        const check = _filterComment(txt);
        if (check.blocked) { _showCommentWarning('Contenu inapproprié.'); return; }
        const c = _ccDB.find(x => x.id === cid); if (!c) return;
        if (!c.replies) c.replies = [];
        const r = { id: uid(), ..._profileCommentFields(),
            text: txt, time: isoNow(), likes: 0, likedByMe: false };
        c.replies.push(r);
        ta.value = ''; ta.style.height = '';
        wrap.style.display = 'none';
        _ccPersist()
            .catch(e => console.error('[card-comments] reply error:', e));
        _ccRender();
    }

    function _ccLikeReply(cid, rid, btn) {
        const c = _ccDB.find(x => x.id === cid); if (!c) return;
        const r = (c.replies||[]).find(x => x.id === rid); if (!r) return;
        r.likedByMe = !r.likedByMe;
        r.likes = Math.max(0, (r.likes||0) + (r.likedByMe ? 1 : -1));
        btn.className = 'comment-btn' + (r.likedByMe?' comment-btn--liked':'');
        btn.innerHTML = commentIcon('heart',r.likedByMe) + ' <span class="comment-btn__like-count">' + r.likes + '</span>';
        _ccPersist()
            .catch(e => console.error('[card-comments] reply-like error:', e));
    }

    function _ccDeleteReply(cid, rid) {
        _pendingDelete = () => {
            const c = _ccDB.find(x => x.id === cid); if (!c) return;
            c.replies = (c.replies||[]).filter(r => r.id !== rid);
            _ccPersist()
                .catch(e => console.error('[card-comments] reply-delete error:', e));
            _ccRender();
        };
        openDeleteModal();
    }

    function _ccToggleReaction(cid, em) {
        const c = _ccDB.find(x => x.id === cid); if (!c) return;
        c.reactions   = c.reactions   || {};
        c.myReactions = c.myReactions || {};
        if (c.myReactions[em]) {
            c.reactions[em] = Math.max(0, (c.reactions[em]||0) - 1);
            delete c.myReactions[em];
            if (c.reactions[em] <= 0) delete c.reactions[em];
        } else {
            c.reactions[em] = (c.reactions[em]||0) + 1;
            c.myReactions[em] = true;
        }
        _ccPersist()
            .catch(e => console.error('[card-comments] reaction error:', e));
        _ccRender();
    }

    function _ccOpenEmoji(e, cid) {
        const existing = document.getElementById('cc-emoji-picker');
        if (existing) { existing.remove(); return; }
        const picker = document.createElement('div');
        picker.id = 'cc-emoji-picker';
        picker.style.cssText = 'position:absolute;z-index:999;display:flex;gap:4px;padding:6px 8px;background:rgba(255,255,255,0.96);border:1px solid rgba(0,0,0,0.1);border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,0.18);';
        REACTION_EMOJIS.forEach(em => {
            const b = document.createElement('button');
            b.textContent = em;
            b.style.cssText = 'border:none;background:transparent;font-size:18px;cursor:pointer;padding:2px 4px;border-radius:6px;transition:background 0.12s;';
            b.onmouseenter = () => b.style.background = 'rgba(0,0,0,0.06)';
            b.onmouseleave = () => b.style.background = 'transparent';
            b.onclick = (ev) => { ev.stopPropagation(); _ccToggleReaction(cid, em); picker.remove(); };
            picker.appendChild(b);
        });
        const rect = e.target.getBoundingClientRect();
        picker.style.left = Math.min(rect.left, window.innerWidth - 320) + 'px';
        picker.style.top = (rect.bottom + 4) + 'px';
        document.body.appendChild(picker);
        setTimeout(() => { const cl = () => { picker.remove(); document.removeEventListener('click', cl); }; document.addEventListener('click', cl); }, 10);
    }

    function _ccPinComment(cid) {
        const c = _ccDB.find(x => x.id === cid); if (!c) return;
        c.pinned = true;
        _ccPersist()
            .catch(e => console.error('[card-comments] pin error:', e));
        _ccRender();
    }

    function _ccUnpinComment(cid) {
        const c = _ccDB.find(x => x.id === cid); if (!c) return;
        c.pinned = false;
        _ccPersist()
            .catch(e => console.error('[card-comments] unpin error:', e));
        _ccRender();
    }

    function loadMoreCardComments() {
        _ccShown += CARD_COMMENTS_MAX;
        _ccRender();
    }

    /* ════════════════════════════════════════════════════════════════
       COMMENTAIRES ACTUS — unifiés, avec sort, pin, voir tous
    ═══════════════════════════════════════════════════════════════ */
    const _actusCommentsDB = {};
    const _actusShown = {};
    const _actusSortMode = {};
    const _actusCommentSubmitLocks = new Set();
    const ACTUS_CC_MAX = 5;

    function _initActusComments(cardId) {
        _actusCommentsDB[cardId] = [];
        _actusShown[cardId] = ACTUS_CC_MAX;
        _actusSortMode[cardId] = window.BloxProfile?.preferences().commentSort === 'recent' ? 'new' : 'top';
        const sortBar = document.querySelector(`[data-actus-sort-bar="${cardId}"]`);
        if (sortBar) sortBar.querySelectorAll('.card-comment-sort-btn').forEach(button => {
            button.classList.toggle('active', button.getAttribute('data-actus-sort') === `${_actusSortMode[cardId]}-${cardId}`);
        });
        _actusUpdateLogin(cardId);
        _imgBindWriteBox(document.querySelector(`.actus-cc-write[data-actus-id="${cardId}"]`));
        const ref = FB_DB.ref('card_comments/' + cardId);
        ref.on('value', snap => {
            let val = snap.val();
            if (!val) { _actusCommentsDB[cardId] = []; }
            else {
                if (!Array.isArray(val)) val = Object.keys(val).sort((a,b)=>Number(a)-Number(b)).map(k=>val[k]);
                // Préserver likedByMe ET myReactions locaux
                const likes    = {};
                const myReacts = {};
                (_actusCommentsDB[cardId] || []).forEach(c => {
                    likes[c.id]    = c.likedByMe;
                    myReacts[c.id] = c.myReactions || {};
                });
                _actusCommentsDB[cardId] = val.map(c => ({
                    ...c,
                    likedByMe:   !!likes[c.id],
                    myReactions: myReacts[c.id] || {}
                }));
            }
            _actusRenderComments(cardId);
        }, err => console.warn('[actus-comments] Firebase error for', cardId, err));
    }

    function _actusUpdateLogin(cardId) {
        if (!window.currentUser && typeof _getDiscordUser === 'function') {
            const cached = _getDiscordUser();
            if (cached) window.currentUser = typeof _commentUserFromDiscord === 'function'
                ? _commentUserFromDiscord(cached)
                : { id: cached.id, username: cached.username, avatar: _discordAvatarUrl(cached) };
        }
        const banner = document.querySelector(`.actus-cc-login[data-actus-id="${cardId}"]`);
        const box    = document.querySelector(`.actus-cc-write[data-actus-id="${cardId}"]`);
        const wrap   = box?.querySelector('.card-comment-avatar-wrap');
        if (!banner || !box) return;
        if (window.currentUser) {
            banner.style.display = 'none';
            box.classList.remove('is-hidden');
            if (wrap) wrap.innerHTML = avatarHTML(window.currentUser, 28);
        } else {
            banner.style.display = 'flex';
            box.classList.add('is-hidden');
        }
    }

    window._actusUpdateCharCounter = function(textarea, cardId) {
        const counter = document.querySelector(`[data-actus-cc-counter="${cardId}"]`);
        if (!counter) return;
        const rem = 240 - (textarea.value || '').length;
        counter.textContent = Math.max(0, rem);
        counter.className = 'card-comment-char-counter' + (rem < 20 ? ' danger' : rem < 50 ? ' warn' : '');
    };

    function _actusGetSorted(cardId) {
        const db = _actusCommentsDB[cardId] || [];
        const sort = _actusSortMode[cardId] || (window.BloxProfile?.preferences().commentSort === 'recent' ? 'new' : 'top');
        const pinned = db.filter(c => c.pinned);
        const rest = db.filter(c => !c.pinned);
        if (sort === 'top') rest.sort((a,b) => (b.likes||0) - (a.likes||0));
        else rest.sort((a,b) => new Date(b.time) - new Date(a.time));
        return [...pinned, ...rest];
    }

    function _actusRenderComments(cardId) {
        const list   = document.querySelector(`.actus-cc-list[data-actus-id="${cardId}"]`);
        const seeAll = document.querySelector(`.actus-cc-seeall[data-actus-id="${cardId}"]`);
        const badge  = document.querySelector(`.actus-cc-count[data-actus-id="${cardId}"]`);
        if (!list) return;
        const sorted = _actusGetSorted(cardId);
        if (badge) badge.textContent = sorted.length;
        const shown = sorted.slice(0, _actusShown[cardId] || ACTUS_CC_MAX);
        if (shown.length === 0) {
            list.innerHTML = `<div class="card-comments-empty">${commentIcon('chat')} Sois le premier à commenter ce dossier !</div>`;
        } else {
            list.innerHTML = shown.map(c => _actusRenderItem(c, cardId)).join('');
            _imgHydrate(list);
        }
        if (seeAll) seeAll.style.display = sorted.length > (_actusShown[cardId] || ACTUS_CC_MAX) ? 'block' : 'none';
    }

    function _actusRenderItem(c, cardId) {
        const db       = _actusCommentsDB[cardId] || [];
        const _isMod   = _isCommentModerator();
        const _canDel  = window.currentUser && (_isMod || _profileOwns(c));
        const pfx      = 'ac-' + (cardId || 'x') + '-';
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
                            onclick="_actusLikeReply('${cardId}','${c.id}','${r.id}',this)">
                            ${commentIcon('heart',r.likedByMe)} <span class="comment-btn__like-count">${r.likes||0}</span>
                        </button>
                        ${canDelR?`<button class="comment-btn comment-btn--delete" onclick="_actusDeleteReply('${cardId}','${c.id}','${r.id}')">${commentIcon('trash')} Supprimer</button>`:''}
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
                onclick="_actusToggleReaction('${cardId}','${c.id}','${em}')" title="${em}">
                ${em} <span class="reaction-btn__count">${reacts[em]||0}</span></button>`).join('');
        const reactBar = `<div class="comment-reactions" id="${pfx}reacts-${c.id}">
            ${pills}
            <button class="reaction-add-btn" onclick="_actusOpenEmoji(event,'${cardId}','${c.id}')" title="Ajouter une réaction">${commentIcon('plus')}</button>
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
                        onclick="_actusLikeComment('${c.id}',this)">
                        ${commentIcon('heart',c.likedByMe)} <span class="comment-btn__like-count">${c.likes||0}</span>
                    </button>
                    ${window.currentUser?`<button class="comment-btn" onclick="_actusToggleReplyBox('${pfx}rw-${c.id}')">${commentIcon('reply')} Répondre</button>`:''}
                    ${_canDel?`<button class="comment-btn comment-btn--delete" onclick="_actusDeleteComment('${c.id}')">${commentIcon('trash')} Supprimer</button>`:''}
                    ${_isMod&&!isPinned?`<button class="comment-btn" onclick="_actusPinComment('${cardId}','${c.id}')" title="Épingler">${commentIcon('pin')}</button>`:''}
                    ${_isMod&&isPinned?`<button class="comment-btn comment-btn is-pinned" onclick="_actusUnpinComment('${cardId}','${c.id}')" title="Désépingler">${commentIcon('pin')}</button>`:''}
                </div>
                ${replies?`<div class="comment-replies">${replies}</div>`:''}
                <div class="comment-reply-write" id="${pfx}rw-${c.id}">
                    ${avatarHTML(window.currentUser,30)}
                    <textarea class="comment-reply-input" placeholder="Ta réponse…" rows="1" oninput="autoResize(this)"></textarea>
                    <button class="comment-reply-submit" onclick="_actusPostReply('${cardId}','${c.id}','${pfx}rw-${c.id}')">Poster</button>
                </div>
            </div>
        </div>`;
    }

    // Couleurs par emoji pour les particules
    const EMOJI_COLORS = {
        '❤️': ['#ff1a1a','#ff6060','#ffaaaa','#ff3366'],
        '😂': ['#ffd700','#ffec6e','#fff176','#ffc107'],
        '😮': ['#00bcd4','#80deea','#4dd0e1','#00acc1'],
        '🔥': ['#ff6600','#ff9800','#ffcc02','#ff3300'],
        '👍': ['#4caf50','#81c784','#a5d6a7','#388e3c'],
        '💀': ['#9e9e9e','#bdbdbd','#eeeeee','#757575'],
    };
    function spawnEmojiParticles(btn, em) {
        const colors = EMOJI_COLORS[em] || EMOJI_COLORS['❤️'];
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width/2, cy = rect.top + rect.height/2;
        const container = document.createElement('div');
        container.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:0;height:0;pointer-events:none;z-index:99999;overflow:visible;`;
        document.body.appendChild(container);
        // Ripple coloré
        const ripple = document.createElement('div');
        ripple.className = 'like-ripple';
        ripple.style.borderColor = colors[0] + '88';
        container.appendChild(ripple);
        // Mini emojis qui s'envolent
        for (let i = 0; i < 6; i++) {
            const p = document.createElement('div');
            p.style.cssText = `position:absolute;font-size:${10+Math.random()*6}px;pointer-events:none;left:-4px;top:-4px;`;
            p.textContent = em;
            const angle = (i/6)*Math.PI*2 - Math.PI/2 + (Math.random()-0.5)*0.8;
            const dist  = 20 + Math.random()*18;
            p.style.setProperty('--px', Math.cos(angle)*dist+'px');
            p.style.setProperty('--py', Math.sin(angle)*dist+'px');
            p.style.animation = `likeParticle 0.6s ease-out ${i*.04}s both`;
            container.appendChild(p);
        }
        setTimeout(() => container.remove(), 800);
    }

    // ── Helpers réactions actus ──
    const _actusReactLock = new Set();
    window._actusToggleReaction = function(cardId, cid, em) {
        const lockKey = cardId + '|' + cid + '|' + em;
        if (_actusReactLock.has(lockKey)) return;
        _actusReactLock.add(lockKey);
        setTimeout(() => _actusReactLock.delete(lockKey), 800);

        const db = _actusCommentsDB[cardId]; if (!db) return;
        const c = db.find(x => x.id === cid); if (!c) return;
        c.reactions   = c.reactions   || {};
        c.myReactions = c.myReactions || {};
        const had = !!c.myReactions[em];
        c.myReactions[em] = !had;
        c.reactions[em]   = Math.max(0, (c.reactions[em]||0) + (had?-1:1));
        if (c.reactions[em] === 0) delete c.reactions[em];
        // Animation si on ajoute (pas si on retire)
        if (!had) {
            const lockKey2 = cardId + '|' + cid + '|' + em;
            // Trouver le bouton correspondant pour l'animer
            const reactionEls = document.querySelectorAll(`[onclick*="_actusToggleReaction('${cardId}','${cid}','${em}')"]`);
            reactionEls.forEach(el => { spawnEmojiParticles(el, em); animateLikeBtn(el); });
        }
        _actusRenderComments(cardId);
        _actusFirebaseSave(cardId);
    };
    window._actusOpenEmoji = function(e, cardId, cid) {
        e.stopPropagation();
        const picker = document.getElementById('emojiPicker');
        if (!picker) return;
        _emojiPickerTarget = { cid, pfx: null, cardId, isActus: true };
        picker.innerHTML = ['❤️','😂','😮','🔥','👍','💀'].map(em =>
            `<button onclick="pickEmoji('${em}')">${em}</button>`).join('');
        picker.style.display = 'flex';
        const r = e.currentTarget.getBoundingClientRect();
        picker.style.left = Math.min(r.left, window.innerWidth-190)+'px';
        picker.style.top  = (r.bottom+4)+'px';
        picker.style.position = 'fixed';
        setTimeout(() => document.addEventListener('click', closeEmojiPickerOutside, {once:true}), 50);
    };
    // Patch pickEmoji pour gérer le cas actus
    const _origPickEmoji = window.pickEmoji;
    window.pickEmoji = function(em) {
        if (_emojiPickerTarget?.isActus) {
            // Animer le bouton "+" qui a déclenché le picker
            const pickerBtn = document.activeElement;
            _actusToggleReaction(_emojiPickerTarget.cardId, _emojiPickerTarget.cid, em);
            closeEmojiPickerOutside(); return;
        }
        if (typeof _origPickEmoji === 'function') _origPickEmoji(em);
    };
    window._actusToggleReplyBox = function(id) {
        const el = document.getElementById(id); if (!el) return;
        el.classList.toggle('is-open');
        const ta = el.querySelector('textarea');
        if (ta && el.classList.contains('is-open')) ta.focus();
    };
    window._actusPostReply = function(cardId, cid, rwId) {
        if (!window.currentUser) return;
        const box = document.getElementById(rwId); if (!box) return;
        const ta = box.querySelector('textarea'); if (!ta) return;
        const txt = ta.value.trim(); if (!txt) return;
        const db = _actusCommentsDB[cardId]; if (!db) return;
        const c = db.find(x => x.id === cid); if (!c) return;
        c.replies = c.replies || [];
        c.replies.push({ id: uid(), ..._profileCommentFields(), text: txt, time: isoNow(), likes: 0, likedByMe: false });
        ta.value = ''; box.classList.remove('is-open');
        _actusRenderComments(cardId);
        _actusFirebaseSave(cardId);
    };
    window._actusLikeReply = function(cardId, cid, rid, btn) {
        const db = _actusCommentsDB[cardId]; if (!db) return;
        const c = db.find(x => x.id === cid); if (!c) return;
        const r = (c.replies||[]).find(x => x.id === rid); if (!r) return;
        r.likedByMe = !r.likedByMe;
        r.likes = Math.max(0, (r.likes||0) + (r.likedByMe?1:-1));
        if (r.likedByMe && btn) { spawnLikeParticles(btn); animateLikeBtn(btn); }
        if (btn) { btn.className = 'comment-btn'+(r.likedByMe?' comment-btn--liked':'');
            btn.innerHTML = `${commentIcon('heart',r.likedByMe)} <span class="comment-btn__like-count">${r.likes}</span>`; }
        _actusFirebaseSave(cardId);
    };
    window._actusDeleteReply = function(cardId, cid, rid) {
        _pendingDelete = () => {
            const db = _actusCommentsDB[cardId]; if (!db) return;
            const c = db.find(x => x.id === cid); if (!c) return;
            c.replies = (c.replies||[]).filter(x => x.id !== rid);
            _actusRenderComments(cardId);
            _actusFirebaseSave(cardId);
        };
        openDeleteModal();
    };
    // Helper save Firebase
    function _actusFirebaseSave(cardId) {
        const db = _actusCommentsDB[cardId]; if (!db) return Promise.resolve(false);
        return window._persistCardComments(cardId, db)
            .then(() => true)
            .catch(e => { console.error('[actus] save error:', e); return false; });
    }

    window._actusPostComment = async function(cardId) {
        if (!window.currentUser) return;
        const inp = document.querySelector(`.actus-cc-input[data-actus-id="${cardId}"]`);
        const status = document.querySelector(`[data-actus-status="${cardId}"]`);
        const submit = document.querySelector(`.actus-cc-write[data-actus-id="${cardId}"] .card-comment-submit`);
        const setStatus = (message, isError = false) => {
            if (!status) return;
            status.textContent = message;
            status.classList.toggle('is-error', isError);
        };
        if (_actusCommentSubmitLocks.has(cardId)) return;
        const txt = (inp?.value||'').trim();
        const check = _filterComment(txt);
        if (check.blocked) { setStatus('Ce commentaire ne peut pas être publié.', true); _showCommentWarning('Contenu inapproprié.'); return; }
        const taken = _imgTake(document.querySelector(`.actus-cc-write[data-actus-id="${cardId}"]`));
        if (!txt && !taken.imgs.length) { setStatus('Écris un commentaire ou ajoute une image avant de poster.'); inp?.focus(); return; }
        const c = { id: uid(), ..._profileCommentFields(),
            text: txt, time: isoNow(), likes: 0, likedByMe: false, pinned: false, images: [] };
        _actusCommentSubmitLocks.add(cardId);
        if (submit) { submit.disabled = true; submit.textContent = 'Envoi…'; }
        setStatus('Envoi du commentaire…');
        try {
            const result = await callUpdateRelay('createActusComment', {
                cardId, commentId: c.id, text: txt, images: taken.imgs,
            });
            Object.assign(c, result.comment || {});
            const db = _actusCommentsDB[cardId] || [];
            if (!db.some(item => item.id === c.id)) db.unshift(c);
            _actusCommentsDB[cardId] = db;
            inp.value = ''; inp.style.height = '';
            window._actusUpdateCharCounter(inp, cardId);
            _actusRenderComments(cardId);
            setStatus('Commentaire publié.');
        } catch (error) {
            console.error('[actus] comment relay failed:', error);
            setStatus(error?.message || 'Impossible d’enregistrer le commentaire. Réessaie dans un instant.', true);
        } finally {
            _actusCommentSubmitLocks.delete(cardId);
            if (submit) { submit.disabled = false; submit.textContent = 'Poster'; }
        }
    };

    window._actusSetSort = function(cardId, mode) {
        _actusSortMode[cardId] = mode;
        window.BloxProfile?.saveCommentSort(mode === 'new' ? 'recent' : 'top');
        const bar = document.querySelector(`[data-actus-sort-bar="${cardId}"]`);
        if (bar) {
            bar.querySelectorAll('.card-comment-sort-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-actus-sort') === mode + '-' + cardId));
        }
        _actusRenderComments(cardId);
    };

    const _actusLikeLock = new Set();
    function _actusLikeComment(cid, btn) {
        if (_actusLikeLock.has(cid)) return;
        _actusLikeLock.add(cid);
        setTimeout(() => _actusLikeLock.delete(cid), 800);

        let found = null; let cardId = '';
        Object.keys(_actusCommentsDB).forEach(k => {
            const c = _actusCommentsDB[k].find(x => x.id === cid);
            if (c) { found = c; cardId = k; }
        });
        if (!found) return;
        found.likedByMe = !found.likedByMe;
        found.likes = Math.max(0, (found.likes||0) + (found.likedByMe ? 1 : -1));
        if (found.likedByMe) { spawnLikeParticles(btn); animateLikeBtn(btn); }
        btn.className = 'comment-btn' + (found.likedByMe?' comment-btn--liked':'');
        btn.innerHTML = `${commentIcon('heart',found.likedByMe)} <span class="comment-btn__like-count">${found.likes}</span>`;
        _actusFirebaseSave(cardId);
    }

    function _actusDeleteComment(cid) {
        _pendingDelete = () => {
            let cardId = '';
            Object.keys(_actusCommentsDB).forEach(k => {
                const idx = _actusCommentsDB[k].findIndex(x => x.id === cid);
                if (idx !== -1) { _imgDelete(_actusCommentsDB[k][idx]?.images); _actusCommentsDB[k].splice(idx, 1); cardId = k; }
            });
            if (!cardId) return;
            _actusRenderComments(cardId);
            _actusFirebaseSave(cardId);
        };
        openDeleteModal();
    }

    function _actusPinComment(cardId, cid) {
        const db = _actusCommentsDB[cardId] || [];
        const c = db.find(x => x.id === cid); if (!c) return;
        c.pinned = true;
        _actusFirebaseSave(cardId);
        _actusRenderComments(cardId);
    }

    function _actusUnpinComment(cardId, cid) {
        const db = _actusCommentsDB[cardId] || [];
        const c = db.find(x => x.id === cid); if (!c) return;
        c.pinned = false;
        _actusFirebaseSave(cardId);
        _actusRenderComments(cardId);
    }

    window._actusOpenAllComments = function(cardId) {
        const modal = document.getElementById('actusAllCommentsModal');
        if (!modal) return;
        const title = modal.querySelector('.actus-comments-modal__title');
        const list  = modal.querySelector('.actus-comments-modal__body');
        if (title) title.innerHTML = `${commentIcon('chat')} Tous les commentaires <span class="card-comments-toggle__count">${(_actusCommentsDB[cardId]||[]).length}</span>`;
        if (list) {
            const sorted = _actusGetSorted(cardId);
            if (sorted.length === 0) {
                list.innerHTML = `<div style="text-align:center;padding:30px 0;color:rgba(255,255,255,0.25);font-size:14px">${commentIcon('chat')} Aucun commentaire pour ce dossier.</div>`;
            } else {
                list.innerHTML = sorted.map(c => _actusRenderItem(c, cardId)).join('');
                _imgHydrate(list);
            }
        }
        modal.setAttribute('data-actus-modal-id', cardId);
        modal.classList.add('is-active');
        document.body.style.overflow = 'hidden';
    };

    window._actusCloseAllComments = function(e) {
        if (e && e.currentTarget !== e.target) return;
        const modal = document.getElementById('actusAllCommentsModal');
        if (!modal) return;
        modal.classList.remove('is-active');
        document.body.style.overflow = '';
    };

    // Sync login state into card comments + actus comments + decrypt comments
    const _origDiscordLogin = window.discordLogin;
    window.discordLogin = function(user) {
        if (typeof _origDiscordLogin === 'function') _origDiscordLogin(user);
        _dcUpdateLogin();
        _ccUpdateLoginState();
        Object.keys(_actusCommentsDB).forEach(cardId => _actusUpdateLogin(cardId));
    };

    /* ─── Droits ─── */
    function canDelete(c)      { if (!window.currentUser) return false; return _isCommentModerator() || _profileOwns(c); }
    function canDeleteReply(r) { if (!window.currentUser) return false; return _isCommentModerator() || _profileOwns(r); }
    function isMod()           { return _isCommentModerator(); }

    /* ─── Helpers avatar / discord ─── */
    const COLORS = ["#ff1a1a","#5865F2","#00c278","#ff9500","#a200ff","#0099ff","#ff6b00"];
    function userColor(n) { return COLORS[n.charCodeAt(0) % COLORS.length]; }
    function avatarHTML(u, size=38) {
        const s = `width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px;`;
        const account = window.currentUser && (u === window.currentUser || (u?.id && u.id === window.currentUser.id)) ? window.BloxProfile?.avatarSource(u) : '';
        const source = account || u?.avatar || '';
        if (source) return `<img src="${_profileEscape(source)}" class="comment-avatar" style="${s}" alt="">`;
        const l = (u?u.username:'?')[0].toUpperCase();
        return `<div class="comment-avatar--placeholder" style="${s}background:${userColor(u?u.username:'?')}">${l}</div>`;
    }
    const DISCORD_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36" style="width:11px;height:11px;vertical-align:middle"><path fill="#5865F2" d="M107.7 8.07A105.15 105.15 0 0081.47 0a72.06 72.06 0 00-3.36 6.83 97.68 97.68 0 00-29.11 0A72.37 72.37 0 0045.64 0a105.89 105.89 0 00-26.25 8.09C2.79 32.65-1.71 56.6.54 80.21a105.73 105.73 0 0032.17 16.15 77.7 77.7 0 006.89-11.11 68.42 68.42 0 01-10.85-5.18c.91-.66 1.8-1.34 2.66-2a75.57 75.57 0 0064.32 0c.87.71 1.76 1.39 2.66 2a68.68 68.68 0 01-10.87 5.19 77 77 0 006.89 11.1 105.25 105.25 0 0032.19-16.14c2.64-27.38-4.51-51.11-18.9-72.15zM42.45 65.69C36.18 65.69 31 60 31 53s5-12.74 11.43-12.74S54 46 53.89 53s-5.1 12.69-11.44 12.69zm42.24 0C78.41 65.69 73.25 60 73.25 53s5-12.74 11.44-12.74S96.23 46 96.12 53s-5.12 12.69-11.43 12.69z"/></svg>`;
    function discordTag() { return `<span class="comment-item__discord-tag">${DISCORD_ICON} Discord</span>`; }

    // Icônes communes aux actions de commentaires, dessinées en SVG pour garder
    // le même poids visuel sur toutes les sections et sur les deux thèmes.
    function commentIcon(name, active=false) {
        const paths = {
            heart: active
                ? '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" fill="currentColor" stroke="none"/>'
                : '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
            reply: '<path d="M9 17 4 12l5-5"/><path d="M20 19v-2a5 5 0 0 0-5-5H4"/>',
            trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2m3 0-1 14H6L5 6"/><path d="M10 11v5m4-5v5"/>',
            pin: '<path d="m16 3 5 5-4 1-4 4-1 5-2-2-4 4-1-1 4-4-2-2 5-1 4-4 1-5Z"/>',
            plus: '<path d="M12 5v14M5 12h14"/>',
            clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
            trend: '<path d="m3 17 6-6 4 4 8-9"/><path d="M15 6h6v6"/>',
            gamepad: '<path d="M6 9h12a4 4 0 0 1 3.8 5.2l-1 3a2 2 0 0 1-3.3.8L14 14H10l-3.5 4a2 2 0 0 1-3.3-.8l-1-3A4 4 0 0 1 6 9Z"/><path d="M7 11v4m-2-2h4m8-1h.01M18 14h.01"/>',
            chat: '<path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3.5-.7L4 20l1.4-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z"/>'
        };
        return `<svg class="comment-icon comment-icon--${name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths[name]||paths.chat}</svg>`;
    }

    function autoResize(el) {
        el.style.height = '';
        el.style.height = Math.min(el.scrollHeight, 120) + 'px';
    }

    /* ─── Réactions emoji ─── */
    const REACTION_EMOJIS = ['❤️','😂','😮','🔥','👍','💀'];

    function renderReactions(c, pfx) {
        const reacts  = c.reactions   || {};
        const myReacts= c.myReactions || {};
        const pills   = REACTION_EMOJIS
            .filter(em => reacts[em] > 0)
            .map(em => `<button class="reaction-btn${myReacts[em]?' reacted':''}"
                onclick="toggleReaction('${c.id}','${em}','${pfx}')" title="${em}">
                ${em} <span class="reaction-btn__count">${reacts[em]||0}</span>
            </button>`).join('');
        return `<div class="comment-reactions" id="${pfx}reacts-${c.id}">
            ${pills}
            <button class="reaction-add-btn" onclick="openEmojiPicker(event,'${c.id}','${pfx}')" title="Ajouter une réaction">${commentIcon('plus')}</button>
        </div>`;
    }

    function toggleReaction(cid, em, pfx) {
        const c = COMMENTS_DB.find(x => x.id === cid); if (!c) return;
        c.reactions    = c.reactions    || {};
        c.myReactions  = c.myReactions  || {};
        const had = !!c.myReactions[em];
        c.myReactions[em] = !had;
        c.reactions[em]   = Math.max(0, (c.reactions[em] || 0) + (had ? -1 : 1));
        if (c.reactions[em] === 0) delete c.reactions[em];
        saveDB();
        // Mise à jour partielle (juste le bloc réactions)
        const wrap = document.getElementById(pfx+'reacts-'+cid);
        if (wrap) wrap.outerHTML = renderReactions(c, pfx);
    }

    let _emojiPickerTarget = null;
    function openEmojiPicker(e, cid, pfx) {
        e.stopPropagation();
        const picker = document.getElementById('emojiPicker');
        if (!picker) return;
        _emojiPickerTarget = { cid, pfx };
        picker.innerHTML = REACTION_EMOJIS.map(em =>
            `<button onclick="pickEmoji('${em}')" title="${em}">${em}</button>`
        ).join('');
        picker.style.display = 'flex';
        const btn = e.currentTarget;
        const r   = btn.getBoundingClientRect();
        picker.style.left = Math.min(r.left, window.innerWidth-190)+'px';
        picker.style.top  = (r.bottom + 4)+'px';
        picker.style.position = 'fixed';
        setTimeout(() => document.addEventListener('click', closeEmojiPickerOutside, {once:true}), 50);
    }
    function pickEmoji(em) {
        if (_emojiPickerTarget) toggleReaction(_emojiPickerTarget.cid, em, _emojiPickerTarget.pfx);
        closeEmojiPickerOutside();
    }
    function closeEmojiPickerOutside() {
        const p = document.getElementById('emojiPicker');
        if (p) p.style.display = 'none';
        _emojiPickerTarget = null;
    }

    /* ─── Rendu réponse ─── */
    function renderReply(r, cid, pfx) {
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
                    <button class="comment-btn ${r.likedByMe?"comment-btn--liked":""}" onclick="likeReply('${cid}','${r.id}',this)">
                        ${commentIcon('heart',r.likedByMe)} <span class="comment-btn__like-count">${r.likes}</span>
                    </button>
                    ${canDeleteReply(r)?`<button class="comment-btn comment-btn--delete" onclick="deleteReply('${cid}','${r.id}')">${commentIcon('trash')} Supprimer</button>`:""}
                </div>
            </div>
        </div>`;
    }

    /* ─── Rendu commentaire ─── */
    function renderComment(c, pfx="") {
        const replies     = (c.replies||[]).map(r => renderReply(r, c.id, pfx)).join("");
        const isPinned    = !!c.pinned;
        const isFirstEver = COMMENTS_DB.length === 1 && COMMENTS_DB[0].id === c.id;
        return `<div class="comment-item${isPinned?' comment-item--pinned':''}" id="${pfx}comment-${c.id}">
            
            ${avatarHTML(c)}
            <div class="comment-item__body">
                <div class="comment-item__header">
                    ${discordTag()}
                    <span class="comment-item__username">${_profileEscape(_profileCommentName(c))}</span>
                    ${isFirstEver?`<span class="comment-first-badge">Premier 🎉</span>`:""}
                    ${isPinned?`<span class="comment-pin-badge">${commentIcon('pin')} Épinglé</span>`:""}
                    <span class="comment-item__time" title="${c.time}">${relativeTime(c.time)}</span>
                </div>
                <div class="comment-item__text">${c.text}</div>
                ${_imgThumbs(c)}
                ${renderReactions(c, pfx)}
                <div class="comment-item__actions">
                    <button class="comment-btn ${c.likedByMe?"comment-btn--liked":""}" onclick="likeComment('${c.id}',this)">
                        ${commentIcon('heart',c.likedByMe)} <span class="comment-btn__like-count">${c.likes}</span>
                    </button>
                    ${window.currentUser?`<button class="comment-btn" onclick="toggleReplyBox('${pfx}rw-${c.id}')">${commentIcon('reply')} Répondre</button>`:""}
                    ${canDelete(c)?`<button class="comment-btn comment-btn--delete" onclick="deleteComment('${c.id}')">${commentIcon('trash')} Supprimer</button>`:""}
                    ${isMod()&&!isPinned?`<button class="comment-btn" onclick="pinComment('${c.id}')" title="Épingler">${commentIcon('pin')}</button>`:""}
                    ${isMod()&&isPinned?`<button class="comment-btn" onclick="unpinComment('${c.id}')" title="Désépingler">${commentIcon('pin')}</button>`:""}
                </div>
                ${replies?`<div class="comment-replies">${replies}</div>`:""}
                <div class="comment-reply-write" id="${pfx}rw-${c.id}">
                    ${avatarHTML(window.currentUser,30)}
                    <textarea class="comment-reply-input" placeholder="Ta réponse…" rows="1" oninput="autoResize(this)"></textarea>
                    <button class="comment-reply-submit" onclick="postReply('${c.id}','${pfx}rw-${c.id}')">Poster</button>
                </div>
            </div>
        </div>`;
    }

    /* ─── Tri & rendu ─── */
    function sorted() {
        const pinned    = COMMENTS_DB.filter(c => c.pinned);
        const rest      = COMMENTS_DB.filter(c => !c.pinned);
        const sortedRest = sortMode === 'top'
            ? [...rest].sort((a,b) => b.likes - a.likes)
            : [...rest].sort((a,b) => new Date(b.time) - new Date(a.time));
        return [...pinned, ...sortedRest];
    }

    function renderList() {
        const all  = sorted();
        const top  = all.slice(0, MAX_SHOWN);
        const list = document.getElementById("commentList");
        if (!list) return;
        list.innerHTML = top.length === 0
            ? `<div style="text-align:center;padding:32px 0;color:#ccc;font-size:14px;font-weight:600;"><div style="font-size:36px;margin-bottom:10px"><svg class="comment-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3.5-.7L4 20l1.4-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z"/></svg></div>Soyez le premier à commenter !</div>`
            : top.map(c => renderComment(c,"")).join("");
        _imgHydrate(list);
        const n = COMMENTS_DB.length;
        document.getElementById("commentCountBadge").textContent = n;
        const mb = document.getElementById("modalCountBadge");
        if (mb) mb.textContent = n;
        document.getElementById("seeMoreBtn")?.classList.toggle("is-hidden", n <= MAX_SHOWN);
    }
    function renderModal() {
        document.getElementById("modalCommentList").innerHTML = sorted().map(c=>renderComment(c,"m")).join("");
        _imgHydrate(document.getElementById("modalCommentList"));
    }

    /* ─── Toggle ─── */
    function toggleComments() {
        const body = document.getElementById("commentBody");
        const tog  = document.getElementById("commentToggle");
        const open = body.classList.toggle("is-open");
        tog.classList.toggle("is-open", open);
        if (open) renderList();
    }

    /* ─── Compteur caractères ─── */
    function updateCharCounter(el) {
        const counter = document.getElementById('charCounter');
        if (!counter) return;
        const rem = 240 - (el.value||'').length;
        counter.textContent = Math.max(0, rem);
        counter.className = 'card-comment-char-counter' + (rem < 20 ? ' danger' : rem < 50 ? ' warn' : '');
    }

    /* ─── Login ─── */
    function discordLogin(user) {
        console.log('discordLogin called with:', user);
        window.currentUser = user;
        window.discordCurrentUser = user;
        document.getElementById("discordBanner").style.display = "none";
        const box = document.getElementById("commentWriteBox");
        box.classList.remove("is-hidden");
        _imgBindWriteBox(box);
        const avatarWrap = document.querySelector('.card-comment-avatar-wrap');
        if (avatarWrap) avatarWrap.innerHTML = avatarHTML(user);
        renderList();
    }

    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

    /* ─── Poster commentaire ─── */
    async function postComment() {
        if (!window.currentUser) { console.warn('postComment: no currentUser', window.currentUser); return; }
        const inp = document.getElementById("commentInput");
        const txt = inp.value.trim();
        const check = _filterComment(txt);
        if (check.blocked) {
            _showCommentWarning('Ce message contient du contenu inapproprié et ne peut pas être publié.');
            return;
        }
        const taken = _imgTake(document.getElementById("commentWriteBox"));
        if (!txt && !taken.imgs.length) return;
        const c = { id: uid(), ..._profileCommentFields(), text: txt, time: isoNow(),
            likes: 0, likedByMe: false, reactions: {}, myReactions: {}, replies: [], images: [] };
        if (taken.imgs.length) {
            try { c.images = await _imgUpload(taken.imgs); }
            catch(e) { console.error('[img] upload error:', e); }
        }
        COMMENTS_DB.unshift(c);
        saveDB();
        inp.value = ""; inp.style.height = "";
        updateCharCounter(inp);
        renderList();
        if (document.getElementById("commentsModal").classList.contains("is-active")) renderModal();
    }

    /* ─── Animations Like ─── */
    function spawnLikeParticles(btn) {
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width/2, cy = rect.top + rect.height/2;
        const container = document.createElement("div");
        container.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:0;height:0;pointer-events:none;z-index:99999;overflow:visible;`;
        document.body.appendChild(container);
        const ripple = document.createElement("div"); ripple.className = "like-ripple";
        container.appendChild(ripple);
        for (let i=0;i<7;i++) {
            const p = document.createElement("div"); p.className="like-particle";
            const angle = (i/7)*Math.PI*2, dist = 22+Math.random()*16;
            p.style.setProperty("--px", Math.cos(angle)*dist+"px");
            p.style.setProperty("--py", Math.sin(angle)*dist+"px");
            p.style.left="-3px"; p.style.top="-3px";
            p.style.background=["#ff1a1a","#ff6060","#ffaaaa","#ff3366"][i%4];
            p.style.animationDelay=(i*.03)+"s";
            container.appendChild(p);
        }
        setTimeout(() => container.remove(), 700);
    }
    function animateLikeBtn(btn) {
        btn.classList.remove("like-animate"); void btn.offsetWidth;
        btn.classList.add("like-animate");
        btn.addEventListener("animationend", () => btn.classList.remove("like-animate"), {once:true});
    }

    function likeComment(id, btn) {
        const c = COMMENTS_DB.find(x=>x.id===id); if (!c) return;
        c.likedByMe = !c.likedByMe; c.likes += c.likedByMe ? 1 : -1;
        if (c.likedByMe) { spawnLikeParticles(btn); animateLikeBtn(btn); }
        document.querySelectorAll(`[id$="comment-${id}"]`).forEach(el => {
            const lb = el.querySelector(".comment-btn__like-count"); if (lb) lb.textContent = c.likes;
            const hb = el.querySelector(".comment-btn"); if (hb) {
                hb.classList.toggle("comment-btn--liked", c.likedByMe);
                hb.innerHTML = commentIcon('heart',c.likedByMe) + ' <span class="comment-btn__like-count">' + c.likes + '</span>';
            }
        });
        saveDB();
    }
    function likeReply(cid, rid, btn) {
        const c = COMMENTS_DB.find(x=>x.id===cid); if (!c) return;
        const r = c.replies.find(x=>x.id===rid); if (!r) return;
        r.likedByMe = !r.likedByMe; r.likes += r.likedByMe ? 1 : -1;
        if (r.likedByMe) { spawnLikeParticles(btn); animateLikeBtn(btn); }
        btn.classList.toggle("comment-btn--liked", r.likedByMe);
        btn.innerHTML=`${commentIcon('heart',r.likedByMe)} <span class="comment-btn__like-count">${r.likes}</span>`;
        saveDB();
    }

    /* ─── Pin commentaire (modérateurs) ─── */
    function pinComment(id)   { const c=COMMENTS_DB.find(x=>x.id===id); if(c){c.pinned=true;  saveDB(); renderList();} }
    function unpinComment(id) { const c=COMMENTS_DB.find(x=>x.id===id); if(c){c.pinned=false; saveDB(); renderList();} }

    /* ─── Suppression ─── */
    let _pendingDelete = null;
    function deleteComment(id) {
        const _del = COMMENTS_DB.find(c => c.id === id);
        _pendingDelete = () => {
            _imgDelete(_del?.images);
            const i = COMMENTS_DB.findIndex(c => c.id === id);
            if (i !== -1) { COMMENTS_DB.splice(i, 1); }
            saveDB();
            renderList();
            renderModal();
        };
        openDeleteModal();
    }
    function deleteReply(cid, rid) {
        _pendingDelete = () => {
            const c = COMMENTS_DB.find(x=>x.id===cid); if(!c) return;
            c.replies = toArray(c.replies);
            const i = c.replies.findIndex(x=>x.id===rid);
            if (i !== -1) { c.replies.splice(i, 1); }
            saveDB();
            renderList(); renderModal();
        };
        openDeleteModal();
    }
    function openDeleteModal()  { document.getElementById("deleteModal").classList.add("is-active"); document.body.style.overflow="hidden"; }
    function closeDeleteModal() { document.getElementById("deleteModal").classList.remove("is-active"); document.body.style.overflow=""; _pendingDelete=null; }
    function confirmDelete() {
        try { if (_pendingDelete) _pendingDelete(); } catch(e) { console.error('Delete error:', e); }
        closeDeleteModal();
    }

    /* ─── Répondre ─── */
    function toggleReplyBox(id) {
        const box = document.getElementById(id); if (!box) return;
        box.classList.toggle("is-open");
        if (box.classList.contains("is-open")) box.querySelector("textarea")?.focus();
    }
    function postReply(cid, boxId) {
        if (!window.currentUser) return;
        const box = document.getElementById(boxId);
        const inp = box?.querySelector("textarea");
        const txt = inp?.value.trim(); if (!txt) return;
        const check = _filterComment(txt);
        if (check.blocked) {
            _showCommentWarning('Ce message contient du contenu inapproprié et ne peut pas être publié.');
            return;
        }
        const c = COMMENTS_DB.find(x=>x.id===cid); if (!c) return;
        c.replies.push({ id: uid(), ..._profileCommentFields(), text: txt, time: isoNow(),
            likes: 0, likedByMe: false });
        saveDB();
        if (inp) { inp.value=""; inp.style.height=""; }
        box?.classList.remove("is-open");
        renderList();
        if (document.getElementById("commentsModal").classList.contains("is-active")) renderModal();
    }

    /* ─── Modal "Voir tous" ─── */
    function openAllComments()    { renderModal(); document.getElementById("commentsModal").classList.add("is-active"); document.body.style.overflow="hidden"; }
    function closeAllComments(e)  { if(e&&e.currentTarget!==e.target) return; const m = document.getElementById("commentsModal"); if (m) m.classList.remove("is-active"); document.body.style.overflow=""; }

    /* ─── Auto-resize textarea ─── */
    // ── Filtre de mots — commentaires ──────────────────────────────
    const _BAD_WORDS = [
        // Insultes françaises courantes
        'connard','connards','connasse','connasses','enculé','enculés','enculée',
        'enculer','encule','fdp','fils de pute','salope','salopes','pute','putes',
        'putain','merde','chier','chieur','chieuse','bâtard','batard','batards',
        'bâtards','cul','couille','couilles','bite','bites','niquer','nique',
        'ta mère','tamere','ta mere','va te faire','vtff','ntm','nique ta mere',
        'nique ta mère','pd','pédé','pede','pédale','pedalo','faggot',
        'idiot','idiots','imbécile','imbecile','abruti','abrutis','crétin','cretin',
        'crétins','cretins','débile','debile','demeuré','demeure','attardé','attarde',
        'trou du cul','trouduc','trouduc','baltringue','raté','loser','nul','nulle',
        // Insultes à caractère discriminatoire
        'nègre','negre','négro','negro','youpin','youpins','bougnoule','bougnoules',
        'bicot','melon','feuj','sale arabe','sale noir','sale juif',
        // Menaces
        'je vais te tuer','je te tue','je vais te niquer','je te nique',
        // Mots anglais courants dans le gaming
        'nigger','nigga','faggot','fag','retard','kys','kill yourself'
    ];

    function _filterComment(text) {
        const lower = text.toLowerCase();
        for (const word of _BAD_WORDS) {
            if (lower.includes(word)) return { blocked: true, word };
        }
        return { blocked: false };
    }

    function _showCommentWarning(msg) {
        const area = document.querySelector('.comment-write-box') || document.body;
        let warn = document.getElementById('_commentWarn');
        if (!warn) {
            warn = document.createElement('div');
            warn.id = '_commentWarn';
            warn.style.cssText = 'background:rgba(255,30,30,0.12);border:1px solid rgba(255,30,30,0.3);border-radius:10px;padding:8px 12px;font-size:12px;font-family:Inter,sans-serif;color:#ff6060;margin-top:6px;display:none;';
            area.after(warn);
        }
        warn.textContent = '⚠️ ' + msg;
        warn.style.display = 'block';
        clearTimeout(warn._t);
        warn._t = setTimeout(() => { warn.style.display = 'none'; }, 4000);
    }


    /* ─── SEARCH SYSTEM ────────────────────────────────────────────────── */
    // ── SEARCH — mode filtre (même logique qu'index.html) ───────────
    let _neoSearchActive = false;
    let _neoSearchQuery  = '';

    function openSearch() {
        const ov = document.getElementById('searchOverlay');
        if (!ov) return;
        ov.classList.add('is-active');
        const inp = document.getElementById('searchInput');
        if (inp) {
            inp.value = _neoSearchQuery;
            _previewNeoSearch(_neoSearchQuery);
            setTimeout(() => { inp.focus(); if (_neoSearchQuery) inp.select(); }, 200);
        }
    }
    function closeSearch() {
        const ov = document.getElementById('searchOverlay');
        if (ov) ov.classList.remove('is-active');
    }

    // Aperçu live dans l'overlay
    function _previewNeoSearch(q) {
        const stats = document.getElementById('searchStats');
        if (!stats) return;
        const filters = window.BloxSearchFilters?.get?.() || {};
        const fruit = String(filters.fruit || '').toLowerCase();
        if (!q && !filters.category && !fruit) { stats.innerHTML = ''; return; }
        const results = _buildNeoIndex().filter(c => {
            const queryMatch = !q || c.title.includes(q) || c.eyebrow.includes(q) || c.section.includes(q) || c.bodyText.includes(q);
            const categoryMatch = !filters.category || c.section === String(filters.category).toLowerCase();
            const fruitMatch = !fruit || [c.title, c.eyebrow, c.bodyText].some(text => text.includes(fruit));
            return queryMatch && categoryMatch && fruitMatch;
        });
        if (results.length) {
            stats.innerHTML = results.map(c =>
                `<button type="button" class="search-result-item" data-id="${c.id}">
                    <span style="opacity:.5;font-size:11px;margin-right:6px">${c.sectionLabel}</span>${c.titleRaw}
                </button>`
            ).join('');
        } else {
            stats.innerHTML = '<div class="search-no-results">Aucun résultat</div>';
        }
    }

    const _neoSearchInput = document.getElementById('searchInput');
    if (_neoSearchInput) {
        _neoSearchInput.addEventListener('input', e => {
            _previewNeoSearch(e.target.value.trim().toLowerCase());
        });
    }

    // Indexer toutes les cards du DOM
    function _buildNeoIndex() {
        const cards = [];
        document.querySelectorAll('.category-section').forEach(section => {
            const sectionId    = section.id;
            const sectionLabel = (document.querySelector(`[data-target="${sectionId}"]`)?.textContent || sectionId).trim();
            section.querySelectorAll('.news-card,.group-card,.msg-card,.secret-bulletin--firebase').forEach(card => {
                const titleEl   = card.querySelector('.news-card__title,.group-card__title,.msg-card__title,.bulletin-header h2,h2');
                const eyeEl     = card.querySelector('.news-card__eyebrow,.group-card__eyebrow,.msg-card__eyebrow');
                const contentEl = card.querySelector('.news-card__content,.group-card__content,.msg-card__body,.bulletin-inner');
                const titleRaw  = titleEl?.textContent.trim() || '';
                cards.push({
                    id:           card.id || card.dataset.ccId || card.dataset.msgCardId || '',
                    section:      sectionId.toLowerCase(),
                    sectionLabel,
                    titleRaw,
                    title:        titleRaw.toLowerCase(),
                    eyebrow:      (eyeEl?.textContent || '').toLowerCase(),
                    bodyText:     (contentEl?.textContent || '').toLowerCase(),
                    card,
                    section_el:   section
                });
            });
        });
        return cards;
    }

    function executeSearch() {
        const q = document.getElementById('searchInput').value.trim().toLowerCase();
        const filters = window.BloxSearchFilters?.get?.() || {};
        const fruit = String(filters.fruit || '').toLowerCase();
        if (!q && !filters.category && !fruit) { exitNeoSearch(); closeSearch(); return; }
        _neoSearchQuery  = q;
        _neoSearchActive = true;

        const all     = _buildNeoIndex();
        const results = all.filter(c => {
            const queryMatch = !q || c.title.includes(q) || c.eyebrow.includes(q) || c.section.includes(q) || c.bodyText.includes(q);
            const categoryMatch = !filters.category || c.section === String(filters.category).toLowerCase();
            const fruitMatch = !fruit || [c.title, c.eyebrow, c.bodyText].some(text => text.includes(fruit));
            return queryMatch && categoryMatch && fruitMatch;
        });

        // Masquer tabs + sections
        document.getElementById('neoTabsAndSections').style.display = 'none';

        // Afficher filter bar
        const bar = document.getElementById('neoSearchFilterBar');
        bar.classList.add('is-active');
        document.getElementById('nsbQuery').textContent = [q ? `"${q}"` : '', filters.category ? document.querySelector(`[data-target="${CSS.escape(filters.category)}"]`)?.textContent.trim() : '', fruit].filter(Boolean).join(' · ') || 'Tous les contenus';
        document.getElementById('nsbCount').textContent =
            `${results.length} résultat${results.length !== 1 ? 's' : ''}`;

        // Remplir la grille résultats
        const grid = document.getElementById('neoSearchResults');
        grid.classList.add('is-active');
        if (results.length === 0) {
            grid.innerHTML = `<div class="nsb-no-results"><strong>¯\\_(ツ)_/¯</strong>Aucun résultat pour cette recherche.</div>`;
        } else {
            grid.innerHTML = '';
            results.forEach(c => {
                const clone = c.card.cloneNode(true);
                grid.appendChild(clone);
            });
        }

        closeSearch();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function exitNeoSearch() {
        _neoSearchActive = false;
        _neoSearchQuery  = '';
        document.getElementById('neoTabsAndSections').style.display = '';
        document.getElementById('neoSearchFilterBar').classList.remove('is-active');
        const grid = document.getElementById('neoSearchResults');
        grid.classList.remove('is-active');
        grid.innerHTML = '';
    }

    // Clic sur un résultat dans l'overlay → filtre
    document.getElementById('searchStats').addEventListener('click', e => {
        const item = e.target.closest('.search-result-item');
        if (!item) return;
        const id = item.dataset.id;
        if (id) {
            // Filtrer sur le titre exact
            const card = document.getElementById(id) || document.querySelector(`[data-cc-id="${CSS.escape(id)}"],[data-msg-card-id="${CSS.escape(id)}"]`);
            const titleEl = card?.querySelector('.news-card__title, h2');
            if (titleEl) {
                document.getElementById('searchInput').value = titleEl.textContent.trim();
            }
        }
        executeSearch();
    });

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && document.getElementById('searchOverlay')?.classList.contains('is-active')) closeSearch();
    });
    document.addEventListener("DOMContentLoaded", () => {
        document.getElementById("commentInput")?.addEventListener("keydown", e => {
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); postComment(); }
        });
    });


    // ── Navigation News ↔ Leaks : liens simples, sans transition cassée ──
    // (l'ancien système de "slide" créait un faux panneau "Chargement…"
    // qui restait bloqué à l'écran car le CSS nécessaire n'existait pas
    // sur cette page. On navigue maintenant directement, comme un lien normal.)

    // ── 3D DEPTH ENGINE ──
    let _depthEls = [];
    const _depthFactors = { '3': 0.6, '2': 0.35, '1': 0.18, '0': 0.08, '-1': 0.03, '-2': 0.01 };

    function assignDepth() {
        const map = {
            '-2': '.site-background',
            '-1': '',
            '0': '.pagination-info, .pagination-controls button, .pagination-bottom button, .news-card__content, .news-card__image-wrapper, .news-card__bar, .news-card__eyebrow',
            '1': '.news-card, .site-header, .news-grid, .pagination-bar, .pagination-bottom, .tab-section',
            '2': '.blue-banner, .leaks-banner, .page-title, .news-card__badge, .news-card__new, .news-card__button, .mobile-pagination-pill, .news-card__title, .tab-titles button',
            '3': '.hero-title, .main-headline, .section-hero h1'
        };
        for (const [depth, sel] of Object.entries(map)) {
            if (!sel) continue;
            document.querySelectorAll(sel).forEach(el => el.dataset.depth = depth);
        }
        _depthEls = [...document.querySelectorAll('[data-depth]')];
    }

    function updateDepthParallax(mx, my) {
        const dx = (mx / window.innerWidth - 0.5) * 2;
        const dy = (my / window.innerHeight - 0.5) * 2;
        for (const el of _depthEls) {
            const f = _depthFactors[el.dataset.depth] || 0;
            if (f) el.style.translate = `${dx * f * 18}px ${dy * f * 18}px`;
        }
    }

    function initDepth() {
        assignDepth();
        let rafId = null;
        let lastMX = 0, lastMY = 0;
        document.addEventListener('mousemove', e => {
            lastMX = e.clientX; lastMY = e.clientY;
            if (!rafId) rafId = requestAnimationFrame(() => {
                updateDepthParallax(lastMX, lastMY);
                rafId = null;
            });
        }, { passive: true });
        let scrollDepthTimer;
        window.addEventListener('scroll', () => {
            document.body.classList.add('scrolling');
            clearTimeout(scrollDepthTimer);
            scrollDepthTimer = setTimeout(() => document.body.classList.remove('scrolling'), 300);
        }, { passive: true });
    }

    // document.addEventListener('DOMContentLoaded', () => { setTimeout(initDepth, 50); });
    
