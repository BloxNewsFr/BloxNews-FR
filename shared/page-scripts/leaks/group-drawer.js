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

    const CARD_GROUP_MAP = Object.create(null);

    // Normalise un badge pour regrouper « VENOM », « Venom » et « venom ».
    function _normalizeBadgeKey(value) {
        return String(value == null ? '' : value)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    const _STATIC_GROUP_BADGES = new Set(
        Object.keys(GROUP_BADGE_MAP).map(_normalizeBadgeKey)
    );

    const _AUTO_GROUP_PALETTE = [
        { hex: '#ff3d81', rgb: '255,61,129' },
        { hex: '#00c2a8', rgb: '0,194,168' },
        { hex: '#7a5cff', rgb: '122,92,255' },
        { hex: '#ff8a00', rgb: '255,138,0' },
        { hex: '#2f9bff', rgb: '47,155,255' },
        { hex: '#c74bff', rgb: '199,75,255' },
    ];

    function _autoGroupColor(key) {
        let hash = 0;
        for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
        return _AUTO_GROUP_PALETTE[Math.abs(hash) % _AUTO_GROUP_PALETTE.length];
    }

    function _groupEsc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function _groupSlug(value) {
        return String(value == null ? '' : value)
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    /* Regroupe automatiquement les cards Firebase qui partagent le même nom
       de badge dans une même section (ex. les leaks VENOM). Un badge unique
       reste affiché comme une card individuelle. */
    function _autoCreateGroups(fbCards) {
        const isPtBR = /^pt-br$/i.test(document.documentElement.lang || '');
        const resolveSrc = src => (typeof _resolveLegacyMedia === 'function'
            ? _resolveLegacyMedia(src || '')
            : (src || ''));

        // Repartir d'une base propre à chaque passe.
        Object.keys(CARD_GROUP_MAP).forEach(id => delete CARD_GROUP_MAP[id]);
        Object.keys(GROUP_DATA).forEach(k => {
            if (k.startsWith('auto_')) delete GROUP_DATA[k];
        });
        document.querySelectorAll('[data-auto-group]').forEach(el => el.remove());

        const buckets = new Map();
        (fbCards || []).forEach(card => {
            if (!card || !card.id || !card.badge || !card.sectionId) return;
            // Actus / messages / updates ont leur propre mise en page.
            if (card.kind === 'actus' || card.kind === 'message' || card.kind === 'update') return;
            const badgeKey = _normalizeBadgeKey(card.badge);
            if (!badgeKey) return;
            // Les badges déjà gérés par un groupe statique (Magnet, Oni…)
            // ne doivent pas créer un second groupe.
            if (_STATIC_GROUP_BADGES.has(badgeKey)) return;
            const bucketKey = `${card.sectionId}::${badgeKey}`;
            if (!buckets.has(bucketKey)) buckets.set(bucketKey, []);
            buckets.get(bucketKey).push(card);
        });

        buckets.forEach((cards, bucketKey) => {
            if (cards.length < 2) return; // Un badge seul reste une card normale.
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

            const displayBadge = String(first.badge).trim();
            const gid = 'auto_' + _groupSlug(bucketKey).slice(0, 70);
            const color = _autoGroupColor(bucketKey);
            const locale = isPtBR ? 'pt-BR' : 'fr-FR';
            const dateFmt = { day: 'numeric', month: 'short', year: 'numeric' };
            const groupTitle = isPtBR
                ? `${displayBadge} — Todos os vazamentos`
                : `${displayBadge} — Tous les leaks`;

            GROUP_DATA[gid] = {
                badge: displayBadge,
                title: groupTitle,
                hex: color.hex,
                rgb: color.rgb,
                items: [],
            };

            let newestTs = 0;
            cards.forEach(c => {
                CARD_GROUP_MAP[c.id] = gid;
                const ts = c.createdAt
                    ? new Date(c.createdAt)
                    : (c.id && c.id.startsWith('cc_') ? new Date(parseInt(c.id.slice(3), 10)) : new Date());
                const tsMs = isNaN(ts.getTime()) ? 0 : ts.getTime();
                if (tsMs > newestTs) newestTs = tsMs;
                GROUP_DATA[gid].items.push({
                    type: c.mediaType === 'video' ? 'video' : 'image',
                    src: resolveSrc(c.src),
                    label: c.title || c.badge,
                    sub: c.eyebrow || (isPtBR ? 'Vazamento' : 'Leak'),
                    date: tsMs ? ts.toLocaleDateString(locale, dateFmt) : '',
                    sourceUrl: c.sourceUrl || '',
                    verificationStatus: c.verificationStatus || 'unverified',
                    _fromFirebase: true,
                    _ccId: c.id,
                });
            });

            // Meilleure cover : première image, sinon premier média.
            const coverCard = cards.find(c => c.src && c.mediaType !== 'video')
                           || cards.find(c => c.src)
                           || cards[0];
            const coverSrc = resolveSrc(coverCard && coverCard.src);
            const isVideoCover = !!coverCard && coverCard.mediaType === 'video' && !!coverSrc;
            const videoThumb = isVideoCover ? _getVideoThumb(coverSrc) : null;
            let coverImg;
            if (isVideoCover && !videoThumb) {
                coverImg = `<video src="${_groupEsc(coverSrc)}" class="group-card__image" preload="metadata" muted playsinline></video>`;
            } else if (coverSrc) {
                coverImg = `<img src="${_groupEsc(videoThumb || coverSrc)}" class="group-card__image" alt="${_groupEsc(displayBadge)}" loading="lazy"${videoThumb ? ' style="aspect-ratio:16/10;object-fit:cover"' : ''}>`;
            } else {
                coverImg = `<div class="group-card__image" style="display:flex;align-items:center;justify-content:center;background:#0d0d18;color:rgba(255,255,255,0.15);font-size:28px">📰</div>`;
            }

            const countLabel = isPtBR
                ? `${cards.length} ${cards.length === 1 ? 'vazamento' : 'vazamentos'}`
                : `${cards.length} leak${cards.length > 1 ? 's' : ''}`;
            const dateLabel = newestTs
                ? new Date(newestTs).toLocaleDateString(locale, dateFmt)
                : '';

            const wrapper = document.createElement('div');
            wrapper.innerHTML = `<article class="group-card" style="--cat-hex:${color.hex};--cat-rgb:${color.rgb}"
                data-date="${newestTs || ''}" data-auto-group="${_groupEsc(gid)}"
                onclick="openGroupDrawer('${_groupEsc(gid)}')">
                <div class="group-card__image-wrapper">
                    ${coverImg}
                    <div class="group-card__badge">${_groupEsc(displayBadge)}</div>
                    <div class="group-card__count-pill">${countLabel}</div>
                </div>
                <div class="group-card__content">
                    <div class="group-card__eyebrow">${isPtBR ? 'Vazamentos' : 'Leaks'}</div>
                    <div class="group-card__date">${dateLabel || (isPtBR ? 'Últimos vazamentos' : 'Derniers leaks')}</div>
                    <h2 class="group-card__title">${_groupEsc(groupTitle)}</h2>
                    <button class="group-card__open-btn">${isPtBR ? 'Ver todos os vazamentos →' : 'Voir tous les leaks →'}</button>
                </div>
                <div class="group-card__bar"></div>
            </article>`;
            const groupEl = wrapper.firstChild;
            grid.prepend(groupEl);
            groupEl.querySelectorAll('video.group-card__image').forEach(_replaceVideoWithThumb);

            // Retirer les cards individuelles désormais représentées par le groupe.
            cards.forEach(c => {
                const el = document.querySelector(`[data-cc-id="${c.id}"]`);
                if (el) el.remove();
            });
        });

        // Si le tiroir ouvert correspond à un groupe reconstruit, le rafraîchir.
        if (_activeGroupDrawerId) {
            if (GROUP_DATA[_activeGroupDrawerId]) openGroupDrawer(_activeGroupDrawerId);
            else closeGroupDrawer();
        }
    }

    function _syncGroupCards(fbCards) {
        const isPtBRGroup = /^pt-br$/i.test(document.documentElement.lang || '');
        const resolveSrc = src => (typeof _resolveLegacyMedia === 'function'
            ? _resolveLegacyMedia(src || '')
            : (src || ''));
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
                src: resolveSrc(card.src),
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
                    : `<video src="${isExternal ? item.src : videoSrc}" preload="metadata" muted playsinline class="group-drawer__item-img"${isExternal ? ' crossorigin="anonymous"' : ''}></video>`)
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
    
