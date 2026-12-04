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

        // ── NAVBAR SCROLL TEXTE BLANC ──
        window.addEventListener('scroll', () => {
            const header = document.querySelector('.site-header');
            const darkZones = document.querySelectorAll('.blue-banner');
            let isOverDarkZone = false;
            const headerRect = header.getBoundingClientRect();
            darkZones.forEach(zone => {
                const rect = zone.getBoundingClientRect();
                if (rect.top < headerRect.bottom && rect.bottom > headerRect.top) isOverDarkZone = true;
            });
            header.classList.toggle('nav-light-text', isOverDarkZone);
        });

    function toggleDarkMode() {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('blox_dark_mode', document.body.classList.contains('dark-mode'));
        document.getElementById('darkModeToggle').textContent = document.body.classList.contains('dark-mode') ? 'light_mode' : 'dark_mode';
    }
    (function() {
        if (localStorage.getItem('blox_dark_mode') === 'true') {
            document.body.classList.add('dark-mode');
            var el = document.getElementById('darkModeToggle');
            if (el) el.textContent = 'light_mode';
        }
    })();

        // ── SEARCH ──
        let searchMatches = [];
        let searchCurrent = -1;
        function openSearch() {
            document.getElementById('searchOverlay').classList.add('is-active');
            const inp = document.getElementById('searchInput');
            inp.value = '';
            document.getElementById('searchStats').textContent = '';
            searchMatches = []; searchCurrent = -1;
            removeHighlights();
            setTimeout(() => inp.focus(), 200);
        }
        function closeSearch(keepHl) {
            document.getElementById('searchOverlay').classList.remove('is-active');
            if (!keepHl) removeHighlights();
            if (!keepHl) { searchMatches = []; searchCurrent = -1; }
        }
        function removeHighlights() {
            document.querySelectorAll('mark.search-hl').forEach(m => {
                const p = m.parentNode;
                p.replaceChild(document.createTextNode(m.textContent), m);
                p.normalize();
            });
        }
        function executeSearch() {
            const q = document.getElementById('searchInput').value.trim().toLowerCase();
            removeHighlights();
            searchMatches = []; searchCurrent = -1;
            document.getElementById('searchPrevBtn').disabled = true;
            document.getElementById('searchNextBtn').disabled = true;
            const stats = document.getElementById('searchStats');
            stats.textContent = '';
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
                stats.textContent = c + ' résultat' + (c > 1 ? 's' : '');
                document.getElementById('searchPrevBtn').disabled = false;
                document.getElementById('searchNextBtn').disabled = false;
                closeSearch(true);
            } else {
                stats.textContent = 'Aucun résultat';
            }
        }
        function nextMatch() {
            if (searchMatches.length === 0) return;
            searchMatches[searchCurrent]?.classList.remove('active');
            searchCurrent = (searchCurrent + 1) % searchMatches.length;
            searchMatches[searchCurrent].classList.add('active');
            searchMatches[searchCurrent].scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('searchStats').textContent = (searchCurrent+1) + '/' + searchMatches.length;
        }
        function prevMatch() {
            if (searchMatches.length === 0) return;
            searchMatches[searchCurrent]?.classList.remove('active');
            searchCurrent = (searchCurrent - 1 + searchMatches.length) % searchMatches.length;
            searchMatches[searchCurrent].classList.add('active');
            searchMatches[searchCurrent].scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('searchStats').textContent = (searchCurrent+1) + '/' + searchMatches.length;
        }
        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && document.getElementById('searchOverlay')?.classList.contains('is-active')) closeSearch();
        });

        // ── FROST EFFECT ──
        (function(){
            const c = document.getElementById('frost-ambient');
            if(!c) return;

            const v = document.createElement('div');
            v.className = 'frost-vignette';
            c.appendChild(v);

            const snowCount = 30;
            for(let i=0;i<snowCount;i++){
                const p = document.createElement('div');
                p.className = 'snow';
                const sw = 2 + Math.random() * 6;
                p.style.setProperty('--sw', sw + 'px');
                p.style.setProperty('--sx', Math.random() * 100 + '%');
                p.style.setProperty('--sdur', (6 + Math.random() * 10) + 's');
                p.style.setProperty('--sdelay', Math.random() * 12 + 's');
                p.style.setProperty('--sdrift', (-20 + Math.random() * 40) + 'px');
                c.appendChild(p);
            }

            const sparkleCount = 8;
            for(let i=0;i<sparkleCount;i++){
                const p = document.createElement('div');
                p.className = 'frost-sparkle';
                const ps = 3 + Math.random() * 6;
                p.style.setProperty('--psize', ps + 'px');
                p.style.setProperty('--px', Math.random() * 100 + '%');
                p.style.setProperty('--py', Math.random() * 100 + '%');
                p.style.setProperty('--pdur', (2 + Math.random() * 3) + 's');
                p.style.setProperty('--pdelay', Math.random() * 5 + 's');
                c.appendChild(p);
            }
        })();
    
