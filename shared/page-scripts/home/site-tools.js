    /* ════════════════════════════════════════════════════════════════
       STATISTIQUES DU SITE — index.html
       - Présence et événements transmis au Worker Cloudflare
       - Audience journalière calculée depuis les visiteurs uniques
         enregistrés dans site_stats/visitors_log
       - Ouvertures de bulletins enregistrées sur leur page de lecture
       - Total commentaires & likes agrégés depuis les refs partagées
       - Popup admin (bouton dans Paramètres → Avancé)
    ════════════════════════════════════════════════════════════════ */
    (function _statsInit() {
        if (typeof firebase === 'undefined') return;
        if (!window.FB_DB) {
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
            window.FB_DB = firebase.database();
        }
        const FB_DB = window.FB_DB;

        const STORE = { online: [], popupOpen: false, counters: {}, daily: {}, aggComments: 0, aggLikes: 0, timers: [] };
        const REF_PRESENCE  = FB_DB.ref('site_stats/presence');
        const STALE_MS      = 180000;

        function _statsEsc(s) { return (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
        function _statsDateKey(offsetDays = 0) {
            const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
            const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
            return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day) - offsetDays)).toISOString().slice(0, 10);
        }
        function _statsNowKey() { return _statsDateKey(); }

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
        const PRESENCE_SESSION_ID = _statsSessionId();
        const PRESENCE_RELAY = 'https://blox-update-relay.c9yz5m8pw6.workers.dev';
        function _statsSendPresence() {
            const payload = {
                action: 'statsPresence', sessionId: PRESENCE_SESSION_ID,
                presence: {
                    u: _statsUserName(), a: _statsAvatar(),
                    p: window.location.pathname + window.location.search, t: Date.now()
                }
            };
            return fetch(PRESENCE_RELAY, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).then(response => {
                if (!response.ok) throw new Error('HTTP ' + response.status);
            }).catch(error => console.warn('[Stats] Présence non enregistrée :', error));
        }

        FB_DB.ref('.info/connected').on('value', snap => {
            if (snap.val() === true) _statsSendPresence();
        });
        window.addEventListener('pageshow', () => { _statsSendPresence(); });
        setInterval(_statsSendPresence, 30000);

        /* ─── Compteurs persistés ─────────────────────────────── */
        /* Les visites et les lectures sont envoyées par shared/site-stats.js. */
        function _statsTrackBulletinView(num) {
            if (typeof num !== 'undefined' && num !== null && window.BloxStats) window.BloxStats.recordBulletinView(String(num));
        }
        window._statsTrackBulletinView = _statsTrackBulletinView;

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
            _statsRefreshAll();
            STORE.timers.push(setInterval(_statsRefreshCounters, 5000));
            STORE.timers.push(setInterval(_statsRefreshAggregates, 5000));
            STORE.timers.push(setInterval(_statsRefreshDaily, 15000));
            STORE.timers.push(setInterval(_statsRefreshRanking, 15000));
            STORE.timers.push(setInterval(_statsRefreshDiscordProfiles, 60000));
            STORE.timers.push(setInterval(() => { if (STORE.popupOpen && _statsVisitorsOpen()) _statsRefreshVisitors(); }, 10000));
            STORE.timers.push(setInterval(_statsRenderOnline, 30000));
        }
        window.openStats = openStats;

        function _statsRefreshAll() {
            _statsRefreshCounters();
            _statsRefreshAggregates();
            _statsRefreshDaily();
            _statsRefreshRanking();
            _statsRefreshVisitors();
            _statsRefreshDiscordProfiles();
            _statsRenderOnline();
        }
        window.statsRefreshNow = _statsRefreshAll;

        window.showStatsSection = function(name, button) {
            document.querySelectorAll('#statsOverlay .stats-section').forEach(section => { section.hidden = section.id !== 'stats' + name[0].toUpperCase() + name.slice(1); });
            document.querySelectorAll('#statsOverlay .stats-nav [role="tab"]').forEach(tab => tab.setAttribute('aria-selected', tab === button ? 'true' : 'false'));
        };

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
            Promise.all([
                FB_DB.ref('site_stats/pageviews').once('value'),
                FB_DB.ref('site_stats/bulletin_views').once('value')
            ]).then(([pageviewsSnap, bulletinViewsSnap]) => {
                const bv = bulletinViewsSnap.val() || {};
                const bulletins = Object.keys(bv).reduce((s, k) => s + (bv[k] || 0), 0);
                STORE.counters = {
                    visitors_today: STORE.counters.visitors_today || 0,
                    pageviews:      pageviewsSnap.val() || 0,
                    bulletins:      bulletins        || 0
                };
                if (STORE.popupOpen) _statsRenderCounters();
            }).catch(() => {});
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
            const keys = Array.from({ length: 7 }, (_, i) => _statsDateKey(6 - i));
            Promise.all([
                Promise.all(keys.map(key => FB_DB.ref('site_stats/visitors_log/' + key).once('value'))),
                FB_DB.ref('site_stats/visitors_daily').once('value')
            ]).then(([snaps, legacySnap]) => {
                const legacy = legacySnap.val() || {};
                STORE.daily = {};
                snaps.forEach((snap, i) => { STORE.daily[keys[i]] = snap.numChildren() || legacy[keys[i]] || 0; });
                STORE.counters.visitors_today = STORE.daily[_statsNowKey()] || 0;
                if (STORE.popupOpen) _statsRenderDaily();
                if (STORE.popupOpen) _statsRenderCounters();
            }).catch(() => {});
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

        function _statsRefreshDiscordProfiles() {
            if (window.BloxDiscordStats) window.BloxDiscordStats.load().catch(() => {});
        }

        /* ─── Classement des bulletins ─────────────────────────── */
        function _statsRefreshRanking() {
            const listEl = document.getElementById('statsRanking');
            if (!listEl) return;
            FB_DB.ref('site_stats/bulletin_views').once('value', snap => {
                const raw = snap.val() || {};
                const items = Object.keys(raw)
                    .map(k => ({ num: k, n: raw[k] || 0 }))
                    .filter(x => x.n > 0)
                    .sort((a, b) => b.n - a.n)
                    .slice(0, 10);
                listEl.innerHTML = items.length
                    ? items.map((x, i) => `
                        <div class="stats-ranking-item">
                            <span class="stats-ranking-pos ${i < 3 ? 'stats-ranking-pos--top' : ''}">${i + 1}</span>
                            <span class="stats-ranking-name">Bulletin #${_statsEsc(x.num)}</span>
                            <span class="stats-ranking-count">${x.n.toLocaleString('fr-FR')} vue${x.n > 1 ? 's' : ''}</span>
                        </div>`).join('')
                    : '<div class="stats-ranking-empty">Aucune visite de bulletin enregistrée</div>';
            });
        }

        /* ─── Rendu ───────────────────────────────────────────── */
        function _statsRenderOnline() {
            const countEl = document.getElementById('statsOnlineCount');
            const labelEl = document.getElementById('statsOnlineLabel');
            const usersEl = document.getElementById('statsOnlineUsers');
            if (!countEl || !usersEl) return;
            const cutoff = Date.now() - STALE_MS;
            STORE.online = STORE.online.filter(p => p && (p.t || 0) > cutoff);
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
            set('statsBulletins', STORE.counters.bulletins);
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
    
