        // Même source de données que le tableau `bulletins` de index.html.
        // Si tu ajoutes un nouveau numéro dans index.html, ajoute-le ici aussi.
        const bulletins = [
            { num: "001", img: "./001/img/img_fruit.png",          href: "./001/bulletin-001.html" },
            { num: "002", img: "./002/img/1th_img.png",            href: "./002/bulletin-002.html" },
            { num: "003", img: "./003/img/1th_img.png",            href: "./003/bulletin-003.html" },
            { num: "004", img: "./004/img/1th_img.png",            href: "./004/bulletin-004.html" },
            { num: "005", img: "./005/img/bloxyNews1.png",         href: "./005/bulletin-005.html" },
            { num: "006", img: "./006/img/Thumbnail1Woohoo.png",   href: "./006/bulletin-006.html" },
            { num: "007", img: "./007/img/IndraCover.png",         href: "./007/bulletin-007.html" },
            { num: "008", img: "./008/img/ZiolesAuraFarm.png",     href: "./008/bulletin-008.html" },
            { num: "009", img: "./009/img/duel.png",               href: "./009/bulletin-009.html" },
            { num: "010", img: "./010/img/RipVSRed.png",           href: "./010/bulletin-010.html" },
            { num: "011", img: "./011/img/bulletin011cover.png",   href: "./011/bulletin-011.html" },
            { num: "012", img: "./012/img/hack.png",               href: "./012/bulletin-012.html" },
            { num: "013", img: "./013/img/BrokenShip.png",         href: "./013/bulletin-013.html" },
            { num: "014", img: "./014/img/rocket.png",             href: "./014/bulletin-014.html" },
            { num: "015", img: "./015/img/darkblade.png",          href: "./015/bulletin-015.html" },
            { num: "016", img: "./016/img/kraken.png",             href: "./016/bulletin-016.html" },
            { num: "017", img: "./017/img/halloween.png",          href: "./017/bulletin-017.html" },
            { num: "018", img: "./018/img/MysteryMan.png",         href: "./018/bulletin-018.html" },
            { num: "019", img: "./019/img/Mygame.png",             href: "./019/bulletin-019.html" },
            { num: "020", img: "./020/img/bulletin_20.png",        href: "./020/bulletin-020.html" },
            { num: "021", img: "./021/img/SummerVacay.png",        href: "./021/bulletin-021.html" },
            { num: "022", img: "./022/img/SummerBanner.png",       href: "./022/bulletin-022.html" },
            { num: "023", img: "./023/img/INDRAATTACK.png",        href: "./023/bulletin-023.html" },
            { num: "024", img: "./024/img/ItsHere.png",            href: "./024/bulletin-024.html" },
            { num: "025", img: "./025/img/HalloweenBanner.png",   href: "./025/bulletin-025.html" },
            { num: "PVP 1", img: "./pvp1/img/PvpChanges.png",     href: "./pvp1/bulletin-pvp1.html" },
                    { num: "026", img: "./026/img/hero.jpg", href: "./026/bulletin-026.html", date: "2026-12-01" },
                    { num: "028", img: "./shared/background.png", href: "./028/bulletin-028.html", date: "2026-12-02" },
                    { num: "027", img: "./027/img/hero.jpg", href: "./027/bulletin-027.html", date: "2026-12-02" },
        ];
        const bulletinDates = {
            "001":"2025-03-20","002":"2025-03-27","003":"2025-04-03","004":"2025-04-10","005":"2025-05-09","006":"2025-05-15","007":"2025-05-23","008":"2025-05-30","009":"2025-06-05","010":"2025-06-13","011":"2025-06-20","012":"2025-06-20","013":"2025-07-04","014":"2025-07-11","015":"2025-07-19","016":"2025-07-25","017":"2025-10-16","018":"2025-12-01","019":"2026-02-08","020":"2026-07-02","021":"2026-07-09","022":"2026-07-17","023":"2026-07-23","024":"2026-07-31","025":"2026-10-18","PVP 1":"2026-08-07","026":"2026-12-01","028":"2026-12-02","027":"2026-12-02"
        };
        const specialNums = new Set(["012","017","019","023","025"]);
        bulletins.forEach(b => { b.date = bulletinDates[b.num]; b.year = b.date.slice(0,4); b.type = b.num === 'PVP 1' ? 'pvp' : specialNums.has(b.num) ? 'special' : 'bulletin'; });

            // ── SCROLL GLOW NAVBAR ──
            (function initNavbarScroll() {
                const header = document.querySelector('.site-header');
                if (!header) return;
                let ticking = false;
                const update = () => {
                    header.classList.toggle('is-scrolled', window.scrollY > 10);
                    ticking = false;
                };
                window.addEventListener('scroll', () => {
                    if (!ticking) { requestAnimationFrame(update); ticking = true; }
                }, { passive: true });
                update();
            })();

            // ── RESPECTER prefers-reduced-motion ──
            (function respectReducedMotion() {
                const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
                if (mq.matches) {
                    document.documentElement.style.setProperty('--anim-speed', '0s');
                    const style = document.createElement('style');
                    style.textContent = '.site-nav li { animation: none !important; opacity: 1 !important; }';
                    document.head.appendChild(style);
                }
            })();

        const grid  = document.getElementById('archiveGrid');
        const count = document.getElementById('archiveCount');
        const yearFilter = document.getElementById('archiveYearFilter');
        [...new Set(bulletins.map(b => b.year))].sort((a,b) => b.localeCompare(a)).forEach(year => yearFilter.insertAdjacentHTML('beforeend', `<option value="${year}">${year}</option>`));

        function render(list) {
            count.textContent = `${list.length} numéro${list.length !== 1 ? 's' : ''}`;
            if (list.length === 0) {
                grid.innerHTML = `<div class="archive-no-results">Aucun numéro ne correspond à cette recherche.</div>`;
                return;
            }
            const years = [...new Set(list.map(b => b.year))].sort((a,b) => b.localeCompare(a));
            grid.innerHTML = years.map(year => {
                const entries = list.filter(b => b.year === year).sort((a,b) => b.date.localeCompare(a.date));
                return `<section class="archive-year"><h2 class="archive-year__heading">${year}<span style="font:600 11px Inter,sans-serif;opacity:.55">${entries.length} édition${entries.length !== 1 ? 's' : ''}</span></h2><div class="archive-year__grid">${entries.map(b => `
                    <a class="archive-card" href="${b.href}" data-search="${b.num.toLowerCase()} ${b.year} ${b.type}">
                        <div class="archive-card__img-wrap"><img src="${b.img}" alt="Bulletin #${b.num}" loading="lazy" onerror="this.style.display='none'" decoding="async"></div>
                        <div class="archive-card__num">#${b.num}</div>
                        <div class="archive-card__meta"><span class="archive-card__year">${new Date(`${b.date}T12:00:00`).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})}</span><span class="archive-card__type">${b.type === 'pvp' ? 'PvP' : b.type === 'special' ? 'Spécial' : 'Bulletin'}</span></div>
                    </a>`).join('')}</div></section>`;
            }).join('');
        }

        function filterArchives() {
            const q = document.getElementById('archiveJump').value.trim().toLowerCase();
            const year = yearFilter.value, type = document.getElementById('archiveTypeFilter').value;
            render(bulletins.filter(b => (!q || `${b.num} ${b.year} ${b.type}`.toLowerCase().includes(q)) && (!year || b.year === year) && (!type || b.type === type)));
        }
        document.getElementById('archiveJump').addEventListener('input', filterArchives);
        yearFilter.addEventListener('change', filterArchives);
        document.getElementById('archiveTypeFilter').addEventListener('change', filterArchives);
        const initialQuery = new URLSearchParams(location.search).get('q');
        if (initialQuery) document.getElementById('archiveJump').value = initialQuery;
        render(bulletins); if (initialQuery) filterArchives();

        // Mode sombre
        const themeToggle = document.getElementById('themeToggle');
        function _applyThemeIcon() {
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            if (themeToggle) {
                themeToggle.textContent = isDark ? 'light_mode' : 'dark_mode';
                themeToggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
            }
        }
        _applyThemeIcon();
        if (themeToggle) {
            themeToggle.addEventListener('click', () => {
                const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                if (isDark) {
                    document.documentElement.removeAttribute('data-theme');
                    try { localStorage.setItem('bloxsite_theme', 'light'); } catch (e) {}
                } else {
                    document.documentElement.setAttribute('data-theme', 'dark');
                    try { localStorage.setItem('bloxsite_theme', 'dark'); } catch (e) {}
                }
                _applyThemeIcon();
            });
            themeToggle.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); themeToggle.click(); }
            });
        }

        // Menu mobile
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
    
