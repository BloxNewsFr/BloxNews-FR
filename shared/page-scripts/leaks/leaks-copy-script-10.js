    /* ════════════════════════════════════════════════════════════════
       STATISTIQUES DU SITE
       - Présence temps réel via .info/connected + nœud
         site_stats/presence/<sessionId> avec onDisconnect().remove()
       - Compteurs persistés dans site_stats/ (pageviews, visitors_today,
         visitors_daily, card_views)
       - Total commentaires & likes agrégés en direct depuis les refs
         comments / card_comments / update_comments
       - Popup admin (bouton dans Paramètres → Avancé)
    ════════════════════════════════════════════════════════════════ */
    (function _statsInit() {
        if (typeof FB_DB === 'undefined' || !FB_DB) return;

        const STORE = { online: [], popupOpen: false, counters: {}, daily: {}, aggComments: 0, aggLikes: 0, timers: [] };
        const REF_PRESENCE  = FB_DB.ref('site_stats/presence');
        const REF_STATS     = FB_DB.ref('site_stats');
        const STALE_MS      = 180000;

        function _statsEsc(s) { return (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
        function _statsNowKey() { return new Date().toISOString().slice(0,10); }

        function _statsSessionId() {
            let id = null;
            try { id = sessionStorage.getItem('blox_stats_sid'); } catch(e) {}
            if (!id) {
                id = Math.random().toString(36).slice(2,10) + Date.now().toString(36);
                try { sessionStorage.setItem('blox_stats_sid', id); } catch(e) {}
            }
            return id;
        }

        function _statsUser() {
            let u = null;
            try { u = window.currentUser || JSON.parse(localStorage.getItem('bloxbulletin_discord_user') || 'null'); } catch(e) {}
            return u;
        }
        function _statsUserName() {
            const u = _statsUser();
            return u && u.username ? u.username : 'invité';
        }
        function _statsAvatar() {
            const u = _statsUser();
            if (!u || !u.avatar) return '';
            return (u.avatar.indexOf('http') === 0) ? u.avatar
                : 'https://cdn.discordapp.com/avatars/' + (u.id || '') + '/' + u.avatar + '.webp?size=80';
        }

        /* ─── Présence temps réel ─────────────────────────────── */
        const MY_PRESENCE = FB_DB.ref('site_stats/presence/' + _statsSessionId());

        FB_DB.ref('.info/connected').on('value', snap => {
            if (snap.val() === true) {
                MY_PRESENCE.set({ u: _statsUserName(), a: _statsAvatar(), p: window.location.pathname + window.location.search, t: Date.now() });
                MY_PRESENCE.onDisconnect().remove();
            }
        });
        window.addEventListener('pagehide', () => { MY_PRESENCE.remove(); });
        window.addEventListener('pageshow', () => {
            MY_PRESENCE.set({ u: _statsUserName(), a: _statsAvatar(), p: window.location.pathname + window.location.search, t: Date.now() });
            MY_PRESENCE.onDisconnect().remove();
        });
        setInterval(() => { MY_PRESENCE.update({ t: Date.now(), u: _statsUserName(), a: _statsAvatar() }).catch(() => {}); }, 30000);

        /* ─── Compteurs persistés ─────────────────────────────── */
        function _statsBump(path, amount) {
            FB_DB.ref(path).transaction(v => (v || 0) + (amount || 1)).catch(() => {});
        }

        _statsBump('site_stats/pageviews', 1);
        const _vdToday = _statsNowKey();
        let _vdStored = null;
        try { _vdStored = localStorage.getItem('blox_stats_vd'); } catch(e) {}
        if (_vdStored !== _vdToday) {
            try { localStorage.setItem('blox_stats_vd', _vdToday); } catch(e) {}
            _statsBump('site_stats/visitors_today', 1);
            _statsBump('site_stats/visitors_daily/' + _vdToday, 1);
            _statsLogVisitor(_vdToday);
        }

        /* ─── Journal des visiteurs du jour ────────────────────── */
        function _statsVisitorKey() {
            const u = _statsUser();
            if (u && u.id) return 'd:' + u.id;
            return 's:' + _statsSessionId();
        }
        function _statsLogVisitor(day) {
            FB_DB.ref('site_stats/visitors_log/' + day + '/' + _statsVisitorKey())
                .set({ u: _statsUserName(), a: _statsAvatar(), t: Date.now() }).catch(() => {});
        }

        /* ─── Nettoyage des entrées présences orphelines ─────── */
        setInterval(() => {
            const cutoff = Date.now() - STALE_MS;
            REF_PRESENCE.once('value', snap => {
                snap.forEach(child => {
                    const v = child.val();
                    if (v && (v.t || 0) < cutoff) child.ref.remove();
                });
            });
        }, 120000);

        /* ─── Écoute en direct de la présence ────────────────── */
        REF_PRESENCE.on('value', snap => {
            const list = [];
            const cutoff = Date.now() - STALE_MS;
            snap.forEach(child => {
                const v = child.val();
                if (v && (v.t || 0) > cutoff) list.push(v);
            });
            STORE.online = list;
            if (STORE.popupOpen) _statsRenderOnline();
        });

        /* ─── Administration ──────────────────────────────────── */
        function _statsIsAdmin() {
            try {
                const u = JSON.parse(localStorage.getItem('bloxbulletin_discord_user') || 'null');
                // Admin ou modérateur having site stats access
                return !!u && (SETTINGS_ADMIN_IDS.includes(u.id) || (window.BloxModerator?.access?.isModerator));
            } catch(e) { return false; }
        }

        function openStats() {
            if (!_statsIsAdmin()) return;
            const ov = document.getElementById('statsOverlay');
            if (!ov || STORE.popupOpen) return;
            STORE.popupOpen = true;
            ov.setAttribute('aria-hidden', 'false');
            ov.classList.add('is-open');
            document.body.style.overflow = 'hidden';
            _statsRefreshCounters();
            _statsRefreshAggregates();
            _statsRefreshDaily();
            _statsRefreshCardRanking();
            _statsRefreshVisitors();
            _statsRenderOnline();
            STORE.timers.push(setInterval(_statsRefreshCounters, 5000));
            STORE.timers.push(setInterval(_statsRefreshAggregates, 5000));
            STORE.timers.push(setInterval(_statsRefreshDaily, 15000));
            STORE.timers.push(setInterval(_statsRefreshCardRanking, 15000));
            STORE.timers.push(setInterval(() => { if (STORE.popupOpen && _statsVisitorsOpen()) _statsRefreshVisitors(); }, 10000));
        }
        window.openStats = openStats;

        function closeStats(e) {
            const ov = document.getElementById('statsOverlay');
            if (!ov) return;
            if (e && e.target !== ov) return;
            STORE.popupOpen = false;
            ov.setAttribute('aria-hidden', 'true');
            ov.classList.remove('is-open');
            document.body.style.overflow = '';
            STORE.timers.forEach(t => clearInterval(t));
            STORE.timers = [];
        }
        window.closeStats = closeStats;

        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeStats(null); });

        /* ─── Compteurs ───────────────────────────────────────── */
        function _statsRefreshCounters() {
            REF_STATS.once('value', snap => {
                const v = snap.val() || {};
                const cv = v.card_views || {};
                const cards = Object.keys(cv).reduce((s, k) => s + ((cv[k] && cv[k].n) || cv[k] || 0), 0);
                STORE.counters = {
                    visitors_today: v.visitors_today || 0,
                    pageviews:      v.pageviews      || 0,
                    cards:          cards            || 0
                };
                if (STORE.popupOpen) _statsRenderCounters();
            });
        }

        /* ─── Agrégation commentaires / likes ────────────────── */
        function _statsRefreshAggregates() {
            const refs = [FB_DB.ref('comments'), FB_DB.ref('card_comments'), FB_DB.ref('update_comments')];
            let pending = refs.length, comments = 0, likes = 0, done = false;
            const finish = () => {
                if (done) return;
                done = true;
                STORE.aggComments = comments;
                STORE.aggLikes = likes;
                if (STORE.popupOpen) _statsRenderAggregates();
            };
            const walkComment = c => {
                if (!c || typeof c !== 'object') return;
                comments += 1;
                if (c.likes) likes += c.likes;
                const reps = Array.isArray(c.replies) ? c.replies : (c.replies ? Object.values(c.replies) : []);
                reps.forEach(r => { if (r && r.likes) likes += r.likes; });
            };
            const onVal = snap => {
                const val = snap.val();
                if (val) {
                    if (Array.isArray(val)) { val.forEach(walkComment); }
                    else if (typeof val === 'object') {
                        Object.keys(val).forEach(k => {
                            const v = val[k];
                            if (Array.isArray(v)) v.forEach(walkComment);
                            else walkComment(v);
                        });
                    }
                }
                if (--pending <= 0) finish();
            };
            refs.forEach(r => r.once('value', onVal, onVal));
            setTimeout(finish, 4000);
        }

        /* ─── Journal quotidien ───────────────────────────────── */
        function _statsRefreshDaily() {
            FB_DB.ref('site_stats/visitors_daily').once('value', snap => {
                STORE.daily = snap.val() || {};
                if (STORE.popupOpen) _statsRenderDaily();
            });
        }

        /* ─── Liste des visiteurs du jour ──────────────────────── */
        function _statsVisitorsOpen() {
            const box = document.getElementById('statsVisitors');
            return !!box && box.style.display !== 'none';
        }
        function _statsTime(t) {
            if (!t) return '';
            return new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        }
        function toggleStatsVisitors(e) {
            if (e) e.stopPropagation();
            const box = document.getElementById('statsVisitors');
            if (!box) return;
            const open = box.style.display === 'none';
            box.style.display = open ? 'block' : 'none';
            if (open) _statsRefreshVisitors();
        }
        window.toggleStatsVisitors = toggleStatsVisitors;

        function _statsRefreshVisitors() {
            const listEl = document.getElementById('statsVisitorsList');
            if (!listEl) return;
            FB_DB.ref('site_stats/visitors_log/' + _statsNowKey()).once('value', snap => {
                const raw = snap.val() || {};
                const list = Object.values(raw);
                const countEl = document.getElementById('statsVisitorsCount');
                if (countEl) countEl.textContent = list.length;
                list.sort((a, b) => (b.t || 0) - (a.t || 0));
                listEl.innerHTML = list.length
                    ? list.map(v => {
                        const av = v.a
                            ? `<img class="stats-visitor-avatar" src="${_statsEsc(v.a)}" alt="" onerror="this.remove()">`
                            : `<span class="stats-visitor-avatar stats-visitor-avatar--empty">${_statsEsc((v.u || '?').charAt(0).toUpperCase())}</span>`;
                        return `<div class="stats-visitor-item">${av}<span class="stats-visitor-name">${_statsEsc(v.u || 'invité')}</span><span class="stats-visitor-time">${_statsEsc(_statsTime(v.t))}</span></div>`;
                    }).join('')
                    : '<div class="stats-visitors-empty">Aucun visiteur enregistré aujourd&#39;hui</div>';
            });
        }

        /* ─── Vues des cards (leaks) ─────────────────────────── */
        function _statsCardKey(art) {
            const tagged = art.querySelector('[data-card-id]');
            if (tagged && tagged.dataset.cardId) return tagged.dataset.cardId;
            const oc = art.getAttribute('onclick') || '';
            const m = oc.match(/openGroupDrawer\(['"]([^'"]+)['"]\)/);
            if (m) return m[1];
            const titleEl = art.querySelector('.news-card__title, .group-card__title');
            if (titleEl) {
                const slug = titleEl.textContent.trim()
                    .toLowerCase()
                    .replace(/&/g, ' et ')
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-+|-+$/g, '');
                if (slug) return slug;
            }
            const sec = art.closest('section');
            const parent = sec || art.parentElement;
            const idx = Array.prototype.indexOf.call(parent.children, art);
            return (sec && sec.id ? sec.id : 'card') + '-' + idx;
        }

        function _statsTrackCard(art) {
            const key = _statsCardKey(art);
            if (!key) return;
            const titleEl = art.querySelector('.news-card__title, .group-card__title');
            const title = titleEl ? titleEl.textContent.trim() : key;
            FB_DB.ref('site_stats/card_views/' + key)
                .transaction(cur => (cur && cur.n ? { n: cur.n + 1, t: title } : { n: 1, t: title }))
                .catch(() => {});
        }

        document.addEventListener('click', e => {
            const t = e.target;
            if (!t || !t.closest) return;
            const art = t.closest('article.group-card, article.news-card');
            if (art) _statsTrackCard(art);
        }, true);

        function _statsRefreshCardRanking() {
            const listEl = document.getElementById('statsCardRanking');
            if (!listEl) return;
            FB_DB.ref('site_stats/card_views').once('value', snap => {
                const raw = snap.val() || {};
                const items = Object.keys(raw)
                    .map(k => ({ key: k, n: (raw[k] && raw[k].n) || raw[k] || 0, t: (raw[k] && raw[k].t) || k }))
                    .filter(x => x.n > 0)
                    .sort((a, b) => b.n - a.n)
                    .slice(0, 10);
                listEl.innerHTML = items.length
                    ? items.map((x, i) => `
                        <div class="stats-ranking-item">
                            <span class="stats-ranking-pos ${i < 3 ? 'stats-ranking-pos--top' : ''}">${i + 1}</span>
                            <span class="stats-ranking-name">${_statsEsc(x.t)}</span>
                            <span class="stats-ranking-count">${x.n.toLocaleString('fr-FR')} vue${x.n > 1 ? 's' : ''}</span>
                        </div>`).join('')
                    : '<div class="stats-ranking-empty">Aucune vue de card enregistrée</div>';
            });
        }

        /* ─── Rendu ───────────────────────────────────────────── */
        function _statsRenderOnline() {
            const countEl = document.getElementById('statsOnlineCount');
            const labelEl = document.getElementById('statsOnlineLabel');
            const usersEl = document.getElementById('statsOnlineUsers');
            if (!countEl || !usersEl) return;
            const n = STORE.online.length;
            countEl.textContent = n;
            if (labelEl) labelEl.textContent = n <= 1 ? 'personne sur le site' : 'personnes sur le site';
            const chips = STORE.online.slice(0, 24).map(p => {
                const av = p.a
                    ? `<img class="stats-user-avatar" src="${_statsEsc(p.a)}" alt="" onerror="this.remove()">`
                    : `<span class="stats-user-avatar stats-user-avatar--empty">${_statsEsc((p.u || '?').charAt(0).toUpperCase())}</span>`;
                return `<span class="stats-user-chip" title="${_statsEsc(p.p || '')}">${av}<span class="stats-user-name">${_statsEsc(p.u || 'invité')}</span></span>`;
            });
            usersEl.innerHTML = chips.length ? chips.join('') : '<span class="stats-online-empty">Aucun visiteur connecté…</span>';
        }

        function _statsRenderCounters() {
            const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v == null ? '—' : v.toLocaleString('fr-FR'); };
            set('statsVisitorsToday', STORE.counters.visitors_today);
            set('statsPageviews', STORE.counters.pageviews);
            set('statsCards', STORE.counters.cards);
        }

        function _statsRenderAggregates() {
            const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v == null ? '—' : v.toLocaleString('fr-FR'); };
            set('statsComments', STORE.aggComments);
            set('statsLikes', STORE.aggLikes);
        }

        function _statsRenderDaily() {
            const wrap = document.getElementById('statsDaily');
            if (!wrap) return;
            const days = [];
            for (let i = 6; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const key = d.toISOString().slice(0,10);
                days.push({ key, v: STORE.daily[key] || 0, label: i === 0 ? "auj." : key.slice(5) });
            }
            const max = Math.max(1, ...days.map(x => x.v));
            wrap.innerHTML = days.map(x => `
                <div class="stats-daily-bar" title="${x.key}">
                    <div class="stats-daily-bar-val">${x.v}</div>
                    <div class="stats-daily-bar-fill" style="height:${Math.round((x.v / max) * 100)}%"></div>
                    <div class="stats-daily-bar-day">${x.label}</div>
                </div>`).join('');
        }
    })();
    
