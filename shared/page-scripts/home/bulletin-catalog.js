        const bulletins = [
            { num: "001", img: "./001/img/img_fruit.png",          href: "./001/bulletin-001.html", date: "2025-03-20" },
            { num: "002", img: "./002/img/1th_img.png",            href: "./002/bulletin-002.html", date: "2025-03-27" },
            { num: "003", img: "./003/img/1th_img.png",            href: "./003/bulletin-003.html", date: "2025-04-03" },
            { num: "004", img: "./004/img/1th_img.png",            href: "./004/bulletin-004.html", date: "2025-04-10" },
            { num: "005", img: "./005/img/bloxyNews1.png",         href: "./005/bulletin-005.html", date: "2025-05-09" },
            { num: "006", img: "./006/img/Thumbnail1Woohoo.png",   href: "./006/bulletin-006.html", date: "2025-05-15" },
            { num: "007", img: "./007/img/IndraCover.png",         href: "./007/bulletin-007.html", date: "2025-05-23" },
            { num: "008", img: "./008/img/ZiolesAuraFarm.png",     href: "./008/bulletin-008.html", date: "2025-05-30" },
            { num: "009", img: "./009/img/duel.png",               href: "./009/bulletin-009.html", date: "2025-06-05" },
            { num: "010", img: "./010/img/RipVSRed.png",           href: "./010/bulletin-010.html", date: "2025-06-13" },
            { num: "011", img: "./011/img/bulletin011cover.png",   href: "./011/bulletin-011.html", date: "2025-06-20" },
            { num: "012", img: "./012/img/hack.png",               href: "./012/bulletin-012.html", date: "2025-06-20" },
            { num: "013", img: "./013/img/BrokenShip.png",         href: "./013/bulletin-013.html", date: "2025-07-04" },
            { num: "014", img: "./014/img/rocket.png",             href: "./014/bulletin-014.html", date: "2025-07-11" },
            { num: "015", img: "./015/img/darkblade.png",          href: "./015/bulletin-015.html", date: "2025-07-19" },
            { num: "016", img: "./016/img/kraken.png",             href: "./016/bulletin-016.html", date: "2025-07-25" },
            { num: "017", img: "./017/img/halloween.png",          href: "./017/bulletin-017.html", date: "2025-10-16" },
            { num: "018", img: "./018/img/MysteryMan.png",         href: "./018/bulletin-018.html", date: "2025-12-01" },
            { num: "019", img: "./019/img/Mygame.png",             href: "./019/bulletin-019.html", date: "2026-02-08" },
            { num: "020", img: "./020/img/bulletin_20.png",        href: "./020/bulletin-020.html", date: "2026-07-02" },
            { num: "021", img: "./021/img/SummerVacay.png",        href: "./021/bulletin-021.html", date: "2026-07-09" },
            { num: "022", img: "./022/img/SummerBanner.png",       href: "./022/bulletin-022.html", date: "2026-07-17" },
            { num: "023", img: "./023/img/INDRAATTACK.png",        href: "./023/bulletin-023.html", date: "2026-07-23" },
            { num: "024", img: "./024/img/ItsHere.png",            href: "./024/bulletin-024.html", date: "2026-07-31" },
            { num: "PVP 1", img: "./pvp1/img/PvpChanges.png",        href: "./pvp1/bulletin-pvp1.html", date: "2026-08-07" },
            { num: "025", img: "./025/img/HalloweenBanner.png",      href: "./025/bulletin-025.html", date: "2026-10-18" },
                { num: "026", img: "./026/img/hero.jpg", href: "./026/bulletin-026.html", date: "2026-12-01" },
                { num: "027", img: "./027/img/hero.jpg", href: "./027/bulletin-027.html", date: "2026-12-08" },
                    { num: "028", img: "./028/img/hero.jpg", href: "./028/bulletin-028.html", date: "2026-12-16T01:20:00" },
        ];
        let NEW_DAYS = parseInt(localStorage.getItem('bloxnews_new_days') || '7', 10); // Badge "Nouveau" visible pendant N jours après publication
        function isRecentBulletin(b) {
            if (!b.date) return false;
            const diff = Date.now() - new Date(b.date).getTime();
            return diff >= 0 && diff < NEW_DAYS * 24 * 60 * 60 * 1000;
        }
        const isPtBRHome = /^pt-br$/i.test(document.documentElement.lang || '');
        function relativeTime(dateStr) {
            if (!dateStr) return "";
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            const diff = Date.now() - d.getTime();
            const s = Math.floor(diff / 1000);
            if (s < 60) return isPtBRHome ? 'agora mesmo' : "à l'instant";
            const m = Math.floor(s / 60);
            if (m < 60) return isPtBRHome ? `há ${m} min` : `il y a ${m}min`;
            const h = Math.floor(m / 60);
            if (h < 24) return isPtBRHome ? `há ${h} h` : `il y a ${h}h`;
            const j = Math.floor(h / 24);
            if (j < 30) return isPtBRHome ? `há ${j} d` : `il y a ${j}j`;
            return d.toLocaleDateString(isPtBRHome ? 'pt-BR' : 'fr-FR', { day: 'numeric', month: 'short' });
        }
        function publicationLabel(dateStr) {
            if (!dateStr) return '';
            // Date seule : on garde l'affichage relatif existant.
            if (!dateStr.includes('T')) return relativeTime(dateStr);
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            const locale = isPtBRHome ? 'pt-BR' : 'fr-FR';
            const day = d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
            const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
            return `${day} · ${time}`;
        }
        let PER_PAGE = parseInt(localStorage.getItem('bloxnews_per_page') || '6', 10);
        let currentPage = 1;
        // ── État recherche filtre ──────────────────────────────────────
        let _searchActive = false;   // mode filtre actif
        let _searchQuery  = '';      // requête en cours
        let _filteredList = null;    // null = pas de filtre, array = filtrés
        // ── Ordre d'affichage ──────────────────────────────────────────
        let _sortNewest = localStorage.getItem('bloxnews_sort_newest') !== '0';
        function _activeList() {
            let list = _filteredList ?? bulletins;
            if (_sortNewest) list = [...list].reverse();
            return list;
        }
        function _totalPages()   { return Math.max(1, Math.ceil(_activeList().length / PER_PAGE)); }
        
        // BADGES DES BULLETINS :
        // - status: "" enlève le badge rouge "Nouveau" automatique.
        // - status: "HACK" met un badge personnalisé.
        // - supprime la ligne du bulletin pour laisser le badge "Nouveau" automatique.
        const specialCards = {
            "012": { className: "glitch-card", badge: "#012", status: "HACK", eyebrow: "Terminal compromis", title: "BULLETIN #012", button: "Accéder au terminal" },
            //"015": { className: "fire-card", badge: "#015", status: "", eyebrow: "The Blox Bulletin", title: "BULLETIN #015", button: "Lire maintenant →" },
            //"016": { className: "water-card", badge: "#016", status: null, eyebrow: "The Blox Bulletin", title: "BULLETIN #016", button: "Lire maintenant →" },
            "017": { className: "halloween-card", badge: "#017", status: "HALLOWEEN", eyebrow: "Halloween Event", title: "BULLETIN #017", button: "Ouvrir la porte" },
            //"018": { className: "ice-card", badge: "#018", status: null, eyebrow: "The Blox Bulletin", title: "BULLETIN #018", button: "Lire maintenant →" },
            "019": { className: "valentine-card", badge: "#019", status: "SAINT-VALENTIN", eyebrow: "Saint-Valentin", title: "BULLETIN #019", button: "Lire la lettre" },
            "020": { status: "" },
            "021": { status: "" },
            "023": { className: "glitch-card", badge: "#023", status: "HACK", eyebrow: "Terminal compromis", title: "BULLETIN #023", button: "Accéder au terminal" },
            "PVP 1": { badge: "PVP 1", eyebrow: "The Balance Blog", title: "Summer PvP Patch 001", button: "Lire le patch →" },
            "025": { className: "halloween-card", badge: "#025", status: "HALLOWEEN", eyebrow: "Halloween Event", title: "BULLETIN #025", button: "Ouvrir la porte" },
            "028": { className: "noel-card", badge: "#028", status: "NOËL", eyebrow: "Édition de Noël", title: "BULLETIN #028", button: "Ouvrir les cadeaux" },
        };

        // ════════════════════════════════════════════════════════
        //  ENGINE 015 — EMERALD PLASMA FIRE (canvas, 60fps)
        // ════════════════════════════════════════════════════════
        let _fireEngines = [];

        class GreenFlameEngine {
            constructor(canvas) {
                this.canvas = canvas;
                this.ctx    = canvas.getContext('2d', { alpha: true });
                this.running = false;
                this.hovering = false;
                this.raf  = null;
                this.time = 0;
                this.pts  = [];
                this.resize();
                this.init();
                this._onEnter = () => { this.hovering = true; };
                this._onLeave = () => { this.hovering = false; };
                const card = canvas.closest('.news-card');
                if (card) {
                    card.addEventListener('mouseenter', this._onEnter);
                    card.addEventListener('mouseleave', this._onLeave);
                }
                this._obs = new IntersectionObserver(([e]) => {
                    e.isIntersecting ? this.start() : this.stop();
                }, { threshold: 0.05 });
                this._obs.observe(canvas.parentElement || canvas);
            }
            resize() {
                const p   = this.canvas.parentElement;
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const w   = p ? p.clientWidth  : 360;
                const h   = p ? p.clientHeight : 480;
                if (w < 1 || h < 1) return;
                this.w = w; this.h = h; this.dpr = dpr;
                this.canvas.width  = w * dpr;
                this.canvas.height = h * dpr;
                this.canvas.style.width  = w + 'px';
                this.canvas.style.height = h + 'px';
            }
            gauss() {
                let u,v;
                do { u = Math.random(); } while (!u);
                do { v = Math.random(); } while (!v);
                return Math.sqrt(-2*Math.log(u)) * Math.cos(6.283*v);
            }
            genPt(life) {
                return {
                    life,
                    sx:  Math.max(0.02, Math.min(0.98, 0.5 + this.gauss() * 0.22)),
                    spd: 0.1  + Math.random() * 0.3,
                    wp:  Math.random() * 6.28,
                    wf:  1.2  + Math.random() * 2.8,
                    wa:  0.003 + Math.random() * 0.014,
                    sz:  2.5  + Math.random() * 5.5,
                    al:  0.6  + Math.random() * 0.4,
                };
            }
            init() {
                this.pts = [];
                for (let i = 0; i < 320; i++) this.pts.push(this.genPt(Math.random()));
            }
            start() {
                if (this.running) return;
                this.running = true;
                this.resize();
                this._loop();
            }
            stop() {
                this.running = false;
                if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
            }
            destroy() {
                this.stop();
                this._obs.disconnect();
                const card = this.canvas.closest('.news-card');
                if (card) {
                    card.removeEventListener('mouseenter', this._onEnter);
                    card.removeEventListener('mouseleave', this._onLeave);
                }
                this.pts = [];
            }
            _loop() {
                if (!this.running) return;
                if (this.w < 1) { this.raf = requestAnimationFrame(() => this._loop()); return; }
                this.time += this.hovering ? 0.022 : 0.016;
                this._update();
                this._draw();
                this.raf = requestAnimationFrame(() => this._loop());
            }
            _update() {
                const sp = this.hovering ? 1.55 : 1;
                for (const p of this.pts) {
                    p.life += 0.0065 * p.spd * sp;
                    if (p.life >= 1) { Object.assign(p, this.genPt(0)); p.life = 0; }
                }
            }
            _draw() {
                const { ctx, w, h, dpr, time } = this;
                ctx.setTransform(1,0,0,1,0,0);
                ctx.clearRect(0, 0, w*dpr, h*dpr);
                ctx.scale(dpr, dpr);

                // Layer 0 — ambient base glow
                const bg = ctx.createRadialGradient(w*.5, h, 0, w*.5, h, h*.72);
                bg.addColorStop(0,   'rgba(0,200,60,0.18)');
                bg.addColorStop(0.45,'rgba(0,160,20,0.08)');
                bg.addColorStop(1,   'rgba(0,100,0,0)');
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, w, h);

                for (const p of this.pts) this._drawPt(p, time);
            }
            _drawPt(p, time) {
                const { ctx, w, h } = this;
                const vy    = p.life * 0.58;
                const y     = h * (1 - vy);
                const drift = (0.5 - p.sx) * p.life * 0.38;
                const wob   = Math.sin(p.life * time * p.wf + p.wp) * p.wa;
                const x     = Math.max(0.01, Math.min(0.99, p.sx + drift + wob)) * w;
                const sz    = p.sz * (1 + p.life * 0.7);
                const al    = Math.sin(p.life * Math.PI) * p.al;
                const v     = p.life;
                let r, g, b;
                if      (v < 0.15) { const t=v/.15;     r=255; g=200+55*t;    b=130+110*t; }
                else if (v < 0.42) { const t=(v-.15)/.27;r=255-80*t;g=255;    b=220-140*t; }
                else if (v < 0.70) { const t=(v-.42)/.28;r=175-150*t;g=255;   b=80-60*t;   }
                else               { const t=(v-.70)/.30;r=25*(1-t);  g=120*(1-t);b=20*(1-t); }
                const gr = ctx.createRadialGradient(x, y, 0, x, y, sz);
                gr.addColorStop(0,   `rgba(${r|0},${g|0},${b|0},${al.toFixed(3)})`);
                gr.addColorStop(0.48,`rgba(${(r*.65)|0},${(g*.65)|0},${(b*.65)|0},${(al*.35).toFixed(3)})`);
                gr.addColorStop(1,   'rgba(0,200,0,0)');
                ctx.fillStyle = gr;
                ctx.fillRect(x-sz, y-sz, sz*2, sz*2);
            }
        }

        // ════════════════════════════════════════════════════════
        //  ENGINE 016 — LIQUID TIDE (dual canvas: fluid + bubbles)
        // ════════════════════════════════════════════════════════
        let _waterEngines = [];

        class LiquidTideEngine {
            constructor(fluidCanvas, bubbleCanvas) {
                this.fc  = fluidCanvas;
                this.bc  = bubbleCanvas;
                this.fctx = fluidCanvas.getContext('2d',  { alpha: true });
                this.bctx = bubbleCanvas.getContext('2d', { alpha: true });
                this.running  = false;
                this.hovering = false;
                this.raf = null;
                this.t   = 0;
                this.bubbles = [];
                this.waves   = [];
                this.resize();
                this._initWaves();
                this._initBubbles();
                const card = fluidCanvas.closest('.news-card');
                this._card = card;
                this._onEnter = () => { this.hovering = true; };
                this._onLeave = () => { this.hovering = false; };
                if (card) {
                    card.addEventListener('mouseenter', this._onEnter);
                    card.addEventListener('mouseleave', this._onLeave);
                }
                this._obs = new IntersectionObserver(([e]) => {
                    e.isIntersecting ? this.start() : this.stop();
                }, { threshold: 0.05 });
                this._obs.observe(fluidCanvas.parentElement || fluidCanvas);
            }
            resize() {
                const p   = this.fc.parentElement;
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const w   = p ? p.clientWidth  : 360;
                const h   = p ? p.clientHeight : 480;
                if (w < 1 || h < 1) return;
                this.w = w; this.h = h; this.dpr = dpr;
                for (const cv of [this.fc, this.bc]) {
                    cv.width  = w * dpr; cv.height = h * dpr;
                    cv.style.width = w+'px'; cv.style.height = h+'px';
                }
            }
            _initWaves() {
                this.waves = Array.from({length:6}, (_, i) => ({
                    amp:   12  + i*4,
                    freq:  0.008 + i*0.002,
                    speed: 0.012 + i*0.004,
                    phase: Math.random()*6.28,
                    alpha: 0.04 + i*0.012,
                }));
            }
            _initBubbles() {
                const { w, h } = this;
                this.bubbles = Array.from({length:12}, () => {
                    const r = 3 + Math.random()*8;
                    return {
                        x: Math.random()*(w||360), y: Math.random()*(h||480),
                        r, vx: (Math.random()-.5)*1.1, vy: (Math.random()-.5)*1.1-.3,
                        opacity: 0.35 + Math.random()*0.5,
                    };
                });
            }
            start() {
                if (this.running) return;
                this.running = true;
                this.resize();
                this._loop();
            }
            stop() {
                this.running = false;
                if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
            }
            destroy() {
                this.stop();
                this._obs.disconnect();
            }
            _loop() {
                if (!this.running) return;
                const sp = this.hovering ? 1.55 : 1;
                this.t += 0.016 * sp;
                this._drawFluid();
                this._drawBubbles(sp);
                this.raf = requestAnimationFrame(() => this._loop());
            }
            _drawFluid() {
                const { fctx:ctx, w, h, dpr, t, waves } = this;
                ctx.setTransform(1,0,0,1,0,0);
                ctx.clearRect(0, 0, w*dpr, h*dpr);
                ctx.scale(dpr, dpr);
                ctx.globalCompositeOperation = 'lighter';
                for (const wv of waves) {
                    ctx.beginPath();
                    ctx.moveTo(0, h*.5);
                    for (let x = 0; x <= w; x += 3) {
                        const y = h*.5 + Math.sin(x*wv.freq + t*wv.speed + wv.phase)*wv.amp
                                       + Math.sin(x*wv.freq*.7 + t*wv.speed*1.3)*wv.amp*.4;
                        ctx.lineTo(x, y);
                    }
                    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
                    const gr = ctx.createLinearGradient(0, h*.3, 0, h);
                    gr.addColorStop(0, `rgba(0,180,255,${wv.alpha*1.5})`);
                    gr.addColorStop(.5,`rgba(0,140,220,${wv.alpha})`);
                    gr.addColorStop(1, `rgba(0,80,160,0)`);
                    ctx.fillStyle = gr;
                    ctx.fill();
                }
                // caustic shimmer
                const sh = ctx.createRadialGradient(w*.45+Math.sin(t*.4)*w*.12, h*.35+Math.cos(t*.28)*h*.08,
                                                     0, w*.45, h*.35, w*.35);
                sh.addColorStop(0,   'rgba(140,220,255,0.12)');
                sh.addColorStop(0.5, 'rgba(80,180,255,0.04)');
                sh.addColorStop(1,   'rgba(0,100,200,0)');
                ctx.fillStyle = sh;
                ctx.fillRect(0, 0, w, h);
                ctx.globalCompositeOperation = 'source-over';
            }
            _drawBubbles(sp) {
                const { bctx:ctx, w, h, dpr, bubbles } = this;
                ctx.setTransform(1,0,0,1,0,0);
                ctx.clearRect(0, 0, w*dpr, h*dpr);
                ctx.scale(dpr, dpr);
                for (const b of bubbles) {
                    b.x += b.vx * sp; b.y += b.vy * sp;
                    if (b.x - b.r < 0)  { b.x = b.r;   b.vx *= -.92; }
                    if (b.x + b.r > w)  { b.x = w-b.r; b.vx *= -.92; }
                    if (b.y - b.r < 0)  { b.y = b.r;   b.vy *= -.92; }
                    if (b.y + b.r > h)  { b.y = h-b.r; b.vy *= -.92; }
                    const spd = Math.hypot(b.vx, b.vy);
                    if (spd < 0.35) { b.vx *= 1.04; b.vy *= 1.04; }
                    if (spd > 2.2)  { b.vx *= 0.92; b.vy *= 0.92; }
                    const gr = ctx.createRadialGradient(b.x-b.r*.32, b.y-b.r*.32, 0, b.x, b.y, b.r);
                    gr.addColorStop(0,   `rgba(255,255,255,${b.opacity*.9})`);
                    gr.addColorStop(.18, `rgba(180,235,255,${b.opacity*.55})`);
                    gr.addColorStop(.55, `rgba(60,175,255,${b.opacity*.22})`);
                    gr.addColorStop(1,   `rgba(0,140,230,0)`);
                    ctx.beginPath();
                    ctx.arc(b.x, b.y, b.r, 0, 6.283);
                    ctx.fillStyle = gr;
                    ctx.fill();
                    ctx.strokeStyle = `rgba(160,225,255,${b.opacity*.42})`;
                    ctx.lineWidth = 0.8;
                    ctx.stroke();
                }
            }
        }

        // ════════════════════════════════════════════════════════
        //  ENGINE 018 — CRYSTAL FROST (canvas: DLA-style dendrites)
        // ════════════════════════════════════════════════════════
        let _iceEngines = [];

        class CrystalFrostEngine {
            constructor(canvas) {
                this.canvas = canvas;
                this.ctx    = canvas.getContext('2d', { alpha: true });
                this.running  = false;
                this.raf      = null;
                this.phase    = 'grow';   // grow → hold → melt → gap
                this.phaseT   = 0;
                this.GROW_DUR = 3.8;
                this.HOLD_DUR = 2.2;
                this.MELT_DUR = 2.8;
                this.GAP_DUR  = 1.0;
                this.branches = [];
                this.alpha    = 0;
                this.resize();
                this._seed();
                this._obs = new IntersectionObserver(([e]) => {
                    e.isIntersecting ? this.start() : this.stop();
                }, { threshold: 0.05 });
                this._obs.observe(canvas.parentElement || canvas);
            }
            resize() {
                const p   = this.canvas.parentElement;
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const w   = p ? p.clientWidth  : 360;
                const h   = p ? p.clientHeight : 220;
                if (w < 1 || h < 1) return;
                this.w = w; this.h = h; this.dpr = dpr;
                this.canvas.width  = w * dpr;
                this.canvas.height = h * dpr;
                this.canvas.style.width  = w + 'px';
                this.canvas.style.height = h + 'px';
            }
            _seed() {
                // Crystal dendrites grow from edges inward
                this.branches = [];
                const { w, h } = this;
                const origins = [
                    // top edge
                    ...[.08,.18,.3,.42,.54,.65,.78,.9].map(f => ({ x:f*w, y:0,  dx:0,  dy:1  })),
                    // left edge
                    ...[.12,.3,.5,.72,.9].map(f => ({ x:0,   y:f*h, dx:1,  dy:0  })),
                    // right edge
                    ...[.15,.38,.58,.8].map(f  => ({ x:w,   y:f*h, dx:-1, dy:0  })),
                    // corners
                    { x:0,y:0,dx:.7,dy:.7 }, { x:w,y:0,dx:-.7,dy:.7 },
                ];
                for (const o of origins) {
                    const angle = Math.atan2(o.dy, o.dx) + (Math.random()-.5)*.3;
                    this.branches.push({
                        x0: o.x, y0: o.y, len: 0,
                        maxLen: 20 + Math.random() * (w*.35),
                        angle, speed: 1.2 + Math.random()*1.4,
                        width: 0.4 + Math.random()*.9,
                        children: [], childSpawned: false,
                        opacity: 0.55 + Math.random()*.45,
                    });
                }
            }
            start() {
                if (this.running) return;
                this.running = true;
                this.resize();
                this._loop();
            }
            stop() {
                this.running = false;
                if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
            }
            destroy() {
                this.stop();
                this._obs.disconnect();
            }
            _loop() {
                if (!this.running) return;
                const dt = 0.016;
                this.phaseT += dt;
                switch (this.phase) {
                    case 'grow':
                        this._growBranches(dt);
                        if (this.phaseT >= this.GROW_DUR) { this.phase = 'hold'; this.phaseT = 0; }
                        this.alpha = Math.min(1, this.phaseT / this.GROW_DUR * 1.2);
                        break;
                    case 'hold':
                        this.alpha = 1;
                        if (this.phaseT >= this.HOLD_DUR) { this.phase = 'melt'; this.phaseT = 0; }
                        break;
                    case 'melt':
                        this.alpha = Math.max(0, 1 - this.phaseT / this.MELT_DUR);
                        if (this.phaseT >= this.MELT_DUR) { this.phase = 'gap'; this.phaseT = 0; }
                        break;
                    case 'gap':
                        this.alpha = 0;
                        if (this.phaseT >= this.GAP_DUR) { this.phase = 'grow'; this.phaseT = 0; this._seed(); }
                        break;
                }
                this._draw();
                this.raf = requestAnimationFrame(() => this._loop());
            }
            _growBranches(dt) {
                const newChildren = [];
                for (const br of this.branches) {
                    if (br.len < br.maxLen) {
                        br.len += br.speed;
                        // Spawn 1-2 child branches at random points
                        if (!br.childSpawned && br.len > br.maxLen * .35) {
                            br.childSpawned = true;
                            const count = 1 + (Math.random() > .55 ? 1 : 0);
                            for (let c = 0; c < count; c++) {
                                const t     = .3 + Math.random()*.5;
                                const ang   = br.angle + (Math.random()>.5?1:-1)*(Math.PI/6 + Math.random()*Math.PI/8);
                                const cx    = br.x0 + Math.cos(br.angle)*br.maxLen*t;
                                const cy    = br.y0 + Math.sin(br.angle)*br.maxLen*t;
                                newChildren.push({
                                    x0: cx, y0: cy, len: 0,
                                    maxLen: 8 + Math.random()*br.maxLen*.45,
                                    angle: ang, speed: br.speed*.8,
                                    width: br.width*.65,
                                    children: [], childSpawned: true,
                                    opacity: br.opacity*.8,
                                });
                            }
                        }
                    }
                }
                this.branches.push(...newChildren);
            }
            _draw() {
                const { ctx, w, h, dpr, branches, alpha } = this;
                ctx.setTransform(1,0,0,1,0,0);
                ctx.clearRect(0, 0, w*dpr, h*dpr);
                if (alpha <= 0) return;
                ctx.scale(dpr, dpr);
                for (const br of branches) {
                    const len = Math.min(br.len, br.maxLen);
                    if (len < .5) continue;
                    const ex = br.x0 + Math.cos(br.angle)*len;
                    const ey = br.y0 + Math.sin(br.angle)*len;
                    const gr = ctx.createLinearGradient(br.x0, br.y0, ex, ey);
                    const a  = (alpha * br.opacity).toFixed(3);
                    gr.addColorStop(0,   `rgba(220,248,255,${a})`);
                    gr.addColorStop(.5,  `rgba(180,235,255,${(alpha*br.opacity*.7).toFixed(3)})`);
                    gr.addColorStop(1,   `rgba(140,215,255,0)`);
                    ctx.strokeStyle = gr;
                    ctx.lineWidth   = br.width;
                    ctx.lineCap     = 'round';
                    ctx.shadowColor = `rgba(180,235,255,${(alpha*.55).toFixed(2)})`;
                    ctx.shadowBlur  = 4;
                    ctx.beginPath();
                    ctx.moveTo(br.x0, br.y0);
                    ctx.lineTo(ex, ey);
                    ctx.stroke();
                }
                ctx.shadowBlur = 0;
                // frost veil
                const fg = ctx.createLinearGradient(0, 0, 0, h);
                fg.addColorStop(0,   `rgba(210,245,255,${(alpha*.12).toFixed(3)})`);
                fg.addColorStop(.3,  `rgba(185,235,255,${(alpha*.06).toFixed(3)})`);
                fg.addColorStop(1,   'rgba(140,215,255,0)');
                ctx.fillStyle = fg;
                ctx.fillRect(0, 0, w, h);
            }
        }

        function renderPageNumbers(total) {
            const compact = window.matchMedia('(max-width: 600px)').matches;
            const visible = compact ? 3 : 5;
            const count = Math.min(total, visible);
            const first = Math.max(1, Math.min(currentPage - Math.floor(count / 2), total - count + 1));
            const pages = Array.from({ length: count }, (_, index) => first + index);

            ['pagination-pages-top', 'pagination-pages-bottom', 'pagination-pages-mobile'].forEach(id => {
                const container = document.getElementById(id);
                if (!container) return;
                container.replaceChildren();
                pages.forEach(page => {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'pagination-page' + (page === currentPage ? ' is-active' : '');
                    button.textContent = String(page);
                    button.setAttribute('aria-label', `Page ${page}`);
                    if (page === currentPage) button.setAttribute('aria-current', 'page');
                    button.addEventListener('click', () => {
                        if (page === currentPage) return;
                        currentPage = page;
                        renderPage();
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    });
                    container.append(button);
                });
            });
        }

        function renderPage() {
            // destroy old engines
            _waterEngines.forEach(e => e.destroy());  _waterEngines = [];
            _fireEngines.forEach(e  => e.destroy());  _fireEngines  = [];
            _iceEngines.forEach(e   => e.destroy());  _iceEngines   = [];

            const list  = _activeList();
            const total = _totalPages();
            const grid  = document.getElementById("news-grid");
            const start = (currentPage - 1) * PER_PAGE;
            const slice = list.slice(start, start + PER_PAGE);

            // ── Barre filtre ─────────────────────────────────────────
            const filterBar = document.getElementById('searchFilterBar');
            if (filterBar) {
                if (_searchActive) {
                    const n = list.length;
                    filterBar.style.display = '';
                    filterBar.className = 'search-filter-bar';
                    filterBar.innerHTML = `
                        <span class="material-symbols-outlined search-filter-bar__icon">filter_list</span>
                        <span class="search-filter-bar__text">
                            Résultats pour <em>"${_searchQuery}"</em>
                        </span>
                        <span class="search-filter-bar__count">${n} bulletin${n !== 1 ? 's' : ''}</span>
                        <button class="search-filter-bar__clear" onclick="exitSearchMode()">✕ Effacer</button>
                    `;
                } else {
                    filterBar.style.display = 'none';
                    filterBar.innerHTML = '';
                }
            }
            
            // ── Grille de cartes ─────────────────────────────────────
            if (slice.length === 0) {
                grid.innerHTML = `<div class="search-no-cards"><strong>¯\\_(ツ)_/¯</strong>Aucun bulletin trouvé pour cette recherche.</div>`;
            } else {
                grid.innerHTML = slice.map((b, i) => {
                    const special = specialCards[b.num] || {};
                    const globalIndex = _searchActive ? i : (start + i);
                    const isNew = isRecentBulletin(b);
                    const hasCustomStatus = special.status !== undefined && special.status !== null;
                    const statusLabel = hasCustomStatus ? (special.status || "") : (isNew ? (isPtBRHome ? 'NOVO' : 'Nouveau') : "");
                    const ptButtons = { 'Lire maintenant →':'Ler agora →', 'Accéder au terminal':'Acessar o terminal', 'Ouvrir la porte':'Abrir a porta', 'Lire la lettre':'Ler a carta', 'Ouvrir les cadeaux':'Abrir os presentes', 'Lire le patch →':'Ler a atualização →' };
                    const buttonLabel = special.button || (isPtBRHome ? ptButtons['Lire maintenant →'] : 'Lire maintenant →');
                    
                    let deco = "";
                    if (b.num === "017") {
                        deco = `<div class="hw-deco" aria-hidden="true"><span class="hw-bat" style="--bx:10%;--bd:-0.2s;--bt:-12px"></span><span class="hw-bat" style="--bx:60%;--bd:-2.4s;--bt:-8px"></span><span class="hw-bat" style="--bx:34%;--bd:-1.2s;--bt:-10px"></span><span class="hw-skull"></span></div>`;
                    } else if (b.num === "019") {
                        deco = `<div class="val-deco" aria-hidden="true"><span class="val-heart" style="--hx:8%;--hd:-0.1s;--hs:1em"></span><span class="val-heart" style="--hx:28%;--hd:-1.7s;--hs:1.4em"></span><span class="val-heart" style="--hx:52%;--hd:-0.8s;--hs:.85em"></span><span class="val-heart" style="--hx:72%;--hd:-2.3s;--hs:1.2em"></span><span class="val-heart" style="--hx:88%;--hd:-0.5s;--hs:.96em"></span><span class="val-rose"></span></div>`;
                    }

                    return `<article class="news-card ${special.className || ""}" id="bulletin-${b.num}" onclick="window.location='${b.href}'">
                        ${deco}
                        <div class="news-card__image-wrapper">
                            <img src="${b.img}" class="news-card__image" alt="Bulletin #${b.num}" loading="lazy" onerror="this.style.display='none'" decoding="async">
                            <div class="news-card__badge">${special.badge || `#${b.num}`}</div>
                            ${statusLabel ? `<div class="news-card__new">${statusLabel}</div>` : ""}
                        </div>
                        <div class="news-card__content">
                            <div class="news-card__eyebrow">${special.eyebrow || "The Blox Bulletin"}</div>
                            <div class="news-card__date">${special.dateLabel || publicationLabel(b.date)}</div>
                            <h2 class="news-card__title">${special.title || `Bulletin #${b.num}`}</h2>
                            <a href="${b.href}" class="news-card__button" onclick="event.stopPropagation()">${isPtBRHome ? (ptButtons[buttonLabel] || buttonLabel) : buttonLabel}</a>
                        </div>
                        <div class="news-card__bar"></div>
                    </article>`;
                }).join("");
            }

            // ── Pagination ───────────────────────────────────────────
            const info = `${currentPage} / ${total}`;
            document.getElementById("page-info-top").textContent = info;
            document.getElementById("page-info-bot").textContent = info;
            document.getElementById("page-info-mobile").textContent = info;
            renderPageNumbers(total);

            document.getElementById("prev-top").disabled    = currentPage === 1;
            document.getElementById("next-top").disabled    = currentPage === total;
            document.getElementById("prev-bot").disabled    = currentPage === 1;
            document.getElementById("next-bot").disabled    = currentPage === total;
            document.getElementById("prev-mobile").disabled = currentPage === 1;
            document.getElementById("next-mobile").disabled = currentPage === total;

            // ── Accessibilité / perf : ne pas lancer les moteurs canvas décoratifs
            // si l'utilisateur a activé "réduire les animations" sur son appareil.
            const _prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!_prefersReducedMotion) {
                // 015 — Fire canvas
                document.querySelectorAll('.fire-canvas').forEach(cv => {
                    const eng = new GreenFlameEngine(cv);
                    _fireEngines.push(eng);
                    setTimeout(() => eng.start(), 40);
                });
                // 016 — Liquid tide dual canvas
                document.querySelectorAll('.news-card.water-card').forEach(card => {
                    const fc = card.querySelector('.fluid-canvas');
                    const bc = card.querySelector('.bubble-canvas');
                    if (fc && bc) {
                        const eng = new LiquidTideEngine(fc, bc);
                        _waterEngines.push(eng);
                        setTimeout(() => eng.start(), 40);
                    }
                });
                // 018 — Crystal frost canvas
                document.querySelectorAll('.frost-canvas').forEach(cv => {
                    const eng = new CrystalFrostEngine(cv);
                    _iceEngines.push(eng);
                    setTimeout(() => eng.start(), 40);
                });
            }
            initLiquidIce();
        }

        function changePage(dir) {
            const total = _totalPages();
            currentPage = Math.max(1, Math.min(total, currentPage + dir));
            renderPage();
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
        
        // ── HASH: aller à la bonne page + scroll ──
        function getHashBulletinNum() {
            const h = window.location.hash;
            return h && h.startsWith('#bulletin-') ? h.replace('#bulletin-', '') : null;
        }
        function scrollToBulletin(num) {
            requestAnimationFrame(() => {
                const el = document.getElementById('bulletin-' + num);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        }
        function goToHash() {
            const num = getHashBulletinNum();
            if (!num) return;
            // Sortir du mode recherche si actif
            if (_searchActive) exitSearchMode();
            const idx = bulletins.findIndex(b => b.num === num);
            if (idx === -1) return;
            const page = Math.floor(idx / PER_PAGE) + 1;
            if (currentPage !== page) {
                currentPage = page;
                renderPage();
            }
            scrollToBulletin(num);
        }

        // Initialisation: lire la hash AVANT le premier render
        const initNum = getHashBulletinNum();
        if (initNum) {
            const idx = bulletins.findIndex(b => b.num === initNum);
            if (idx !== -1) currentPage = Math.floor(idx / PER_PAGE) + 1;
        }
        renderPage();
        if (initNum) scrollToBulletin(initNum);

        let _paginationResizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(_paginationResizeTimer);
            _paginationResizeTimer = setTimeout(() => renderPageNumbers(_totalPages()), 120);
        }, { passive: true });

        window.addEventListener('hashchange', goToHash);
        // Fallback si la hash arrive après le DOM (cache, bfcache)
        window.addEventListener('load', () => { if (getHashBulletinNum()) goToHash(); });

        // ── MODE SOMBRE ──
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

        // ── MENU HAMBURGER MOBILE ──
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

        // ── COULEUR PILULE FLOTTANTE MOBILE ──
        function updateMobilePaginationColor() {
            const pill = document.querySelector('.mobile-pagination-pill');
            if (!pill || window.innerWidth > 768) return;
            pill.style.pointerEvents = 'none';
            const rect = pill.getBoundingClientRect();
            const elementUnder = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            pill.style.pointerEvents = 'auto';
            if (!elementUnder) return;
            const bgColor = window.getComputedStyle(elementUnder).backgroundColor;
            const rgb = bgColor.match(/\d+/g);
            let isLight = false;
            if (rgb && rgb.length >= 3) {
                const brightness = (parseInt(rgb[0]) * 299 + parseInt(rgb[1]) * 587 + parseInt(rgb[2]) * 114) / 1000;
                if (brightness > 180) isLight = true;
            }
            pill.classList.toggle('is-light', isLight);
        }
        let _pagColorRaf = null;
        window.addEventListener('scroll', () => {
            if (_pagColorRaf) return;
            _pagColorRaf = requestAnimationFrame(() => { _pagColorRaf = null; updateMobilePaginationColor(); });
        }, { passive: true });
        window.addEventListener('resize', updateMobilePaginationColor);

        // ── Mobile slider (comme neo_bulletin) ──
        function slideTo(href, e) {
            if (window.innerWidth > 768) return true;
            e.preventDefault();
            
            var main = document.querySelector('.main-content');
            if (!main) { location.href = href; return false; }
            
            var track = main.querySelector('.slider-track');
            if (!track) {
                track = document.createElement('div');
                track.className = 'slider-track';
                var p1 = document.createElement('div');
                p1.className = 'slider-panel';
                var p2 = document.createElement('div');
                p2.className = 'slider-panel';
                p2.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;min-height:60vh;color:#888;font-size:14px;">Chargement…</div>';
                var pill = main.querySelector('.mobile-pagination-pill');
                var kids = [];
                for (var i = 0; i < main.children.length; i++) kids.push(main.children[i]);
                kids.forEach(function(c) { if (c !== pill) p1.appendChild(c); });
                track.appendChild(p1);
                track.appendChild(p2);
                main.appendChild(track);
            }
            
            var isLeaks = href.indexOf('neo_bulletin') !== -1;
            void track.offsetHeight;
            track.classList.toggle('is-leaks', isLeaks);
            
            document.querySelectorAll('.pill-switcher a').forEach(function(a) {
                a.classList.toggle('active', a.getAttribute('href') === href);
            });
            
            setTimeout(function() { location.href = href; }, 380);
            return false;
        }

        // ── SEARCH (mode filtre) ─────────────────────────────────────
        let searchMatches = [];
        let searchCurrent = -1;
        function openSearch() {
            const ov = document.getElementById('searchOverlay');
            if (!ov) return;
            ov.classList.add('is-active');
            const inp = document.getElementById('searchInput');
            if (!inp) return;
            inp.value = _searchQuery;
            const st = document.getElementById('searchStats');
            if (st) st.textContent = '';
            searchMatches = []; searchCurrent = -1;
            if (_searchQuery) _previewSearch(_searchQuery);
            setTimeout(() => { inp.focus(); inp.select(); }, 200);
        }
        function closeSearch() {
            const ov = document.getElementById('searchOverlay');
            if (ov) ov.classList.remove('is-active');
        }
        // Aperçu live dans l'overlay (sans filtrer la grille)
        function _previewSearch(q) {
            const bulletinFilter = String(window.BloxSearchFilters?.get?.().bulletin || '').replace(/\D/g, '');
            if (!q && !bulletinFilter) { document.getElementById('searchStats').textContent = ''; return; }
            const stats = document.getElementById('searchStats');
            const results = bulletins.filter(b => {
                const special = specialCards[b.num] || {};
                const textMatch = !q || [
                    special.title || `Bulletin #${b.num}`,
                    special.eyebrow || '',
                    special.status || '',
                    b.num
                ].some(s => s.toLowerCase().includes(q));
                const numberMatch = !bulletinFilter || String(b.num).replace(/^0+/, '') === bulletinFilter.replace(/^0+/, '');
                return textMatch && numberMatch;
            });
            if (results.length > 0) {
                stats.innerHTML = results.map(b => {
                    const special = specialCards[b.num] || {};
                    const label = special.title || `Bulletin #${b.num}`;
                    return `<button type="button" class="search-result-item" data-num="${b.num}">${label}</button>`;
                }).join('');
                searchMatches = results;
            } else {
                stats.innerHTML = '<div class="search-no-results">Aucun résultat</div>';
                searchMatches = [];
            }
        }
        // L'input live déclenche l'aperçu
        document.addEventListener('DOMContentLoaded', () => {
            const inp = document.getElementById('searchInput');
            if (inp) inp.addEventListener('input', e => _previewSearch(e.target.value.trim().toLowerCase()));
        });
        function executeSearch() {
            const q = document.getElementById('searchInput').value.trim().toLowerCase();
            const bulletinFilter = String(window.BloxSearchFilters?.get?.().bulletin || '').replace(/\D/g, '');
            if (!q && !bulletinFilter) { exitSearchMode(); closeSearch(); return; }
            _searchQuery  = q;
            _searchActive = true;
            _filteredList = bulletins.filter(b => {
                const special = specialCards[b.num] || {};
                const textMatch = !q || [
                    special.title || `Bulletin #${b.num}`,
                    special.eyebrow || '',
                    special.status || '',
                    b.num
                ].some(s => s.toLowerCase().includes(q));
                const numberMatch = !bulletinFilter || String(b.num).replace(/^0+/, '') === bulletinFilter.replace(/^0+/, '');
                return textMatch && numberMatch;
            });
            currentPage = 1;
            closeSearch();
            renderPage();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        function exitSearchMode() {
            _searchActive = false;
            _searchQuery  = '';
            _filteredList = null;
            currentPage   = 1;
            renderPage();
        }
        // Clic sur un résultat dans l'overlay → filtre + ferme
        document.addEventListener('DOMContentLoaded', () => {
            const stats = document.getElementById('searchStats');
            if (!stats) return;
            stats.addEventListener('click', e => {
                const item = e.target.closest('.search-result-item');
                if (!item || !item.dataset.num) return;
                document.getElementById('searchInput').value = item.dataset.num;
                executeSearch();
            });
        });
        // Prev/next naviguent entre les pages filtrées
        function nextResult() {
            const total = _totalPages();
            if (currentPage < total) { currentPage++; renderPage(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        }
        function prevResult() {
            if (currentPage > 1) { currentPage--; renderPage(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        }
        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && document.getElementById('searchOverlay')?.classList.contains('is-active')) closeSearch();
        });

        // ── WATER SURFACE HOVER (amplification des vagues) ──
        function initWaterHover() {
            const map = document.querySelector('#water-surface feDisplacementMap');
            if (!map) return;
            document.querySelectorAll('.news-card.water-card').forEach(card => {
                card.addEventListener('mouseenter', () => smoothScale(map, 8, 16, 600));
                card.addEventListener('mouseleave', () => smoothScale(map, 16, 8, 800));
            });
        }
        function smoothScale(el, from, to, dur) {
            const start = performance.now();
            function tick(now) {
                const t = Math.min((now - start) / dur, 1);
                const ease = 1 - Math.pow(1 - t, 3);
                el.setAttribute('scale', String(Math.round(from + (to - from) * ease)));
                if (t < 1) requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        }




        // ── LIQUID ICE — highlight dynamique au survol ──
        function initLiquidIce() {
            document.querySelectorAll('.ice-card').forEach(card => {
                if (card.querySelector('.liquid-ice-highlight')) return;
                const hl = document.createElement('div');
                hl.className = 'liquid-ice-highlight';
                card.appendChild(hl);
                card.addEventListener('mousemove', e => {
                    const r = card.getBoundingClientRect();
                    card.style.setProperty('--mx', ((e.clientX - r.left) / r.width).toFixed(3));
                    card.style.setProperty('--my', ((e.clientY - r.top) / r.height).toFixed(3));
                }, { passive: true });
                card.addEventListener('mouseleave', () => {
                    card.style.setProperty('--mx', '0.5');
                    card.style.setProperty('--my', '0.5');
                }, { passive: true });
            });
        }
    
