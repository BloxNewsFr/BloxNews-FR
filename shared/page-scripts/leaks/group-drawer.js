    /* ════════════════════════════════════════════════════════════════
       GROUP DRAWER — données des groupes de fruits
    ═══════════════════════════════════════════════════════════════ */
    const GROUP_DATA = {
        magnet: {
            badge: 'MAGNET', title: 'Magnet — Tous les leaks',
            hex: '#ff0055', rgb: '255,0,85',
            items: [
                { type:'image', src:'./shared/blox_leaks/magnet_ability 2.jpeg', label:'MAGNET M1 + Z',        sub:'Leak',     date:'20 juil. 2026' },
                { type:'video', src:'./shared/blox_leaks/magnet_ability.mov',    label:'Magnet: Showcase vidéo', sub:'Showcase', date:'20 juil. 2026' },
                { type:'image', src:'./shared/blox_leaks/magnet.png',            label:'Magnet: Attaque',        sub:'Leak',     date:'20 juil. 2026' },
            ]
        },
        celestial: {
            badge: 'CELESTIAL', title: 'Celestial — Tous les leaks',
            hex: '#ffa500', rgb: '255,165,0',
            items: [
                { type:'image', src:'./shared/blox_leaks/celestial_shop.png',   label:'Celestial: Shop',   sub:'Leak', date:'21 juil. 2026' },
                { type:'image', src:'./shared/blox_leaks/celestial_physic.png', label:'Celestial: Design', sub:'Leak', date:'21 juil. 2026' },
            ]
        },
        oni: {
            badge: 'ONI', title: 'Oni — Tous les leaks',
            hex: '#a200ff', rgb: '162,0,255',
            items: [
                { type:'image', src:'./shared/blox_leaks/oni_shop.png',   label:'Oni: Shop',   sub:'Leak', date:'18 juil. 2026' },
                { type:'image', src:'./shared/blox_leaks/oni_physic.png', label:'Oni: Design', sub:'Leak', date:'18 juil. 2026' },
            ]
        },
        gameplay: {
            badge: 'GAMEPLAY', title: 'Gameplay — Tous les leaks',
            hex: '#ff6600', rgb: '255,102,0',
            items: [
            ]
        },
        sea1: {
            badge: 'SEA 1', title: 'Sea 1 — Reworks d\'îles',
            hex: '#00d238', rgb: '0,210,56',
            section: '🗺️ Map & Build',
            items: [
                { type:'image', src:'./shared/blox_leaks/island_reworks1.png', label:'Middle Town rework ?',      sub:'Middle Town',    date:'23 juil. 2026' },
                { type:'image', src:'./shared/blox_leaks/islandreworks3.png',   label:'L\'île des Pirates rework ?', sub:'Pirate Island', date:'22 juil. 2026' },
            ]
        },
        sea2: {
            badge: 'SEA 2', title: 'Sea 2 — Reworks d\'îles',
            hex: '#00d238', rgb: '0,210,56',
            section: '🗺️ Map & Build',
            items: [
                { type:'image', src:'./shared/blox_leaks/island_reworks2.png', label:'Café rework ?',        sub:'Café',         date:'23 juil. 2026' },
                { type:'image', src:'./shared/blox_leaks/island_reworks4.png', label:'Cursed Ship rework ?', sub:'Cursed Ship',  date:'21 juil. 2026' },
                { type:'image', src:'./shared/blox_leaks/island_reworks5.png', label:'Factory rework ?',     sub:'Factory',      date:'21 juil. 2026' },
                { type:'image', src:'./shared/blox_leaks/island_reworks6.png', label:'Ice Castle rework ?',  sub:'Ice Castle',   date:'20 juil. 2026' },
            ]
        }
    };

    function _assignGroupStaticIds() {
        Object.entries(GROUP_DATA).forEach(([groupId, group]) => {
            (group.items || []).forEach(item => {
                if (item._ccId || item._staticId) return;
                const source = item.src || item.label || 'item';
                const slug = source.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 90);
                item._staticId = `group_${groupId}_${slug || 'item'}`.slice(0, 120);
            });
        });
    }

    function _removeGroupStaticItem(staticId) {
        let removed = false;
        Object.entries(GROUP_DATA).forEach(([groupId, group]) => {
            const previousLength = group.items.length;
            group.items = group.items.filter(item => item._staticId !== staticId);
            if (group.items.length === previousLength) return;
            removed = true;

            const groupCard = document.querySelector(`.group-card[onclick="openGroupDrawer('${groupId}')"]`);
            if (groupCard) {
                const count = groupCard.querySelector('.group-card__count-pill');
                if (count) count.textContent = /^pt-br$/i.test(document.documentElement.lang || '')
                    ? `${group.items.length} ${group.items.length === 1 ? 'vazamento' : 'vazamentos'}`
                    : `${group.items.length} leak${group.items.length === 1 ? '' : 's'}`;
                const cover = group.items.find(item => item.type !== 'video' && item.src) || group.items.find(item => item.src);
                const currentImage = groupCard.querySelector('.group-card__image');
                const coverSrc = cover ? (cover.type === 'video' ? _getVideoThumb(cover.src) : cover.src) : '';
                if (coverSrc && currentImage?.tagName === 'IMG') currentImage.src = coverSrc;
                else if (coverSrc && currentImage) {
                    const image = document.createElement('img');
                    image.className = currentImage.className;
                    image.src = coverSrc;
                    image.alt = group.badge || '';
                    image.loading = 'lazy';
                    currentImage.replaceWith(image);
                } else if (!coverSrc && currentImage) currentImage.remove();
            }
            if (_activeGroupDrawerId === groupId) openGroupDrawer(groupId);
        });
        return removed;
    }

    /* ════════════════════════════════════════════════════════════════
       SYNC GROUP CARDS — intègre les cards Firebase dans GROUP_DATA
    ═══════════════════════════════════════════════════════════════ */

    // Map badge → groupId pour router les cards Firebase vers le bon groupe
    const GROUP_BADGE_MAP = {
        'MAGNET': 'magnet', 'Magnet': 'magnet', 'magnet': 'magnet',
        'CELESTIAL': 'celestial', 'Celestial': 'celestial', 'celestial': 'celestial',
        'ONI': 'oni', 'Oni': 'oni', 'oni': 'oni',
        'GAMEPLAY': 'gameplay', 'Gameplay': 'gameplay', 'gameplay': 'gameplay',
        'SEA 1': 'sea1', 'Sea 1': 'sea1', 'sea 1': 'sea1',
        'SEA 2': 'sea2', 'Sea 2': 'sea2', 'sea 2': 'sea2',
    };

    function _normalizeBadge(b) {
        return b.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/s$/i, '').toLowerCase();
    }

    const CARD_GROUP_MAP = Object.create(null);
    let _autoGroupCounter = 0;

    function _autoCreateGroups(fbCards) {
        const isPtBRGroup = /^pt-br$/i.test(document.documentElement.lang || '');
        // Repartir des associations par ID pour éviter les collisions de badge.
        Object.keys(CARD_GROUP_MAP).forEach(id => delete CARD_GROUP_MAP[id]);
        // Nettoyer les anciens groupes auto
        Object.keys(GROUP_DATA).forEach(k => {
            if (k.startsWith('auto_')) delete GROUP_DATA[k];
        });
        document.querySelectorAll('[data-auto-group]').forEach(el => el.remove());
        const groupedIds = new Set();
        // Re-grouper
        const groups = new Map();
        fbCards.forEach(card => {
            if (!card.badge) return;
            // Un même badge peut désigner des cartes de rubriques différentes.
            const key = `${card.sectionId || 'unknown'}::${_normalizeBadge(card.badge)}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(card);
        });
        groups.forEach((cards, key) => {
            if (cards.length < 2) return;
            if (GROUP_BADGE_MAP[cards[0].badge]) return;
            _autoGroupCounter++;
            const gid = 'auto_' + _autoGroupCounter;
            const first = cards[0];
            const section = document.getElementById(first.sectionId);
            if (!section) return;
            let grid = section.querySelector('.news-grid');
            if (!grid) {
                grid = document.createElement('div');
                grid.className = 'news-grid';
                const ref = section.querySelector('.secret-bulletin');
                if (ref) ref.after(grid); else section.appendChild(grid);
            }
            const displayBadge = first.badge;
            const hex = '#ff6600';
            const rgb = '255,102,0';
            GROUP_DATA[gid] = {
                badge: displayBadge, title: displayBadge + ' — Tous les leaks',
                hex: hex, rgb: rgb, items: []
            };
            cards.forEach(c => {
                CARD_GROUP_MAP[c.id] = gid;
                groupedIds.add(c.id);
                const _cardTs = c.createdAt
                    ? new Date(c.createdAt)
                    : (c.id && c.id.startsWith('cc_') ? new Date(parseInt(c.id.slice(3), 10)) : new Date());
                const _dateStr = isNaN(_cardTs.getTime())
                    ? ''
                    : _cardTs.toLocaleDateString(isPtBRGroup ? 'pt-BR' : 'fr-FR', { day:'numeric', month:'short', year:'numeric' });
                GROUP_DATA[gid].items.push({
                    type: c.mediaType === 'video' ? 'video' : 'image',
                    src: c.src,
                    label: c.title || c.badge,
                    sub: c.eyebrow || 'Leak',
                    date: _dateStr,
                    _fromFirebase: true,
                    _ccId: c.id,
                });
            });
            // Choisir la meilleure cover : première image, sinon premier média, sinon rien
            const coverCard = cards.find(c => c.src && c.mediaType !== 'video')
                          || cards.find(c => c.src)
                          || cards[0];
            const isVideoCover = coverCard.mediaType === 'video' && !!coverCard.src;
            const videoThumb = isVideoCover ? _getVideoThumb(coverCard.src) : null;
            const coverImg = isVideoCover
                ? (videoThumb
                    ? `<img src="${videoThumb}" class="group-card__image" alt="${displayBadge}" loading="lazy" style="aspect-ratio:16/10;object-fit:cover">`
                    : `<video src="${coverCard.src}" class="group-card__image" preload="none" muted playsinline></video>`)
                : coverCard.src
                    ? `<img src="${coverCard.src}" class="group-card__image" alt="${displayBadge}" loading="lazy">`
                    : `<div class="group-card__image" style="display:flex;align-items:center;justify-content:center;background:#0d0d18;color:rgba(255,255,255,0.15);font-size:28px">📰</div>`;
            const wrapper = document.createElement('div');
            wrapper.innerHTML = `<article class="group-card" style="--cat-hex:${hex};--cat-rgb:${rgb}"
                onclick="openGroupDrawer('${gid}')" data-auto-group="${gid}">
                <div class="group-card__image-wrapper">
                    ${coverImg}
                    <div class="group-card__badge">${displayBadge}</div>
                    <div class="group-card__count-pill">${cards.length} leak${cards.length > 1 ? 's' : ''}</div>
                </div>
                <div class="group-card__content">
                    <div class="group-card__eyebrow">Leaks</div>
                    <div class="group-card__date">Derniers leaks</div>
                    <h2 class="group-card__title">${displayBadge} — Tous les leaks</h2>
                    <button class="group-card__open-btn">Voir tous les leaks →</button>
                </div>
                <div class="group-card__bar"></div>
            </article>`;
            const groupEl = wrapper.firstChild;
            grid.prepend(groupEl);
            groupEl.querySelectorAll('video.group-card__image').forEach(_replaceVideoWithThumb);
        });
        // Supprimer les anciennes cards individuelles qui sont maintenant dans un groupe
        groupedIds.forEach(id => {
            const el = document.querySelector(`[data-cc-id="${id}"]`);
            if (el) el.remove();
        });
    }

    function _syncGroupCards(fbCards) {
        const isPtBRGroup = /^pt-br$/i.test(document.documentElement.lang || '');
        // Réinitialiser les items Firebase de chaque groupe (garder les statiques)
        Object.values(GROUP_DATA).forEach(g => {
            g.items = g.items.filter(it => !it._fromFirebase);
        });
        // Injecter chaque card Firebase dans le groupe correspondant
        fbCards.forEach(card => {
            const groupId = CARD_GROUP_MAP[card.id] || GROUP_BADGE_MAP[card.badge];
            if (!groupId || !GROUP_DATA[groupId]) return;
            const g = GROUP_DATA[groupId];
            // Éviter les doublons
            if (g.items.find(it => it._ccId === card.id)) return;
            const _cardTs = card.createdAt
                ? new Date(card.createdAt)
                : (card.id && card.id.startsWith('cc_') ? new Date(parseInt(card.id.slice(3), 10)) : new Date());
            const _dateStr = isNaN(_cardTs.getTime())
                ? ''
                : _cardTs.toLocaleDateString(isPtBRGroup ? 'pt-BR' : 'fr-FR', { day:'numeric', month:'short', year:'numeric' });
            g.items.unshift({
                type: card.mediaType === 'video' ? 'video' : 'image',
                src: card.src,
                label: card.title || card.badge,
                sub: card.eyebrow || (isPtBRGroup ? 'Vazamento' : 'Leak'),
                date: _dateStr,
                sourceUrl: card.sourceUrl || '',
                verificationStatus: card.verificationStatus || 'unverified',
                _fromFirebase: true,
                _ccId: card.id,
            });
        });
        // Mettre à jour le compteur sur la group-card dans le DOM
        Object.entries(GROUP_DATA).forEach(([gid, g]) => {
            const gcCard = document.querySelector(`.group-card[onclick*="'${gid}'"]`);
            if (!gcCard) return;
            const pill = gcCard.querySelector('.group-card__count-pill');
            if (pill) pill.textContent = isPtBRGroup
                ? `${g.items.length} ${g.items.length === 1 ? 'vazamento' : 'vazamentos'}`
                : `${g.items.length} leak${g.items.length > 1 ? 's' : ''}`;
            // Mettre à jour l'image de preview : chercher la meilleure cover
            const cover = g.items.find(it => it.type !== 'video' && it.src)
                       || g.items.find(it => it.src)
                       || null;
            const imgEl = gcCard.querySelector('.group-card__image');
            if (!imgEl) return;
            if (cover) {
                if (cover.type !== 'video') {
                    if (imgEl.tagName === 'IMG' && imgEl.src !== cover.src) imgEl.src = cover.src;
                    else if (imgEl.tagName === 'VIDEO') {
                        const newImg = document.createElement('img');
                        newImg.className = imgEl.className;
                        newImg.src = cover.src;
                        newImg.alt = g.badge || '';
                        newImg.loading = 'lazy';
                        imgEl.replaceWith(newImg);
                    }
                } else {
                    // Cover est une vidéo — essayer la vignette YouTube d'abord
                    const vThumb = _getVideoThumb(cover.src);
                    if (vThumb) {
                        if (imgEl.tagName !== 'IMG') {
                            const newImg = document.createElement('img');
                            newImg.className = imgEl.className;
                            newImg.src = vThumb;
                            newImg.alt = g.badge || '';
                            newImg.loading = 'lazy';
                            newImg.style.cssText = 'aspect-ratio:16/10;object-fit:cover';
                            imgEl.replaceWith(newImg);
                        } else if (imgEl.src !== vThumb) {
                            imgEl.src = vThumb;
                        }
                    } else {
                        // Pas de vignette dispo — remplacer par <video>
                        if (imgEl.tagName !== 'VIDEO') {
                            const newVid = document.createElement('video');
                            newVid.className = imgEl.className;
                            newVid.src = cover.src;
                            newVid.muted = true; newVid.playsInline = true; newVid.preload = 'metadata';
                            imgEl.replaceWith(newVid);
                        } else if (imgEl.src !== cover.src) {
                            imgEl.src = cover.src;
                        }
                    }
                }
            } else {
                // Aucun média — placeholder
                if (imgEl.tagName !== 'IMG' && imgEl.tagName !== 'DIV') {
                    const placeholder = document.createElement('div');
                    placeholder.className = 'group-card__image';
                    placeholder.style.cssText = 'display:flex;align-items:center;justify-content:center;background:#0d0d18;color:rgba(255,255,255,0.15);font-size:28px';
                    placeholder.textContent = '📰';
                    imgEl.replaceWith(placeholder);
                }
            }
        });
        document.querySelectorAll('video.group-card__image').forEach(_replaceVideoWithThumb);
    }

    function _getVideoThumb(src) {
        if (!src) return null;
        // YouTube
        const ytMatch = src.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (ytMatch) return 'https://img.youtube.com/vi/' + ytMatch[1] + '/0.jpg';
        return null;
    }

    /* ── Rerender du drawer avec likes ─────────────────────────────── */
    function _drawerLikeId(groupId, item, idx) {
        // Les groupes automatiques sont recréés et leur identifiant ou l’ordre
        // de leurs items peut changer quand on change de section. Utiliser
        // l’identité stable de la card pour que son compteur reste le même.
        const identity = item?._ccId || item?._staticId || item?.src || item?.label || `${groupId}-${idx}`;
        return 'card-group-' + _plSlug(identity);
    }

    let _activeGroupDrawerId = null;
    function openGroupDrawer(groupId) {
        const data = GROUP_DATA[groupId];
        if (!data) return;
        const isPtBRGroup = /^pt-br$/i.test(document.documentElement.lang || '');
        _activeGroupDrawerId = groupId;
        const overlay = document.getElementById('groupDrawerOverlay');
        const grid    = document.getElementById('drawerGrid');
        document.getElementById('drawerBadge').textContent = data.badge;
        document.getElementById('drawerTitle').textContent = isPtBRGroup
            ? data.title.replace('— Tous les leaks', '— Todos os vazamentos')
            : data.title;
        overlay.style.setProperty('--drawer-cat-hex', data.hex);
        overlay.style.setProperty('--drawer-cat-rgb', data.rgb);
        document.getElementById('groupDrawer').style.setProperty('--drawer-cat-hex', data.hex);
        document.getElementById('groupDrawer').style.setProperty('--drawer-cat-rgb', data.rgb);

        const drawerVideoReplace = () => grid.querySelectorAll('video.group-drawer__item-img').forEach(_replaceVideoWithThumb);
        grid.innerHTML = data.items.map((item, i) => {
            const isExternal = item.src && (item.src.startsWith('http://') || item.src.startsWith('https://'));
            const videoSrc   = isExternal ? item.src : (item.src + '#t=0.5');
            const videoThumb = item.type === 'video' ? _getVideoThumb(item.src) : null;
            const thumb = item.type === 'video'
                ? (videoThumb
                    ? `<img src="${videoThumb}" class="group-drawer__item-img" alt="${item.label}" loading="lazy" style="aspect-ratio:16/10;object-fit:cover">`
                    : `<video src="${isExternal ? item.src : videoSrc}" preload="none" muted playsinline class="group-drawer__item-img"${isExternal ? ' crossorigin="anonymous"' : ''}></video>`)
                : `<img src="${item.src}" class="group-drawer__item-img" alt="${item.label}" loading="lazy">`;
            const likeId = _drawerLikeId(groupId, item, i);
            const local  = _plLoadLocal();
            const liked  = (local[likeId] || {}).liked || false;
            const count  = _plGlobalCounts[likeId] || 0;
            const dateHtml = item.date ? `<div class="group-drawer__item-date">${item.date}</div>` : '';
            let sourceHtml = '';
            try {
                const source = new URL(item.sourceUrl || '');
                if (['http:', 'https:'].includes(source.protocol)) {
                    const safeHref = source.href.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
                    sourceHtml = `<a class="group-drawer__source" href="${safeHref}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">${isPtBRGroup ? 'Ver fonte ↗' : 'Voir la source ↗'}</a>`;
                }
            } catch {}
            const confidenceHtml = item.verificationStatus === 'rumor'
                ? `<div class="group-drawer__confidence">${isPtBRGroup ? 'Rumor · não confirmado' : 'Rumeur · non confirmé'}</div>`
                : item.verificationStatus === 'confirmed'
                    ? `<div class="group-drawer__confidence">${isPtBRGroup ? 'Confirmado' : 'Confirmé'}</div>`
                    : item._fromFirebase ? `<div class="group-drawer__confidence">${isPtBRGroup ? 'Fonte não informada · a verificar' : 'Source non indiquée · à vérifier'}</div>` : '';
            return `<div class="group-drawer__item" style="--drawer-cat-rgb:${data.rgb}">
                <div onclick="openGroupItem('${groupId}',${i})">${thumb}</div>
                <div class="group-drawer__item-label">
                    <div class="group-drawer__item-sub">${item.sub}</div>
                    ${item.label}
                    ${dateHtml}
                    ${confidenceHtml}${sourceHtml}
                </div>
                <div class="group-drawer__item-like">
                    ${_plMakeBtn(likeId, liked, count).outerHTML}
                </div>
            </div>`;
        }).join('');
        // Les boutons sont convertis en chaîne HTML ci-dessus : outerHTML ne
        // conserve pas le gestionnaire posé par _plMakeBtn. On le réattache
        // après le rendu du drawer pour que les likes des cards groupées répondent.
        grid.querySelectorAll('.post-like-btn[data-post-id]').forEach(btn => {
            btn.addEventListener('click', _plToggle);
        });
        drawerVideoReplace();

        

        overlay.classList.add('is-active');
        document.body.style.overflow = 'hidden';
    }

    // Helper : afficher un bouton "Ouvrir la vidéo" quand le format n'est pas lisible inline
    function _showExtVideoBtn(src, videoEl) {
        const existing = document.getElementById('_modalExtVideoBtn');
        if (existing) existing.remove();
        const extBtn = document.createElement('a');
        extBtn.id = '_modalExtVideoBtn';
        extBtn.href = src;
        extBtn.target = '_blank';
        extBtn.rel = 'noopener noreferrer';
        extBtn.style.cssText = [
            'display:flex','flex-direction:column','align-items:center','justify-content:center',
            'gap:12px','padding:36px 24px','text-decoration:none','color:#fff',
            'background:rgba(255,255,255,0.03)','border:1px solid rgba(255,255,255,0.09)',
            'border-radius:12px','transition:background 0.2s',
            'width:100%','min-height:180px','box-sizing:border-box','position:relative','z-index:2'
        ].join(';');
        extBtn.innerHTML = `
            <span style="font-size:36px;line-height:1">🎬</span>
            <span style="font-size:14px;font-weight:700;opacity:0.9;letter-spacing:0.3px">Vidéo non supportée sur ce navigateur</span>
            <span style="font-size:12px;opacity:0.6;margin-top:-4px">Cliquer pour ouvrir dans le navigateur</span>
            <span style="font-size:10px;opacity:0.25;word-break:break-all;max-width:300px;text-align:center;font-family:monospace">${src.split('/').pop()}</span>`;
        extBtn.onmouseover = () => extBtn.style.background = 'rgba(255,255,255,0.06)';
        extBtn.onmouseout  = () => extBtn.style.background = 'rgba(255,255,255,0.03)';
        const container = videoEl.parentNode;
        container.insertBefore(extBtn, videoEl);
        container.style.display = 'flex';
    }

    function openGroupItem(groupId, idx) {
        const data = GROUP_DATA[groupId];
        if (!data) return;
        const item = data.items[idx];
        // Fermer le drawer d'abord
        const overlay = document.getElementById('groupDrawerOverlay');
        overlay.classList.remove('is-active');
        document.body.style.overflow = '';
        // Ouvrir la lightbox existante
        const modal  = document.getElementById('videoModal');
        const video  = document.getElementById('fruitVideo');
        const img    = document.getElementById('modalImage');
        document.getElementById('modalBadge').textContent   = data.badge;
        document.getElementById('modalSection').textContent = data.section || '🍎 Fruits & Reworks';
        document.getElementById('modalMetaTitle').textContent = item.label;
        video.style.display = 'none'; img.style.display = 'none';
        if (item.type === 'video') {
            const isExternal = item.src && (item.src.startsWith('http://') || item.src.startsWith('https://'));
            // Nettoyage du bouton externe précédent
            const existingExtBtn = document.getElementById('_modalExtVideoBtn');
            if (existingExtBtn) existingExtBtn.remove();

            {
                video.src = item.src;
                video.style.display = 'block';
                video.currentTime = 0;
                const _fb3 = () => { if (!_fb3.done) { _fb3.done=true; clearTimeout(_t3); video.style.display='none'; video.onerror=null; video.oncanplay=null; video.onstalled=null; _showExtVideoBtn(item.src, video); } };
                video.onerror = _fb3;
                video.oncanplay = () => { _fb3.done=true; clearTimeout(_t3); video.oncanplay=null; };
                video.onstalled = _fb3;
                const _t3 = setTimeout(_fb3, 1500);
                video.load();
                video.play().catch(_fb3);
            }
        } else {
            img.src = item.src; img.style.display = 'block';
        }
        // Card comments
        const cardId = groupId + '-' + idx;
        _cardCommentsOpen(cardId);
        // Edit key
        _modalEditKey = 'modal_edit__' + btoa(encodeURIComponent(item.src||item.label)).slice(0,48);
        _modalEditLoad(_modalEditKey);
        document.getElementById('modalEditorPanel')?.classList.remove('is-open');
        const edBtn = document.getElementById('modalEditToggle');
        if (edBtn) { edBtn.classList.remove('is-active'); edBtn.textContent = '✏️ Éditer'; }
        modal.classList.add('is-active');
        // Nettoyer le bouton vidéo externe à la fermeture
        const _cleanExt = () => { document.getElementById('_modalExtVideoBtn')?.remove(); };
        modal.addEventListener('click', e => { if (e.target === modal) _cleanExt(); }, { once: true });
    }

    function closeGroupDrawer(e) {
        if (e && e.target !== document.getElementById('groupDrawerOverlay')) return;
        document.getElementById('groupDrawerOverlay')?.classList.remove('is-active');
        _activeGroupDrawerId = null;
        document.body.style.overflow = '';
    }
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            document.getElementById('groupDrawerOverlay')?.classList.remove('is-active');
            _activeGroupDrawerId = null;
        }
    });
    
