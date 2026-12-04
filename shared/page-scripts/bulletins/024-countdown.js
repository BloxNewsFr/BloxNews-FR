        // Target: Friday, July 31, 2026 at 10:00 AM CEST (UTC+2) = 08:00 UTC
        const TARGET = new Date(Date.UTC(2026, 6, 31, 8, 0, 0));

        function pad(n) { return String(n).padStart(2, '0'); }

        let revealed = false;

        function revealBulletin() {
            if (revealed) return;
            revealed = true;
            const cdSection = document.getElementById('countdown-section');
            const bulletin  = document.getElementById('bulletin-content');
            cdSection.classList.add('hidden');
            setTimeout(() => {
                cdSection.style.display = 'none';
                bulletin.classList.add('visible');
            }, 650);
        }

        function updateCountdown() {
            const now = Date.now();
            const diff = TARGET.getTime() - now;
            if (diff <= 0) {
                revealBulletin();
                return;
            }
            const totalSec = Math.floor(diff / 1000);
            const d = Math.floor(totalSec / 86400);
            const h = Math.floor((totalSec % 86400) / 3600);
            const m = Math.floor((totalSec % 3600) / 60);
            const s = totalSec % 60;
            document.getElementById('days').textContent = pad(d);
            document.getElementById('hours').textContent = pad(h);
            document.getElementById('minutes').textContent = pad(m);
            document.getElementById('seconds').textContent = pad(s);
        }
        updateCountdown();
        const cdInterval = setInterval(() => {
            updateCountdown();
            if (revealed) clearInterval(cdInterval);
        }, 1000);

        // Floating particles
        (function() {
            const container = document.getElementById('bgParticles');
            for (let i = 0; i < 30; i++) {
                const p = document.createElement('div');
                p.className = 'bg-particle';
                p.style.left = Math.random() * 100 + '%';
                p.style.width = p.style.height = (2 + Math.random() * 4) + 'px';
                p.style.animationDuration = (8 + Math.random() * 12) + 's';
                p.style.animationDelay = (Math.random() * 10) + 's';
                p.style.background = ['rgba(255,218,0,0.5)', 'rgba(88,101,242,0.4)', 'rgba(0,0,0,0.15)'][Math.floor(Math.random() * 3)];
                container.appendChild(p);
            }
        })();

        // Mobile nav
        (function() {
            const menuBtn = document.getElementById('menuToggle');
            const mobileNav = document.getElementById('mobileNav');
            const backdrop = document.getElementById('mobileNavBackdrop');
            const closeBtn = document.getElementById('mobileNavClose');
            function open() {
                mobileNav.classList.add('is-open');
                backdrop.classList.add('is-open');
                mobileNav.setAttribute('aria-hidden', 'false');
                menuBtn.textContent = 'close';
                menuBtn.setAttribute('aria-expanded', 'true');
                document.body.style.overflow = 'hidden';
            }
            function close() {
                mobileNav.classList.remove('is-open');
                backdrop.classList.remove('is-open');
                mobileNav.setAttribute('aria-hidden', 'true');
                menuBtn.textContent = 'menu';
                menuBtn.setAttribute('aria-expanded', 'false');
                document.body.style.overflow = '';
            }
            menuBtn.addEventListener('click', () => mobileNav.classList.contains('is-open') ? close() : open());
            backdrop.addEventListener('click', close);
            closeBtn.addEventListener('click', close);
            document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
            mobileNav.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
        })();
    
