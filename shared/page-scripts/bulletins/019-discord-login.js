        const DISCORD_CLIENT_ID   = '1517793695573999646';
        const DISCORD_REDIRECT_URI = window.location.href.split('#')[0].split('?')[0];
        const DISCORD_SCOPE        = 'identify';
        const DISCORD_TOKEN_KEY    = 'bloxbulletin_discord_token';
        const DISCORD_USER_KEY     = 'bloxbulletin_discord_user';
        let searchMatches = []; let searchCurrent = -1;

        window.search = {
            open() {
                const overlay = document.getElementById('searchOverlay');
                if (!overlay) return;
                overlay.classList.add('is-active');
                const inp = document.getElementById('searchInput');
                if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 200); }
                const st = document.getElementById('searchStats');
                if (st) st.textContent = '';
                searchMatches = []; searchCurrent = -1;
                removeHighlights();
            },
            close(keepHl) {
                const overlay = document.getElementById('searchOverlay');
                if (overlay) overlay.classList.remove('is-active');
                if (!keepHl) removeHighlights();
                if (!keepHl) { searchMatches = []; searchCurrent = -1; }
            },
            exec() {
                const inp = document.getElementById('searchInput');
                if (!inp) return;
                const q = inp.value.trim().toLowerCase();
                removeHighlights();
                searchMatches = []; searchCurrent = -1;
                const prevBtn = document.getElementById('searchPrevBtn');
                const nextBtn = document.getElementById('searchNextBtn');
                if (prevBtn) prevBtn.disabled = true;
                if (nextBtn) nextBtn.disabled = true;
                const stats = document.getElementById('searchStats');
                if (stats) stats.textContent = '';
                if (!q) return;
                const root = document.querySelector('.main-content') || document.body;
                const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
                    acceptNode: n => {
                        const p = n.parentNode;
                        if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE') return NodeFilter.FILTER_REJECT;
                        if (p.closest('.search-overlay, .material-symbols-outlined, .mobile-menu-btn')) return NodeFilter.FILTER_REJECT;
                        return NodeFilter.FILTER_ACCEPT;
                    }
                });
                const nodes = []; let n;
                while (n = walker.nextNode()) nodes.push(n);
                nodes.forEach(textNode => {
                    const text = textNode.textContent;
                    const lower = text.toLowerCase();
                    let idx = lower.indexOf(q);
                    if (idx === -1) return;
                    const frag = document.createDocumentFragment();
                    let last = 0;
                    while (idx !== -1) {
                        if (idx > last) frag.appendChild(document.createTextNode(text.slice(last, idx)));
                        const mark = document.createElement('mark');
                        mark.className = 'search-hl';
                        mark.textContent = text.slice(idx, idx + q.length);
                        frag.appendChild(mark);
                        searchMatches.push(mark);
                        last = idx + q.length;
                        idx = lower.indexOf(q, last);
                    }
                    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
                    textNode.parentNode.replaceChild(frag, textNode);
                });
                const c = searchMatches.length;
                if (c > 0) {
                    searchCurrent = 0;
                    searchMatches[0].classList.add('active');
                    searchMatches[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
                    if (stats) stats.textContent = c + ' r\u00e9sultat' + (c > 1 ? 's' : '');
                    if (prevBtn) prevBtn.disabled = false;
                    if (nextBtn) nextBtn.disabled = false;
                    window.search.close(true);
                } else {
                    if (stats) stats.textContent = 'Aucun r\u00e9sultat';
                }
            },
            next() {
                if (searchMatches.length === 0) return;
                searchMatches[searchCurrent]?.classList.remove('active');
                searchCurrent = (searchCurrent + 1) % searchMatches.length;
                searchMatches[searchCurrent].classList.add('active');
                searchMatches[searchCurrent].scrollIntoView({ behavior: 'smooth', block: 'center' });
                const st = document.getElementById('searchStats');
                if (st) st.textContent = (searchCurrent+1) + '/' + searchMatches.length;
            },
            prev() {
                if (searchMatches.length === 0) return;
                searchMatches[searchCurrent]?.classList.remove('active');
                searchCurrent = (searchCurrent - 1 + searchMatches.length) % searchMatches.length;
                searchMatches[searchCurrent].classList.add('active');
                searchMatches[searchCurrent].scrollIntoView({ behavior: 'smooth', block: 'center' });
                const st = document.getElementById('searchStats');
                if (st) st.textContent = (searchCurrent+1) + '/' + searchMatches.length;
            }
        };
        function removeHighlights() {
            document.querySelectorAll('mark.search-hl').forEach(m => {
                const p = m.parentNode;
                if (p) { p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); }
            });
        }
        function openSearch() { window.search.open(); }
        function closeSearch(keepHl) { window.search.close(keepHl); }
        function executeSearch() { window.search.exec(); }
        function nextMatch() { window.search.next(); }
        function prevMatch() { window.search.prev(); }
        function _discordLogin() {
            const params = new URLSearchParams({
                client_id: DISCORD_CLIENT_ID, redirect_uri: DISCORD_REDIRECT_URI,
                response_type: 'token', scope: DISCORD_SCOPE,
            });
            window.location.href = 'https://discord.com/api/oauth2/authorize?' + params.toString();
        }

        document.addEventListener("DOMContentLoaded", () => {
                const menuBtn = document.getElementById('menuToggle');
    const mobileNav = document.getElementById('mobileNav');
    const mobileNavBackdrop = document.getElementById('mobileNavBackdrop');
    const mobileNavClose = document.getElementById('mobileNavClose');

    function openMobileNav() {
        mobileNav.classList.add('is-open');
        mobileNavBackdrop?.classList.add('is-open');
        mobileNav.setAttribute('aria-hidden', 'false');
        menuBtn.textContent = 'close';
        menuBtn.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
    }

    function closeMobileNav() {
        mobileNav.classList.remove('is-open');
        mobileNavBackdrop?.classList.remove('is-open');
        mobileNav.setAttribute('aria-hidden', 'true');
        menuBtn.textContent = 'menu';
        menuBtn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
    }

    if (menuBtn && mobileNav) {
        menuBtn.addEventListener('click', () => {
            mobileNav.classList.contains('is-open') ? closeMobileNav() : openMobileNav();
        });
        menuBtn.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); menuBtn.click(); }
        });
        mobileNavBackdrop?.addEventListener('click', closeMobileNav);
        mobileNavClose?.addEventListener('click', closeMobileNav);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMobileNav(); });
        mobileNav.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMobileNav));
    }
    });
    async function _discordFetchUser(token) {
        const res = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + token } });
        if (!res.ok) throw new Error('Token invalide');
        return res.json();
    }
    function _discordAvatarUrl(user) {
        if (user.avatar) return 'https://cdn.discordapp.com/avatars/' + user.id + '/' + user.avatar + '.webp?size=80';
        const idx = user.discriminator !== '0' ? parseInt(user.discriminator) % 5 : (parseInt(user.id) >> 22) % 6;
        return 'https://cdn.discordapp.com/embed/avatars/' + idx + '.png';
    }
    function _discordShowUser(user) {
        const avatarUrl = _discordAvatarUrl(user);
        const displayName = user.global_name || user.username;
        document.getElementById('discordLoginBtn').style.display = 'none';
        document.getElementById('discordSkeleton').classList.remove('is-visible');
        const pill = document.getElementById('discordUserPill');
        document.getElementById('discordAvatar').src = avatarUrl;
        document.getElementById('discordAvatar').onerror = function() { this.src = ''; };
        document.getElementById('discordUsername').textContent = displayName;
        pill.classList.add('is-visible');
        document.getElementById('discordDropdownAvatar').src = avatarUrl;
        document.getElementById('discordDropdownName').textContent = displayName;
        document.getElementById('discordDropdownTag').textContent = '@' + user.username;
        pill.onclick = function(e) { e.stopPropagation(); pill.classList.toggle('dropdown-open'); };
        document.addEventListener('click', function() { pill.classList.remove('dropdown-open'); });
    }
    function _discordLogout() {
        localStorage.removeItem(DISCORD_TOKEN_KEY);
        localStorage.removeItem(DISCORD_USER_KEY);
        document.getElementById('discordUserPill').classList.remove('is-visible', 'dropdown-open');
        document.getElementById('discordLoginBtn').style.display = '';
    }
    (async function() {
        var skeleton = document.getElementById('discordSkeleton');
        var loginBtn = document.getElementById('discordLoginBtn');
        var pill = document.getElementById('discordUserPill');
        var hash = window.location.hash;
        if (hash.includes('access_token=')) {
            var params = new URLSearchParams(hash.slice(1));
            var token = params.get('access_token');
            var expiresIn = parseInt(params.get('expires_in') || '604800');
            var expiresAt = Date.now() + expiresIn * 1000;
            history.replaceState(null, '', window.location.pathname + window.location.search);
            if (token) {
                skeleton.classList.add('is-visible');
                try {
                    var user = await _discordFetchUser(token);
                    localStorage.setItem(DISCORD_TOKEN_KEY, JSON.stringify({ token: token, expiresAt: expiresAt }));
                    try { sessionStorage.setItem('blox_stats_discord_login_event', Date.now() + '_' + Math.random().toString(36).slice(2, 12)); } catch (_) {}
                    localStorage.setItem(DISCORD_USER_KEY, JSON.stringify(user));
                    _discordShowUser(user);
                } catch(e) { skeleton.classList.remove('is-visible'); loginBtn.style.display = ''; }
                return;
            }
        }
        try {
            var stored = JSON.parse(localStorage.getItem(DISCORD_TOKEN_KEY) || 'null');
            var cachedUser = JSON.parse(localStorage.getItem(DISCORD_USER_KEY) || 'null');
            if (cachedUser) {
                _discordShowUser(cachedUser);
                if (stored && stored.expiresAt > Date.now()) {
                    try {
                        var freshUser = await _discordFetchUser(stored.token);
                        localStorage.setItem(DISCORD_USER_KEY, JSON.stringify(freshUser));
                        _discordShowUser(freshUser);
                    } catch(e) {}
                }
                return;
            }
        } catch(e) {}
        loginBtn.style.display = '';
    })();
    
