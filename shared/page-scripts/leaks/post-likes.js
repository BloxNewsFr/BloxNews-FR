    // ═══════════════════════════════════════════════════════════════
    //  SYSTÈME DE LIKE — POSTS  (compteur GLOBAL via Firebase)
    // ═══════════════════════════════════════════════════════════════
    const POST_LIKE_KEY   = 'blox_post_likes_v1';
    const FB_LIKES_REF    = typeof FB_DB !== 'undefined' ? FB_DB.ref('post_likes') : null;
    let   _plGlobalCounts = {};

    // ─── Persistance locale (liked = par device) ───────────────────
    function _plLoadLocal() { try { return JSON.parse(localStorage.getItem(POST_LIKE_KEY)) || {}; } catch { return {}; } }
    function _plSaveLocal(d) { try { localStorage.setItem(POST_LIKE_KEY, JSON.stringify(d)); } catch {} }
    function _plSlug(s) { return (s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48); }

    // ─── Écoute Firebase → met à jour UNIQUEMENT les compteurs ─────
    // (jamais le cœur liked — c'est localStorage qui décide ça)
    if (FB_LIKES_REF) {
        FB_LIKES_REF.on('value', snap => {
            _plGlobalCounts = snap.val() || {};
            document.querySelectorAll('.post-like-btn[data-post-id]').forEach(btn => {
                const countEl = btn.querySelector('.post-like-count');
                if (countEl) countEl.textContent = _plGlobalCounts[btn.dataset.postId] || 0;
            });
            _sortAllSections(false);
        }, err => {
            console.error('[likes] Firebase inaccessible en lecture (vérifie les règles de la base et le quota) :', err);
        });
    } else {
        console.warn('[likes] Firebase non initialisé — les likes resteront locaux à cet appareil uniquement.');
    }

    // ─── Construction SVG cœur ─────────────────────────────────────
    function _plHeartSVG() {
        const svg  = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 24 24');
        svg.setAttribute('class','post-like-heart');
        svg.setAttribute('aria-hidden','true');
        const path = document.createElementNS('http://www.w3.org/2000/svg','path');
        path.setAttribute('d','M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z');
        svg.appendChild(path);
        return svg;
    }

    function _plMakeBtn(id, liked, count) {
        const btn = document.createElement('button');
        btn.className = 'post-like-btn' + (liked ? ' liked' : '');
        btn.dataset.postId = id;
        btn.setAttribute('aria-label','Liker');
        btn.setAttribute('title','Liker ce post');
        const heart   = _plHeartSVG();
        const countEl = document.createElement('span');
        countEl.className   = 'post-like-count';
        countEl.textContent = count;
        btn.appendChild(heart);
        btn.appendChild(countEl);
        btn.addEventListener('click', _plToggle);
        return btn;
    }

    // ─── Application locale d'un compteur (tous les boutons du même id) ──
    function _plApplyCount(id, count) {
        const safe = Math.max(0, Number(count) || 0);
        _plGlobalCounts[id] = safe;
        document.querySelectorAll('.post-like-btn[data-post-id]').forEach(b => {
            if (b.dataset.postId !== id) return;
            const el = b.querySelector('.post-like-count');
            if (el) el.textContent = safe;
        });
    }

    // ─── File d'attente par post : garde l'ordre des +1 / -1 ──────
    const _plPending = new Map();
    function _plQueueSync(id, task) {
        const previous = _plPending.get(id) || Promise.resolve();
        const next = previous.catch(() => {}).then(task);
        _plPending.set(id, next);
        next.catch(() => {}).finally(() => {
            if (_plPending.get(id) === next) _plPending.delete(id);
        });
        return next;
    }

    function _plToggle(e) {
        const btn   = e.currentTarget;
        const id    = btn.dataset.postId;
        const local = _plLoadLocal();
        const entry = local[id] || { liked: false };
        entry.liked = !entry.liked;
        local[id]   = entry;
        _plSaveLocal(local);

        const delta = entry.liked ? 1 : -1;

        // ── Le compteur est écrit par le relais Cloudflare ────────
        // Les règles Firebase interdisent l'écriture directe depuis le
        // navigateur (permission_denied) : le compteur retombait à 0.
        _plQueueSync(id, async () => {
            try {
                if (typeof callPublicRelay === 'function') {
                    const result = await callPublicRelay('likePost', { postId: id, delta });
                    if (Number.isFinite(Number(result?.count))) _plApplyCount(id, result.count);
                    return;
                }
                throw new Error('Relais Cloudflare indisponible.');
            } catch (error) {
                console.error('[likes] échec du relais pour "' + id + '" :', error);
                // Repli : ancienne synchronisation directe (utile si les
                // règles Firebase autorisent encore les visiteurs) puis
                // repli local pour que le bouton reste utilisable.
                if (FB_LIKES_REF) {
                    try {
                        await FB_LIKES_REF.child(id).transaction(
                            cur => Math.max(0, (cur || 0) + delta)
                        );
                        return;
                    } catch (fbError) {
                        console.error('[likes] échec de synchronisation Firebase pour "' + id + '" :', fbError);
                    }
                }
                const current = Number(_plGlobalCounts[id]);
                const fallback = Number.isFinite(current)
                    ? current
                    : (parseInt(btn.querySelector('.post-like-count')?.textContent, 10) || 0);
                _plApplyCount(id, fallback + delta);
            }
        });

        // ── Feedback visuel immédiat (cœur + particules) ──────────
        btn.classList.toggle('liked', entry.liked);
        const heartEl = btn.querySelector('.post-like-heart');
        if (entry.liked) {
            heartEl?.classList.remove('post-heart-animate');
            void heartEl?.offsetWidth;
            heartEl?.classList.add('post-heart-animate');
            heartEl?.addEventListener('animationend', () => heartEl.classList.remove('post-heart-animate'), { once: true });
            _plParticles(btn);
        }
    }

    function _plParticles(btn) {
        const rect = btn.getBoundingClientRect();
        const cx   = rect.left + 22, cy = rect.top + rect.height * .5;
        const wrap = document.createElement('div');
        wrap.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:0;height:0;pointer-events:none;z-index:99999;overflow:visible;`;
        document.body.appendChild(wrap);
        const rp = document.createElement('div');
        rp.className = 'like-ripple';
        rp.style.cssText = 'border-color:rgba(255,50,90,0.6)';
        wrap.appendChild(rp);
        const cols = ['#ff3264','#ff6b8a','#ffb3c8','#ff1a52','#ff8fa8','#e91e63','#ff4081','#f06292'];
        for (let i = 0; i < 8; i++) {
            const p = document.createElement('div');
            p.className = 'like-particle';
            const ang = (i/8)*Math.PI*2, d = 16 + Math.random()*12;
            p.style.setProperty('--px', Math.cos(ang)*d+'px');
            p.style.setProperty('--py', Math.sin(ang)*d+'px');
            p.style.cssText += `left:-3px;top:-3px;background:${cols[i]};animation-delay:${i*.028}s;`;
            wrap.appendChild(p);
        }
        setTimeout(() => wrap.remove(), 750);
    }

    function initPostLikes() {
        const local = _plLoadLocal();

        // ── Dossier Actus (top-right du secret-bulletin) ──
        document.querySelectorAll('.bulletin-header').forEach(header => {
            const bulletin = header.closest('.secret-bulletin');
            if (!bulletin || bulletin.querySelector('.actus-like-wrap')) return;
            const h2 = header.querySelector('h2');
            if (!h2) return;
            const id    = 'dossier-' + _plSlug(h2.textContent.trim());
            const liked = (local[id] || {}).liked || false;
            const btn   = _plMakeBtn(id, liked, _plGlobalCounts[id] || 0);
            const wrap  = document.createElement('div');
            wrap.className = 'actus-like-wrap';
            wrap.appendChild(btn);
            bulletin.appendChild(wrap);
        });

        // ── Toutes les news-cards ──
        document.querySelectorAll('.news-card').forEach((card, idx) => {
            const content = card.querySelector('.news-card__content');
            if (!content || content.querySelector('.post-like-btn')) return;
            const titleEl = content.querySelector('.news-card__title');
            const imgEl   = card.querySelector('.news-card__image');
            const src     = imgEl ? (imgEl.getAttribute('src') || '') : '';
            const id      = 'card-' + _plSlug((titleEl ? titleEl.textContent.trim() : '') + '-' + src);
            const liked   = (local[id] || {}).liked || false;
            const btn     = _plMakeBtn(id, liked, _plGlobalCounts[id] || 0);
            let footer    = content.querySelector('.post-like-card-footer');
            if (!footer) {
                footer  = document.createElement('div');
                footer.className = 'post-like-card-footer';
                content.appendChild(footer);
            }
            footer.appendChild(btn);
        });
    }

    // ══════════════════════════════════════════════════════════════
    //  TRI DES CARTES — par récent (origine) ou par likes
    // ══════════════════════════════════════════════════════════════
    const _sortModes = new Map();
    const _originalOrder = new Map();
    const _sortableCardSelector = '.news-card, .group-card';

    function _cardLikeCount(card) {
        const btn = card.querySelector('.post-like-btn[data-post-id]');
        return btn ? (_plGlobalCounts[btn.dataset.postId] || 0) : 0;
    }

    function _flipSort(grid, sortFn, animate) {
        const cards = [...grid.querySelectorAll(_sortableCardSelector)];
        if (cards.length < 2) return;
        const oldPositions = new Map();
        if (animate !== false) cards.forEach(c => oldPositions.set(c, c.getBoundingClientRect()));
        cards.sort(sortFn);
        cards.forEach(c => grid.appendChild(c));
        if (animate === false) return;
        requestAnimationFrame(() => {
            cards.forEach(card => {
                const oldRect = oldPositions.get(card);
                if (!oldRect) return;
                const newRect = card.getBoundingClientRect();
                const dx = oldRect.left - newRect.left;
                const dy = oldRect.top - newRect.top;
                if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
                card.animate([
                    { transform: `translate(${dx}px, ${dy}px)` },
                    { transform: 'translate(0, 0)' }
                ], { duration: 350, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
            });
        });
    }

    function _sortSection(section, animate) {
        const grid = section.querySelector('.news-grid');
        if (!grid) return;
        const mode = _sortModes.get(section.id) || 'recent';
        if (mode === 'liked') {
            _flipSort(grid, (a, b) => _cardLikeCount(b) - _cardLikeCount(a), animate);
        } else {
            const orig = _originalOrder.get(section.id);
            if (orig) {
                const rank = new Map(orig.map((c, i) => [c, i]));
                _flipSort(grid, (a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0), animate);
            }
        }
    }

    function _sortActusSection(animate) {
        const section = document.getElementById('cat-actus');
        if (!section) return;
        const dossiers = [...section.querySelectorAll('.secret-bulletin')];
        if (dossiers.length < 2) return;
        const oldPositions = new Map();
        if (animate !== false) dossiers.forEach(d => oldPositions.set(d, d.getBoundingClientRect()));
        dossiers.sort((a, b) => {
            const tsA = a.dataset.date ? parseInt(a.dataset.date, 10) || 0 : 0;
            const tsB = b.dataset.date ? parseInt(b.dataset.date, 10) || 0 : 0;
            return tsB - tsA;
        });
        dossiers.forEach(d => section.appendChild(d));
        if (animate === false) return;
        requestAnimationFrame(() => {
            dossiers.forEach(d => {
                const oldRect = oldPositions.get(d);
                if (!oldRect) return;
                const newRect = d.getBoundingClientRect();
                const dx = oldRect.left - newRect.left;
                const dy = oldRect.top - newRect.top;
                if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
                d.animate([
                    { transform: `translate(${dx}px, ${dy}px)` },
                    { transform: 'translate(0, 0)' }
                ], { duration: 350, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
            });
        });
    }

    function _sortAllSections(animate) {
        document.querySelectorAll('.category-section:not(#cat-actus):not(#cat-updates)').forEach(s => _sortSection(s, animate));
        _sortActusSection(animate);
        if (typeof initPostLikes === 'function') initPostLikes();
    }

    function _injectSortToggles() {
        document.querySelectorAll('.category-section:not(#cat-actus):not(#cat-updates)').forEach(section => {
            _sortModes.set(section.id, 'recent');
            _originalOrder.set(section.id, [...section.querySelectorAll('.news-grid > .news-card, .news-grid > .group-card')]);
            const title = section.querySelector('.category-title');
            if (!title || _originalOrder.get(section.id).length === 0) return;

            const toggle = document.createElement('div');
            toggle.className = 'sort-toggle';

            const btnRecent = document.createElement('button');
            btnRecent.className = 'active';
            btnRecent.innerHTML = `
                <span class="st-icon">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                    </svg>
                </span>Récent`;

            const btnLiked = document.createElement('button');
            btnLiked.innerHTML = `
                <span class="st-icon">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                    </svg>
                </span>Liké`;

            btnRecent.addEventListener('click', () => {
                _sortModes.set(section.id, 'recent');
                btnRecent.classList.add('active');
                btnLiked.classList.remove('active');
                _sortSection(section);
            });
            btnLiked.addEventListener('click', () => {
                _sortModes.set(section.id, 'liked');
                btnLiked.classList.add('active');
                btnRecent.classList.remove('active');
                _sortSection(section);
            });

            toggle.appendChild(btnRecent);
            toggle.appendChild(btnLiked);
            title.appendChild(toggle);
        });
    }

    // ── Panneau admin déplaçable ─────────────────────────────────────
    (function _makePanelDraggable() {
        const panel  = document.getElementById('editModePanel');
        const header = panel?.querySelector('.edit-panel__header');
        if (!panel || !header) return;
        let dragging = false, ox = 0, oy = 0;

        function startDrag(cx, cy) {
            dragging = true;
            const rect = panel.getBoundingClientRect();
            // Passer de bottom/left/transform à top/left absolus
            panel.style.transition = 'none';
            panel.style.bottom = 'auto';
            panel.style.transform = 'none';
            panel.style.left = rect.left + 'px';
            panel.style.top  = rect.top  + 'px';
            ox = cx - rect.left;
            oy = cy - rect.top;
        }
        function moveDrag(cx, cy) {
            if (!dragging) return;
            const maxX = window.innerWidth  - panel.offsetWidth;
            const maxY = window.innerHeight - panel.offsetHeight;
            panel.style.left = Math.max(0, Math.min(maxX, cx - ox)) + 'px';
            panel.style.top  = Math.max(0, Math.min(maxY, cy - oy)) + 'px';
        }
        function endDrag() { dragging = false; panel.style.transition = ''; }

        header.addEventListener('mousedown', e => {
            if (e.target.closest('.edit-panel__close')) return;
            e.preventDefault(); startDrag(e.clientX, e.clientY);
        });
        document.addEventListener('mousemove', e => moveDrag(e.clientX, e.clientY));
        document.addEventListener('mouseup', endDrag);

        // Touch
        header.addEventListener('touchstart', e => {
            if (e.target.closest('.edit-panel__close')) return;
            const t = e.touches[0]; startDrag(t.clientX, t.clientY);
        }, { passive: true });
        document.addEventListener('touchmove', e => {
            if (!dragging) return;
            e.preventDefault();
            const t = e.touches[0]; moveDrag(t.clientX, t.clientY);
        }, { passive: false });
        document.addEventListener('touchend', endDrag);

        // Réinitialiser la position au fermeture
        const origClose = window.toggleEditMode;
    })();
    function _initAll() {
        _injectSortToggles();
        initPostLikes();
        _sortAllSections();
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', _initAll);
    } else {
        _initAll();
    }
    
