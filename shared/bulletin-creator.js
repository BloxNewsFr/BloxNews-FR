/**
 * BloxNews-FR — Créateur de bulletin (admin)
 * Génère un bulletin au design standard (base 001), gère les thèmes
 * Halloween / Saint-Valentin, compresse les images et publie via le
 * Worker createBulletin (Git Data API).
 */
(function () {
    'use strict';

    const RELAY_URL = 'https://blox-update-relay.c9yz5m8pw6.workers.dev';
    const MAX_NUM = 999;
    const ADMIN_DISCORD_IDS = [
        '1503444854410317984', // fn_n0klip
        '775096691240992798',  // neolixx
        '965365062334308412'   // bryanbg (stats admin)
    ];

    const esc = (s) => String(s ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    const fmtNum = (n) => String(n).padStart(3, '0');

    const FR_MONTHS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    function formatDateFR(iso) {
        const d = new Date(iso + 'T12:00:00');
        if (isNaN(d)) return iso;
        const day = d.getDate();
        return (day === 1 ? '1er' : day) + ' ' + FR_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    }

    /* ── Markdown-lite (mêmes tokens que bulletin-editor) ── */
    function _hexToInk(hex) {
        const h = (hex || '').replace('#', '');
        if (!/^[0-9a-fA-F]{3,8}$/.test(h)) return '#000';
        const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6);
        const r = parseInt(full.slice(0, 2), 16);
        const g = parseInt(full.slice(2, 4), 16);
        const b = parseInt(full.slice(4, 6), 16);
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 140 ? '#000' : '#fff';
    }

    function mdToHtml(src) {
        let s = esc(src);
        s = s.replace(/\r\n/g, '\n');
        s = s.replace(/^### (.+)$/gm, '<h4>$1</h4>');
        s = s.replace(/^## (.+)$/gm, '<h3>$1</h3>');
        s = s.replace(/^# (.+)$/gm, '<h2>$1</h2>');
        s = s.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
        s = s.replace(/^---+$/gm, '<hr>');
        s = s.replace(/^[-*] (.+)$/gm, '<li>$1</li>');
        s = s.replace(/(?:<li>.*?<\/li>\n?)+/g, (m) => '<ul>' + m + '</ul>');
        s = s.replace(/\[==([0-9a-fA-F]{3,8})==\]([\s\S]*?)\[\/==\]/g,
            (m, c, t) => `<span style="background:#${c};color:${_hexToInk(c)};padding:0 5px;border-radius:3px">${t}</span>`);
        s = s.replace(/==(\[[0-9a-fA-F]{3,8}\])?([\s\S]*?)==/g,
            (m, c, t) => `<mark style="background:${c ? '#' + c.slice(1, -1) : '#fce83a'};color:#000;padding:0 4px;border-radius:3px">${t}</mark>`);
        s = s.replace(/\[([0-9a-fA-F]{3,8})\]([\s\S]*?)\[\/\]/g,
            (m, c, t) => `<span style="color:#${c}">${t}</span>`);
        s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
        s = s.replace(/__([^_\n]+)__/g, '<u>$1</u>');
        s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
        s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
        const blocks = s.split(/\n{2,}/).map(b => {
            const t = b.trim();
            if (!t) return '';
            if (/^<(h[234]|ul|blockquote|hr|div|p\b)/.test(t)) return t;
            if (/^<li>/.test(t)) return '<ul>' + t + '</ul>';
            return '<p>' + t.replace(/\n/g, '<br>') + '</p>';
        });
        return blocks.filter(Boolean).join('\n');
    }

    /* ── Compression image ── */
    function compressImage(file, maxDim, quality, maxChars) {
        maxChars = maxChars || 900000;
        return new Promise((resolve, reject) => {
            if (!file) return reject(new Error('Fichier manquant'));
            if (!/^image\//.test(file.type)) return reject(new Error('Type invalide : ' + file.type));
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Lecture impossible'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Image invalide'));
                img.onload = () => {
                    let w0 = img.width, h0 = img.height;
                    let dim = Math.min(maxDim, Math.max(w0, h0));
                    let q = quality;
                    let out = '';
                    const draw = (size) => {
                        let w = w0, h = h0;
                        if (Math.max(w, h) > size) {
                            const r = size / Math.max(w, h);
                            w = Math.round(w * r); h = Math.round(h * r);
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w; canvas.height = h;
                        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                        return canvas.toDataURL('image/jpeg', q);
                    };
                    out = draw(dim);
                    let guard = 0;
                    while (out.length > maxChars && guard++ < 12) {
                        if (q > 0.35) {
                            q = Math.max(0.35, q - 0.1);
                        } else if (dim > 480) {
                            dim = Math.round(dim * 0.72);
                        } else {
                            break;
                        }
                        out = draw(dim);
                    }
                    if (out.length > maxChars * 1.35) {
                        reject(new Error('Image trop lourde même compressée — essaie une image plus petite.'));
                        return;
                    }
                    resolve({ dataUrl: out, bytes: Math.round(out.length * 0.75) });
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    /* ── Mini-markdown toolbar ── */
    function applyMdToken(textarea, token) {
        const s = textarea.selectionStart, e = textarea.selectionEnd;
        const sel = textarea.value.slice(s, e);
        let ins, caret;
        if (token === 'hl') { ins = '==[FFD700]' + (sel || 'surligné') + '=='; caret = s + ins.length; }
        else if (token === 'color') { ins = '[175ec2]' + (sel || 'texte') + '[/]'; caret = s + ins.length; }
        else if (token === 'link') {
            ins = '[' + (sel || 'libellé') + '](url)';
            caret = s + ins.length;
        } else {
            ins = token + (sel || '') + token;
            caret = sel ? s + ins.length : s + token.length;
        }
        textarea.setRangeText(ins, s, e, 'end');
        textarea.focus();
    }

    /* ── Import automatique depuis gamerrobot.com ── */
    const IMPORT_HOSTS = ['gamerrobot.com', 'www.gamerrobot.com'];

    function normalizeImportUrl(raw) {
        let url;
        try { url = new URL(String(raw || '').trim()); } catch { throw new Error('Lien invalide.'); }
        if (url.protocol !== 'https:') throw new Error('Le lien doit commencer par https://');
        if (!IMPORT_HOSTS.includes(url.hostname.toLowerCase())) {
            throw new Error('Seuls les liens de gamerrobot.com sont acceptés.');
        }
        if (!url.pathname.startsWith('/blogs/news/')) {
            throw new Error('Le lien doit pointer vers un article de gamerrobot.com/blogs/news/.');
        }
        return url.href;
    }

    /* Les bulletins récents cachent leur HTML dans un template literal JS :
       shadow.innerHTML = `...`. On l'extrait sans exécuter le script. */
    function extractShadowMarkup(html) {
        let idx = html.indexOf('shadow.innerHTML');
        if (idx < 0) {
            const match = /(?:shadow|container|root)\.innerHTML\s*=\s*`/.exec(html);
            if (match) idx = match.index;
        }
        if (idx < 0) return null;
        const start = html.indexOf('`', idx);
        if (start < 0) return null;
        let out = '';
        for (let i = start + 1; i < html.length; i++) {
            const ch = html[i];
            if (ch === '\\') {
                const next = html[i + 1];
                if (next === '`') { out += '`'; i++; continue; }
                if (next === '$') { out += '${'; i++; continue; }
                if (next === 'n') { out += '\n'; i++; continue; }
                if (next === 'r') { i++; continue; }
                if (next === 't') { out += '\t'; i++; continue; }
                out += next; i++; continue;
            }
            if (ch === '`') return out;
            out += ch;
        }
        return out;
    }

    function mdInlineFromNode(node) {
        let out = '';
        node.childNodes.forEach((child) => {
            if (child.nodeType === 3) { out += child.textContent; return; }
            if (child.nodeType !== 1) return;
            const tag = child.tagName.toLowerCase();
            if (tag === 'br') { out += '\n'; return; }
            if (['script', 'style', 'img', 'svg', 'noscript', 'iframe'].includes(tag)) return;
            const inner = mdInlineFromNode(child);
            if (tag === 'strong' || tag === 'b') out += '**' + inner + '**';
            else if (tag === 'em' || tag === 'i') out += '*' + inner + '*';
            else if (tag === 'u') out += '__' + inner + '__';
            else if (tag === 's' || tag === 'del' || tag === 'strike') out += '~~' + inner + '~~';
            else out += inner;
        });
        return out;
    }

    function blocksFromNode(root) {
        const blocks = [];
        const push = (text, prefix) => {
            const clean = String(text || '')
                .replace(/\r/g, '')
                .replace(/[ \t]+/g, ' ')
                .replace(/ *\n */g, '\n')
                .trim();
            if (clean) blocks.push((prefix || '') + clean);
        };
        const walk = (el) => {
            el.childNodes.forEach((node) => {
                if (node.nodeType === 3) { push(node.textContent); return; }
                if (node.nodeType !== 1) return;
                const tag = node.tagName.toLowerCase();
                if (['script', 'style', 'svg', 'img', 'noscript', 'iframe'].includes(tag)) return;
                if (tag === 'p') { push(mdInlineFromNode(node)); return; }
                if (tag === 'ul' || tag === 'ol') {
                    [...node.children]
                        .filter((li) => li.tagName && li.tagName.toLowerCase() === 'li')
                        .forEach((li) => push(mdInlineFromNode(li), '- '));
                    return;
                }
                if (tag === 'blockquote') { push(mdInlineFromNode(node), '> '); return; }
                if (tag === 'h3') { push(mdInlineFromNode(node), '## '); return; }
                if (tag === 'h4') { push(mdInlineFromNode(node), '### '); return; }
                if (tag === 'h1' || tag === 'h2') return;
                walk(node);
            });
        };
        walk(root);
        return blocks;
    }

    function extractBulletinSource(html, sourceUrl) {
        const pageDoc = new DOMParser().parseFromString(html, 'text/html');
        const timeEl = pageDoc.querySelector('time[datetime]');
        let dateIso = '';
        const dt = timeEl && timeEl.getAttribute('datetime');
        if (dt && /^\d{4}-\d{2}-\d{2}/.test(dt)) dateIso = dt.slice(0, 10);
        if (!dateIso && timeEl) {
            const parsed = new Date(timeEl.textContent || '');
            if (!isNaN(parsed)) dateIso = parsed.toISOString().slice(0, 10);
        }
        if (!dateIso) dateIso = new Date().toISOString().slice(0, 10);

        const markup = extractShadowMarkup(html);
        const rte = pageDoc.querySelector('.rte');
        let doc;
        if (markup) {
            doc = new DOMParser().parseFromString(markup, 'text/html');
        } else if (rte) {
            const clone = rte.cloneNode(true);
            clone.querySelectorAll('script,style,noscript').forEach((n) => n.remove());
            doc = new DOMParser().parseFromString(clone.innerHTML, 'text/html');
        } else {
            throw new Error('Impossible de trouver le contenu du bulletin sur cette page.');
        }
        doc.querySelectorAll('script,style,noscript,svg').forEach((n) => n.remove());

        const header = doc.querySelector('.header');
        const h1 = (header && header.querySelector('h1')) || doc.querySelector('h1');
        const titleText = String(h1?.textContent || pageDoc.title || '').replace(/\s+/g, ' ').trim();
        const headerPs = header
            ? [...header.querySelectorAll('p')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean)
            : [];
        const subtitle = headerPs.find((t) => !/^issue\b|^num[ée]ro\b|\d{4}/i.test(t)) || '';
        const numMatch = titleText.match(/#\s*0*(\d{1,3})\b/) || String(sourceUrl).match(/bulletin[-_ ]?0*(\d{1,3})\b/i);
        const num = numMatch ? parseInt(numMatch[1], 10) : null;
        const journalTitle = titleText.replace(/#\s*0*\d{1,3}\b.*$/, '').trim() || 'The Blox Bulletin';

        const resolveAbsoluteImage = (raw) => {
            const value = String(raw || '').trim();
            if (!value || /^data:/i.test(value)) return null;
            try {
                const url = new URL(value, sourceUrl);
                if (url.protocol === 'http:') url.protocol = 'https:';
                return url.href;
            } catch { return null; }
        };

        // Shopify sert souvent une miniature `_1200x1200` via og:image.
        // On retire ce suffixe pour récupérer l'image d'origine en pleine
        // résolution avant de la compresser côté navigateur.
        const upgradeShopifyImage = (raw) => {
            const value = String(raw || '').trim();
            if (!value) return value;
            try {
                const url = new URL(value, sourceUrl);
                if (url.protocol === 'http:') url.protocol = 'https:';
                if (!/shopify\.com$/i.test(url.hostname) && !/gamerrobot\.com$/i.test(url.hostname)) return url.href;
                if (!/\/cdn\/shop\//i.test(url.pathname)) return url.href;
                url.pathname = url.pathname.replace(/(_\d+x\d*(?:@\d+x)?)(\.[a-zA-Z0-9]{2,5})$/, '$2');
                return url.href;
            } catch { return value; }
        };

        const seenImages = new Set();
        const resolveImage = (img) => {
            const src = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-original') || '';
            const abs = resolveAbsoluteImage(src);
            if (!abs || seenImages.has(abs)) return null;
            seenImages.add(abs);
            return abs;
        };

        const sections = [];
        [...doc.querySelectorAll('.section')].forEach((sec) => {
            const secTitle = (sec.querySelector('h2,h3')?.textContent || '').replace(/\s+/g, ' ').trim();
            const author = (sec.querySelector('.author')?.textContent || '').replace(/\s+/g, ' ').trim();
            const images = [...sec.querySelectorAll('img')].map(resolveImage).filter(Boolean);
            const root = sec.querySelector('.story-text') || sec;
            const clone = root.cloneNode(true);
            clone.querySelectorAll('h1,h2,h3,.author,img,script,style,noscript,svg').forEach((n) => n.remove());
            const body = blocksFromNode(clone).join('\n\n');
            if (!secTitle && !body) return;

            const classes = sec.classList;
            sections.push({
                title: secTitle,
                author,
                body,
                images,
                fullWidth: classes.contains('full-width'),
                sideArticle: classes.contains('side-article')
            });
        });
        if (!sections.length) throw new Error('Aucune section de bulletin reconnue sur cette page.');

        const footer = (doc.querySelector('.footer-note')?.textContent || '').replace(/\s+/g, ' ').trim();

        // Image de couverture : on utilise l'image de partage / à la une de
        // l'article (og:image), et non la première image d'une section.
        // Ainsi, l'image de la première story reste dans sa section.
        const ogImage = pageDoc.querySelector(
            'meta[property="og:image"], meta[name="og:image"], meta[name="twitter:image"]'
        );
        let hero = resolveAbsoluteImage(upgradeShopifyImage(ogImage && ogImage.getAttribute('content')));
        if (!hero) {
            const featured = pageDoc.querySelector(
                'article > img, article .article__image img, .article-template__hero img, .featured-image img'
            ) || pageDoc.querySelector('article img');
            const featuredSrc = featured && (featured.getAttribute('src') || featured.getAttribute('data-src'));
            hero = resolveAbsoluteImage(upgradeShopifyImage(featuredSrc));
        }
        if (!hero) {
            const firstImage = sections.find(section => section.images.length);
            if (firstImage) hero = firstImage.images[0];
        }

        return {
            url: sourceUrl,
            num,
            journalTitle,
            subtitle,
            dateIso,
            banner: num ? 'The Blox Bulletin #' + fmtNum(num) : titleText,
            hero,
            sections,
            footer,
        };
    }

    async function fetchImageAsFile(url, name) {
        const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const blob = await res.blob();
        if (!/^image\//i.test(blob.type || '')) throw new Error('format inattendu');
        if (blob.size > 8_000_000) throw new Error('image trop lourde');
        return new File([blob], name, { type: blob.type || 'image/jpeg' });
    }

    /* ── Template HTML bulletin (base 001) ── */
    function buildBulletinHtml(opts) {
        const n = fmtNum(opts.num);
        const title = esc(opts.title || 'Le Bulletin Blox #' + n);
        const subtitle = esc(opts.subtitle || '');
        const author = esc(opts.author || 'BloxNews');
        const dateFr = esc(opts.dateFr);
        const themeClass = opts.theme ? ' theme-' + opts.theme : '';
        const extraCss = opts.theme
            ? `\n    <link rel="stylesheet" href="../shared/bulletin-theme-${opts.theme}.css">`
            : '';
        const fonts = opts.theme === 'halloween'
            ? 'Luckiest+Guy&family=Inter:wght@300;400;500;600;700;900&family=Creepster'
            : 'Luckiest+Guy&family=Inter:wght@300;400;500;600;700;900';
        const heroSrc = opts.hero ? esc(opts.hero) : '../shared/background.png';
        let ogImage = 'https://bloxnewsfr.github.io/BloxNews-FR/shared/background.png';
        if (opts.hero && /^https?:\/\//i.test(opts.hero)) {
            ogImage = opts.hero;
        } else if (opts.hero && /^(img\/|\.\/img\/)/i.test(opts.hero)) {
            ogImage = `https://bloxnewsfr.github.io/BloxNews-FR/${n}/${opts.hero.replace(/^\.\//, '')}`;
        } else if (opts.hero && !opts.hero.startsWith('..')) {
            ogImage = `https://bloxnewsfr.github.io/BloxNews-FR/${n}/${opts.hero.replace(/^\.\//, '')}`;
        }

        let body = '';

        if (opts.wanted && opts.wanted.title) {
            body += `
        <div class="wanted-box">
            <h2 class="wanted-title">${esc(opts.wanted.title)}</h2>
            ${opts.wanted.author ? `<span class="wanted-subtitle">Par ${esc(opts.wanted.author)}</span>` : ''}
            ${opts.wanted.image ? `<img src="${esc(opts.wanted.image)}" alt="" class="wanted-img">` : ''}
            <div class="wanted-text">
                ${mdToHtml(opts.wanted.body || '')}
                ${opts.wanted.summary ? `<div class="summary"><b>📌 Résumé :</b>${esc(opts.wanted.summary)}</div>` : ''}
            </div>
        </div>`;
        }

        const articles = (opts.articles || []).filter(a => a && a.title);
        if (articles.length) {
            body += `
        <div class="content-columns">
            <div class="left-col">`;
            articles.forEach((a) => {
                const articleImages = (Array.isArray(a.images) && a.images.length ? a.images : (a.image ? [a.image] : []))
                    .filter(Boolean);
                body += `
                <h2>${esc(a.title)}</h2>
                ${a.author ? `<span class="section-subtext">Par ${esc(a.author)}</span>` : ''}
                ${articleImages.map((src) => `<img src="${esc(src)}" alt="" class="side-img">`).join('\n                ')}
                <div class="bulletin-section">${mdToHtml(a.body || '')}
                    ${a.summary ? `<div class="summary"><b>📌 Résumé :</b>${esc(a.summary)}</div>` : ''}
                </div>`;
            });
            body += `
            </div>`;
            const side = opts.side;
            if (side && side.title) {
                body += `
            <div class="right-col">
                <h2 style="font-size: 18px; border-bottom: 2px solid #111; padding-bottom: 10px;">${esc(side.title)}</h2>
                ${side.author ? `<span class="section-subtext" style="margin-top: 5px;">Par ${esc(side.author)}</span>` : ''}
                ${side.image ? `<img src="${esc(side.image)}" class="side-img" alt="">` : ''}
                <div class="side-text">${mdToHtml(side.body || '')}
                    ${side.summary ? `<div class="summary"><b>📌 Résumé :</b>${esc(side.summary)}</div>` : ''}
                </div>
            </div>`;
            }
            body += `
        </div>`;
        }

        if (opts.box && opts.box.title) {
            if (opts.box.variant === 'story') {
                body += `
        <div class="wanted-box">
            <h2 class="wanted-title">${esc(opts.box.title)}</h2>
            ${opts.box.author ? `<span class="wanted-subtitle">Par ${esc(opts.box.author)}</span>` : ''}
            ${opts.box.image ? `<img src="${esc(opts.box.image)}" alt="" class="wanted-img">` : ''}
            <div class="wanted-text">
                ${mdToHtml(opts.box.body || '')}
                ${opts.box.summary ? `<div class="summary"><b>📌 Résumé :</b>${esc(opts.box.summary)}</div>` : ''}
            </div>
        </div>`;
            } else {
                body += `
        <div class="yellow-box">
            <h3>${esc(opts.box.title)}</h3>
            ${opts.box.image ? `<img src="${esc(opts.box.image)}" alt="">` : ''}
            ${opts.box.body ? mdToHtml(opts.box.body) : ''}
            ${opts.box.summary ? `<div class="summary"><b>📌 Résumé :</b>${esc(opts.box.summary)}</div>` : ''}
        </div>`;
            }
        }

        if (!body) {
            body = `
        <div class="wanted-box">
            <h2 class="wanted-title">Bulletin en préparation</h2>
            <div class="wanted-text"><p>Aucun contenu pour le moment.</p></div>
        </div>`;
        }

        return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title} – Blox Fruits</title>
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="Blox Fruits News">
    <meta property="og:title" content="${title} – Blox Fruits">
    <meta property="og:description" content="Bulletin #${n} – Toute l'actualité Blox Fruits : mises à jour, événements et news officielles du jeu Roblox Blox Fruits.">
    <meta property="og:image" content="${ogImage}">
    <meta property="og:url" content="https://bloxnewsfr.github.io/BloxNews-FR/${n}/bulletin-${n}.html">
    <meta property="og:locale" content="fr_FR">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" type="image/png" sizes="16x16" href="../icons/favicon-16x16.png">
    <link rel="icon" type="image/png" sizes="32x32" href="../icons/favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="96x96" href="../icons/icon-96x96.png">
    <link rel="icon" type="image/png" sizes="192x192" href="../icons/icon-192x192.png">
    <link rel="apple-touch-icon" href="../icons/icon-192x192.png">
    <link href="https://fonts.googleapis.com/css2?family=${fonts}&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0">
    <link rel="stylesheet" href="./bulletin-${n}.css">
    <link rel="stylesheet" href="../shared/bulletin-lightbox.css">
    <link rel="stylesheet" href="../astuces/astuces.css">
    <link rel="stylesheet" href="../shared/bulletin-engagement.css">
    <link rel="stylesheet" href="../shared/site-experience.css">
    <link rel="stylesheet" href="../shared/profile-preferences.css">${extraCss}
</head>
<body class="theme-${opts.theme || 'default'}${themeClass ? '' : ''}">

    <header class="site-header">
        <div class="site-header__logo">
            <img class="logo" src="../BF_news.png" alt="Blox Fruits">
        </div>
        <nav>
            <ul class="site-nav">
                <li><a href="https://www.roblox.com/fr/games/2753915549/Blox-Fruits">Game</a></li>
                <li><a href="../index.html" class="nav-news">News</a></li>
                <li><a href="../neo_bulletin.html" class="nav-leaks">Leaks</a></li>
                <li><a href="../archives.html">Archives</a></li>
            </ul>
        </nav>
        <div class="site-header__icons">
            <span class="material-symbols-outlined" onclick="openSearch()">search</span>
            <span class="material-symbols-outlined dark-mode-toggle" id="darkModeToggle" onclick="toggleDarkMode()" title="Dark Mode">dark_mode</span>
            <div class="discord-skeleton" id="discordSkeleton"></div>
            <button class="discord-login-btn" id="discordLoginBtn" onclick="_discordLogin()" style="display:none">
                <svg width="16" height="12" viewBox="0 0 71 55" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M60.1045 4.8978C55.5792 2.8214 50.7265 1.2916 45.6527 0.41542C45.5603 0.39851 45.468 0.44077 45.4204 0.52529C44.7963 1.6353 44.105 3.0834 43.6209 4.2216C38.1637 3.4046 32.7345 3.4046 27.3892 4.2216C26.905 3.0581 26.1886 1.6353 25.5617 0.52529C25.5141 0.44359 25.4218 0.40133 25.3294 0.41542C20.2584 1.2888 15.4057 2.8186 10.8776 4.8978C10.8384 4.9147 10.8048 4.9429 10.7825 4.9795C1.57795 18.7309 -0.943561 32.1443 0.293408 45.3914C0.299005 45.4562 0.335386 45.5182 0.385761 45.5576C6.45866 50.0174 12.3413 52.7249 18.1147 54.5195C18.2071 54.5477 18.305 54.5139 18.3638 54.4378C19.7295 52.5728 20.9469 50.6063 21.9907 48.5383C22.0523 48.4172 21.9935 48.2735 21.8676 48.2256C19.9366 47.4931 18.0979 46.6 16.3292 45.5858C16.1893 45.5041 16.1781 45.304 16.3068 45.2082C16.679 44.9293 17.0513 44.6391 17.4067 44.3461C17.471 44.2926 17.5606 44.2813 17.6362 44.3151C29.2558 49.6202 41.8354 49.6202 53.3179 44.3151C53.3935 44.2785 53.4831 44.2898 53.5502 44.3433C53.9057 44.6363 54.2779 44.9293 54.6529 45.2082C54.7816 45.304 54.7732 45.5041 54.6333 45.5858C52.8646 46.6197 51.0259 47.4931 49.0921 48.2228C48.9662 48.2707 48.9102 48.4172 48.9718 48.5383C50.038 50.6034 51.2554 52.5699 52.5959 54.435C52.6519 54.5139 52.7526 54.5477 52.845 54.5195C58.6464 52.7249 64.529 50.0174 70.6019 45.5576C70.6551 45.5182 70.6887 45.459 70.6943 45.3942C72.1747 30.0791 68.2147 16.7757 60.1968 4.9823C60.1772 4.9429 60.1437 4.9147 60.1045 4.8978ZM23.7259 37.3253C20.2276 37.3253 17.3451 34.1136 17.3451 30.1693C17.3451 26.225 20.1717 23.0133 23.7259 23.0133C27.308 23.0133 30.1626 26.2532 30.1066 30.1693C30.1066 34.1136 27.28 37.3253 23.7259 37.3253ZM47.3178 37.3253C43.8196 37.3253 40.9371 34.1136 40.9371 30.1693C40.9371 26.225 43.7636 23.0133 47.3178 23.0133C50.9 23.0133 53.7545 26.2532 53.6986 30.1693C53.6986 34.1136 50.9 37.3253 47.3178 37.3253Z" fill="white"/>
                </svg>
                Connexion
            </button>
            <div class="discord-user-pill" id="discordUserPill">
                <img class="discord-avatar" id="discordAvatar" src="" alt="Avatar">
                <span class="discord-username" id="discordUsername"></span>
                <span class="discord-chevron">&#9660;</span>
                <div class="discord-dropdown" id="discordDropdown">
                    <div class="discord-dropdown-header">
                        <img class="discord-dropdown-avatar" id="discordDropdownAvatar" src="" alt="">
                        <div>
                            <div class="discord-dropdown-name" id="discordDropdownName"></div>
                            <div class="discord-dropdown-tag" id="discordDropdownTag">Connect&#233; via Discord</div>
                        </div>
                    </div>
                    <div class="discord-dropdown-body">
                        <div class="discord-dropdown-item" onclick="_discordLogout()">
                            <span>&#128682;</span> Se d&#233;connecter
                        </div>
                    </div>
                </div>
            </div>
            <span class="material-symbols-outlined mobile-menu-btn" id="menuToggle">menu</span>
        </div>
    </header>

    <div class="mobile-nav-backdrop" id="mobileNavBackdrop"></div>
    <nav class="mobile-nav-dropdown" id="mobileNav" aria-hidden="true">
        <div class="mnav-header">
            <span class="mnav-header__title">Menu</span>
            <button class="mnav-close" id="mobileNavClose" aria-label="Fermer le menu">
                <span class="material-symbols-outlined">close</span>
            </button>
        </div>
        <div class="mnav-links">
            <a href="https://www.roblox.com/fr/games/2753915549/Blox-Fruits" class="mnav-link">
                <span class="material-symbols-outlined mnav-link__icon">sports_esports</span> Jouer
            </a>
            <a href="../index.html" class="mnav-link nav-news active">
                <span class="material-symbols-outlined mnav-link__icon">newspaper</span> News
            </a>
            <a href="../neo_bulletin.html" class="mnav-link nav-leaks">
                <span class="material-symbols-outlined mnav-link__icon">key</span> Leaks
            </a>
            <a href="../archives.html" class="mnav-link">
                <span class="material-symbols-outlined mnav-link__icon">inventory_2</span> Archive
            </a>
        </div>
    </nav>

    <main class="bulletin-container">

        <div class="blue-banner">${esc(opts.bannerText || ('The Blox Bulletin #' + n))}</div>

        <div class="hero-image-wrapper">
            <img src="${heroSrc}" class="hero-image" alt="${title}">
        </div>

        <div class="journal-header">
            <h1 class="journal-title">${esc(opts.journalTitle || 'The Blox Bulletin')}</h1>
            ${subtitle ? `<p class="journal-subtitle">${subtitle}</p>` : ''}
            <div class="journal-meta">Numéro : ${n} | ${dateFr}</div>
        </div>

        <div class="dashed-line"></div>
${body}

        <div class="social-share">
            <a href="https://discord.gg/a6S6eugPn" class="td">
                <img src="../shared/discord.png" class="discord-icon" alt="Discord"> Discord
            </a>
            <a href="https://tiktok.com/@dc_neolixx" class="tt">
                <img src="../shared/tiktok.png" class="tiktok-icon" alt="TikTok"> TikTok
            </a>
            <a href="https://www.youtube.com/@Dc_neolixx" class="ty">
                <img src="../shared/youtube.png" class="youtube-icon" alt="Youtube"> Youtube
            </a>
        </div>

        <section class="bulletin-engagement" id="bulletinEngagement" aria-label="Navigation et commentaires du bulletin ${n}" data-max="${opts.num}">
            <nav class="bulletin-pagination" aria-label="Bulletin précédent et suivant"></nav>
            <section class="bulletin-comments" aria-labelledby="bulletinCommentsTitle">
                <div class="bulletin-comments__heading">
                    <h2 class="bulletin-comments__title" id="bulletinCommentsTitle">La discussion</h2>
                    <span class="bulletin-comments__count"><span data-comments-count>0</span> commentaire(s)</span>
                </div>
                <div class="bulletin-comments__compose"></div>
                <div class="bulletin-comments__list" aria-live="polite"></div>
            </section>
        </section>

        <div class="back-button-container">
            <a href="../index.html#bulletin-${n}" class="back-button">← Retour aux Actualités</a>
        </div>

    </main>

<script>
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

    window.addEventListener('scroll', () => {
        const header = document.querySelector('.site-header');
        const darkZones = document.querySelectorAll('.blue-banner, .hero-image');
        let isOverDarkZone = false;
        const headerCenter = header.getBoundingClientRect().top + (header.offsetHeight / 2);
        darkZones.forEach(zone => {
            const rect = zone.getBoundingClientRect();
            if (headerCenter >= rect.top && headerCenter <= rect.bottom) isOverDarkZone = true;
        });
        if (isOverDarkZone) header.classList.add('nav-light-text');
        else header.classList.remove('nav-light-text');
    });
    window.dispatchEvent(new Event('scroll'));

    function toggleDarkMode() {
        const isDark = !document.body.classList.contains('dark-mode');
        document.body.classList.toggle('dark-mode', isDark);
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        localStorage.setItem('blox_dark_mode', isDark);
        localStorage.setItem('blox_theme', isDark ? 'dark' : 'light');
        document.getElementById('darkModeToggle').textContent = isDark ? 'light_mode' : 'dark_mode';
    }
    (function() {
        const dark = localStorage.getItem('blox_dark_mode') === 'true' || localStorage.getItem('blox_theme') === 'dark';
        if (dark) {
            document.body.classList.add('dark-mode');
            document.documentElement.setAttribute('data-theme', 'dark');
            var el = document.getElementById('darkModeToggle');
            if (el) el.textContent = 'light_mode';
        } else {
            document.documentElement.setAttribute('data-theme', 'light');
        }
    })();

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
        const stats = document.getElementById('searchStats');
        stats.textContent = '';
        if (!q) return;
        const root = document.querySelector('main.main-content, main.bulletin-container, .bulletin-container') || document.body;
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
            closeSearch(true);
        } else {
            stats.textContent = 'Aucun résultat';
        }
    }
</script>

<div id="searchOverlay" class="search-overlay" onclick="if(event.target===this)closeSearch()">
    <div class="search-container">
        <div class="search-bar">
            <span class="material-symbols-outlined search-icon" style="font-size:22px;color:#999;flex-shrink:0">search</span>
            <input id="searchInput" type="text" placeholder="Rechercher&#8230;" onkeydown="if(event.key==='Escape')closeSearch();if(event.key==='Enter'){event.preventDefault();executeSearch()}">
            <button class="search-go-btn" onclick="executeSearch()">Chercher</button>
            <button class="search-close-btn" onclick="closeSearch()">&#10005;</button>
        </div>
        <div id="searchStats" class="search-stats"></div>
    </div>
</div>

    <script>
    const DISCORD_CLIENT_ID   = '1517793695573999646';
    const DISCORD_REDIRECT_URI = window.location.href.split('#')[0].split('?')[0];
    const DISCORD_SCOPE        = 'identify';
    const DISCORD_TOKEN_KEY    = 'bloxbulletin_discord_token';
    const DISCORD_USER_KEY     = 'bloxbulletin_discord_user';
    function _discordLogin() {
        const params = new URLSearchParams({
            client_id: DISCORD_CLIENT_ID, redirect_uri: DISCORD_REDIRECT_URI,
            response_type: 'token', scope: DISCORD_SCOPE,
        });
        window.location.href = 'https://discord.com/api/oauth2/authorize?' + params.toString();
    }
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
    </script>
    <script src="../shared/site-experience.js"></script>
    <script src="../shared/bulletin-lightbox.js"></script>
    <script src="../astuces/astuces.js"></script>
    <script src="../shared/profile-preferences.js"></script>
    <script src="../shared/bulletin-engagement.js"></script>
    <script src="../shared/bulletin-editor.js?v=20261025-resize-4"></script>
    <script src="../shared/site-stats.js"></script>
</body>
</html>`;
    }

    /* ── Injection carte spéciale dans index.html (texte) ── */
    function specialCardEntry(num, theme) {
        const n = fmtNum(num);
        if (theme === 'halloween') {
            return `"${n}": { className: "halloween-card", badge: "#${n}", status: "HALLOWEEN", eyebrow: "Halloween Event", title: "BULLETIN #${n}", button: "Ouvrir la porte" },`;
        }
        if (theme === 'valentine') {
            return `"${n}": { className: "valentine-card", badge: "#${n}", status: "SAINT-VALENTIN", eyebrow: "Saint-Valentin", title: "BULLETIN #${n}", button: "Lire la lettre" },`;
        }
        return null;
    }

    function patchIndexHtml(src, entry) {
        let out = src;
        // Carte spéciale (objet specialCards)
        if (entry) {
            const re = /(const\s+specialCards\s*=\s*\{)/;
            if (re.test(out)) out = out.replace(re, '$1\n            ' + entry);
        }
        return out;
    }

    /* Insère une ligne à la FIN d'un tableau `const X = [ ... ];` */
    function _appendToArray(src, constName, line) {
        const startRe = new RegExp(`const\\s+${constName}\\s*=\\s*\\[`);
        const m = startRe.exec(src);
        if (!m) return src;
        const startIdx = m.index + m[0].length;
        const endIdx = src.indexOf('];', startIdx);
        if (endIdx === -1) return src;
        return src.slice(0, endIdx) + `            ${line}\n        ` + src.slice(endIdx);
    }

    /* Ajoute une clé à la FIN d'un objet `const X = { ... };` sur une seule ligne */
    function _appendToObject(src, constName, keyValue) {
        const startRe = new RegExp(`const\\s+${constName}\\s*=\\s*\\{`);
        const m = startRe.exec(src);
        if (!m) return src;
        const startIdx = m.index + m[0].length;
        const endIdx = src.indexOf('};', startIdx);
        if (endIdx === -1) return src;
        const before = src.slice(0, endIdx).replace(/[\s,]*$/, '');
        return before + keyValue + '\n        ' + src.slice(endIdx);
    }

    function _addToSpecialNums(src, num) {
        const n = fmtNum(num);
        const re = /(const\s+specialNums\s*=\s*new Set\(\[)([^\]]*)(\]\))/;
        if (!re.test(src) || new RegExp(`"${n}"`).test(src.match(re)[2])) return src;
        return src.replace(re, (m, a, list, c) => `${a}${list}${list.trim() ? ',' : ''}"${n}"${c}`);
    }

    function patchArchivesHtml(src, num, dateIso, theme, imgPath) {
        const n = fmtNum(num);
        if (src.includes(`num: "${n}"`)) return src;
        const img = imgPath || `./${n}/img/hero.jpg`;
        let out = _appendToArray(src, 'bulletins',
            `{ num: "${n}", img: "${img}", href: "./${n}/bulletin-${n}.html", date: "${dateIso}" },`);
        out = _appendToObject(out, 'bulletinDates', `,"${n}":"${dateIso}"`);
        if (theme) out = _addToSpecialNums(out, n);
        return out;
    }

    function patchSourcesJson(src, num) {
        let data;
        try { data = JSON.parse(src); } catch (e) { return src; }
        if (typeof data.last_bulletin_num === 'number' && num > data.last_bulletin_num) {
            data.last_bulletin_num = num;
        }
        return JSON.stringify(data, null, 2) + '\n';
    }

    function patchPrevBulletinEngagement(src, num) {
        const re = /(<section class="bulletin-engagement"[^>]*?)(\s*data-max="\d+")?(\s*id="bulletinEngagement")/;
        if (!re.test(src)) return src;
        return src.replace(re, (m, p1, _dm, p3) => `${p1} data-max="${fmtNum(num)}"${p3}`);
    }

    /* ── Retrait d'un bulletin de index/archives ── */
    function removeIndexBulletin(src, num) {
        const n = fmtNum(num);
        let out = src;
        // entrée du tableau bulletins
        out = out.replace(new RegExp(`[ \\t]*\\{\\s*num:\\s*"${n}"[\\s\\S]*?\\},[ \\t]*\\n?`, 'g'), '');
        // entrée specialCards
        out = out.replace(new RegExp(`[ \\t]*"${n}":\\s*\\{[^{}]*\\},?[ \\t]*\\n?`, 'g'), '');
        return out;
    }

    function removeArchivesBulletin(src, num) {
        const n = fmtNum(num);
        let out = src.replace(new RegExp(`[ \\t]*\\{\\s*num:\\s*"${n}"[\\s\\S]*?\\},[ \\t]*\\n?`, 'g'), '');
        // retire la date du mapping
        out = out.replace(new RegExp(`\\s*,?"${n}"\\s*:\\s*"[^"]*"`, 'g'), '');
        // retire des éditions spéciales
        out = out.replace(new RegExp(`(const\\s+specialNums\\s*=\\s*new Set\\(\\[)([^\\]]*)(\\]\\))`), (m, a, list, c) => {
            const items = list.split(',').map(x => x.trim()).filter(x => x && x !== `"${n}"`);
            return a + items.join(',') + c;
        });
        return out;
    }

    /* ── Publication via le Worker ── */
    async function callUpdateRelay(action, payload) {
        let token = null;
        try {
            const raw = localStorage.getItem('bloxbulletin_discord_token');
            if (raw) token = JSON.parse(raw).token;
        } catch (e) { /* ignore */ }
        const res = await fetch(RELAY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, discordAccessToken: token, ...payload })
        });
        let data = null;
        try { data = await res.json(); } catch (e) { /* ignore */ }
        if (!res.ok || (data && data.ok === false)) {
            let msg = (data && (data.error || data.message)) || ('HTTP ' + res.status);
            if (/Action (Git )?inconnue|Action inconnue/i.test(msg)) {
                msg = '⚠️ Worker Cloudflare pas à jour. Ouvre Cloudflare → Workers → blox-update-relay → colle le contenu de cloudflare-worker/update-relay.js → Deploy. Puis crée un KV namespace « UPLOAD_SESSIONS » et lie-le dans Bindings.';
            } else if (/trop volumineuse/i.test(msg)) {
                msg = '⚠️ Worker Cloudflare pas à jour (ancienne limite). Redéploie update-relay.js avec les nouvelles actions gitBase/gitBlob/gitCommit.';
            } else if (/Reconnecte-toi/i.test(msg)) {
                msg = 'Session Discord expirée. Reconnecte-toi dans Paramètres → Profil Discord.';
            } else if (/GITHUB_/i.test(msg)) {
                msg = msg + ' — (diagnostic complet dans la console du navigateur)';
            } else if (!data?.error && /401|403/i.test(String(res.status))) {
                msg = 'Accès refusé (' + res.status + '). Vérifie ton login Discord.';
            }
            throw new Error(msg);
        }
        return data;
    }

    /* ── Form state helpers ── */
    let _defaultCssCache = null;
    function _sharedBase() {
        // index.html est à la racine ; les bulletins sont dans NNN/
        return /\/\d{3}\//.test(location.pathname) ? '../shared/' : './shared/';
    }
    async function loadDefaultCss() {
        if (_defaultCssCache) return _defaultCssCache;
        const res = await fetch(_sharedBase() + 'bulletin-default.css');
        if (!res.ok) throw new Error('CSS par défaut introuvable (' + res.status + ')');
        _defaultCssCache = await res.text();
        return _defaultCssCache;
    }

    async function loadThemeCss(theme) {
        if (!theme) return '';
        const res = await fetch(_sharedBase() + 'bulletin-theme-' + theme + '.css');
        return res.ok ? res.text() : '';
    }

    async function fetchText(url) {
        try {
            const res = await fetch(url);
            return res.ok ? res.text() : null;
        } catch (e) { return null; }
    }

    /* ── Build full publish payload ── */
    async function buildPayload(form) {
        const n = parseInt(form.num, 10);
        if (!n || n < 1 || n > MAX_NUM) throw new Error('Numéro invalide (1–' + MAX_NUM + ')');
        const num = fmtNum(n);
        const dateIso = form.date || new Date().toISOString().slice(0, 10);

        // Les aperçus utilisent des blob: URL. À la publication, on remplace
        // chaque image téléchargée par son chemin définitif dans NNN/img/.
        const publishBlock = (block, dest) => {
            if (!block) return block;
            const file = block.file || null;
            const preview = block.image || block.remoteUrl || null;
            return { ...block, file, image: file ? dest : preview };
        };
        const publishArticles = (form.articles || []).map((a, i) => {
            const files = Array.isArray(a.files) && a.files.length ? a.files : (a.file ? [a.file] : []);
            const previews = Array.isArray(a.images) && a.images.length ? a.images : (a.image ? [a.image] : []);
            const count = Math.max(files.length, previews.length);
            const publishedImages = [];
            for (let j = 0; j < count; j++) {
                if (files[j]) publishedImages.push(`img/article-${i + 1}-${j + 1}.jpg`);
                else if (previews[j]) publishedImages.push(previews[j]);
            }
            return { ...a, file: files[0] || null, files, image: publishedImages[0] || null, images: publishedImages };
        });

        const heroPublish = form.heroFile
            ? 'img/hero.jpg'
            : (form.heroUrl || (form.heroImg && !String(form.heroImg).startsWith('blob:') ? form.heroImg : null));

        const html = buildBulletinHtml({
            num: n,
            title: form.journalTitle || 'Le Bulletin Blox #' + num,
            subtitle: form.subtitle,
            journalTitle: form.journalTitle || 'The Blox Bulletin',
            bannerText: form.bannerText,
            author: form.author,
            dateFr: formatDateFR(dateIso),
            theme: form.theme || null,
            hero: heroPublish,
            wanted: publishBlock(form.wanted, 'img/wanted.jpg'),
            articles: publishArticles,
            side: publishBlock(form.side, 'img/side.jpg'),
            box: publishBlock(form.box, 'img/box.jpg')
        });

        const baseCss = await loadDefaultCss();
        const themeCss = await loadThemeCss(form.theme);
        const css = baseCss + (themeCss ? '\n\n/* ── Thème ' + form.theme + ' ── */\n' + themeCss : '');

        const files = [
            { path: `${num}/bulletin-${num}.html`, content: html, encoding: 'utf-8' },
            { path: `${num}/bulletin-${num}.css`, content: css, encoding: 'utf-8' }
        ];

        const images = [
            { key: 'hero', file: form.heroFile, dest: `${num}/img/hero.jpg`, maxDim: 1800, quality: 0.86 },
            { key: 'wanted', file: form.wanted && form.wanted.file, dest: `${num}/img/wanted.jpg`, maxDim: 1600, quality: 0.85 },
            { key: 'side', file: form.side && form.side.file, dest: `${num}/img/side.jpg`, maxDim: 1200, quality: 0.84 },
            { key: 'box', file: form.box && form.box.file, dest: `${num}/img/box.jpg`, maxDim: 1200, quality: 0.85 }
        ];
        (form.articles || []).forEach((a, i) => {
            const articleFiles = Array.isArray(a.files) && a.files.length ? a.files : (a.file ? [a.file] : []);
            articleFiles.forEach((file, j) => {
                if (!file) return;
                images.push({
                    key: 'art' + i + '-' + j,
                    file,
                    dest: `${num}/img/article-${i + 1}-${j + 1}.jpg`,
                    maxDim: 1400,
                    quality: 0.85
                });
            });
        });
        let heroCardImg = heroPublish && /^https?:\/\//i.test(heroPublish) ? heroPublish : null;
        let totalChars = html.length + css.length;
        // Budget global généreux : chaque image peut monter jusqu'à 900 Ko
        // de base64 (≈ 675 Ko de JPEG), largement sous la limite du Worker.
        // On garde une marge pour ne pas créer de bulletins trop lourds.
        const totalBudget = 8_000_000;
        const imageCount = images.filter((img) => img.file).length;
        let imageIndex = 0;
        for (const img of images) {
            if (!img.file) continue;
            imageIndex++;
            const remaining = totalBudget - totalChars;
            const maxChars = Math.max(180000, Math.min(900000, Math.floor(remaining / Math.max(1, imageCount - imageIndex + 1))));
            const { dataUrl } = await compressImage(img.file, img.maxDim, img.quality, maxChars);
            totalChars += dataUrl.length;
            files.push({ path: img.dest, content: dataUrl, encoding: 'base64-dataurl' });
            if (img.key === 'hero') heroCardImg = './' + img.dest;
            if (!heroCardImg) heroCardImg = './' + img.dest;
        }
        if (totalChars > totalBudget) {
            throw new Error('Trop d\'images pour une seule publication (' + Math.round(totalChars / 1024) + ' Ko). Réduis le nombre ou la taille des images.');
        }

        const [indexSrc, archivesSrc, sourcesSrc, prevSrc] = await Promise.all([
            fetchText('./index.html'),
            fetchText('./archives.html'),
            fetchText('./sources.json'),
            fetchText(`./${fmtNum(Math.max(1, n - 1))}/bulletin-${fmtNum(Math.max(1, n - 1))}.html`)
        ]);

        const entry = specialCardEntry(n, form.theme);
        if (indexSrc) {
            let patched = patchIndexHtml(indexSrc, entry);
            // Les bulletins sont stockés du plus ancien au plus récent :
            // on ajoute à la FIN (l'affichage inverse l'ordre).
            if (!patched.includes(`num: "${num}"`)) {
                patched = _appendToArray(patched, 'bulletins',
                    `{ num: "${num}", img: "${heroCardImg || './' + num + '/img/hero.jpg'}", href: "./${num}/bulletin-${num}.html", date: "${dateIso}" },`);
            }
            files.push({ path: 'index.html', content: patched, encoding: 'utf-8', overwrite: true });
        }
        if (archivesSrc) {
            files.push({ path: 'archives.html', content: patchArchivesHtml(archivesSrc, n, dateIso, form.theme, heroCardImg), encoding: 'utf-8', overwrite: true });
        }
        if (sourcesSrc) {
            files.push({ path: 'sources.json', content: patchSourcesJson(sourcesSrc, n), encoding: 'utf-8', overwrite: true });
        }
        if (prevSrc && n > 1) {
            const prevNum = fmtNum(n - 1);
            files.push({
                path: `${prevNum}/bulletin-${prevNum}.html`,
                content: patchPrevBulletinEngagement(prevSrc, n),
                encoding: 'utf-8',
                overwrite: true
            });
        }

        return { num, dateIso, theme: form.theme || null, files };
    }

    /* ── Preview ── */
    async function buildPreviewCss(form) {
        const parts = [];
        try { parts.push(await loadDefaultCss()); } catch (e) { /* fallback minimal */ }
        try {
            const themeCss = await loadThemeCss(form.theme);
            if (themeCss) parts.push('/* thème ' + form.theme + ' */\n' + themeCss);
        } catch (e) { /* ignore */ }
        // assets communs (lightbox / engagement / astuces) — chemins depuis la page hôte
        const rootBase = location.pathname.replace(/[^/]*$/, '');
        for (const path of [
            _sharedBase() + 'bulletin-lightbox.css',
            rootBase + 'astuces/astuces.css',
            _sharedBase() + 'bulletin-engagement.css',
            _sharedBase() + 'site-experience.css'
        ]) {
            try {
                const res = await fetch(path);
                if (res.ok) parts.push(await res.text());
            } catch (e) { /* ignore */ }
        }
        return parts.join('\n\n');
    }

    async function renderPreview(iframe, form) {
        let html = buildBulletinHtml({
            num: parseInt(form.num, 10) || 26,
            title: form.journalTitle || 'Le Bulletin Blox',
            subtitle: form.subtitle,
            journalTitle: form.journalTitle || 'The Blox Bulletin',
            bannerText: form.bannerText,
            author: form.author,
            dateFr: form.date ? formatDateFR(form.date) : formatDateFR(new Date().toISOString().slice(0, 10)),
            theme: form.theme || null,
            hero: form.heroPreview || form.heroUrl || null,
            wanted: form.wanted,
            articles: (form.articles || []).map(a => ({
                ...a,
                image: a.image || null
            })),
            side: form.side,
            box: form.box
        });

        // Inline le CSS du bulletin (le fichier NNN/bulletin-NNN.css n'existe
        // pas encore) + les CSS partagés, pour que l'aperçu soit fidèle.
        const inlineCss = await buildPreviewCss(form);
        html = html
            .replace(/<link rel="stylesheet" href="\.\/bulletin-[^"]+">\s*/g, '')
            .replace(/<link rel="stylesheet" href="\.\.\/shared\/bulletin-theme-[^"]+">\s*/g, '')
            .replace(/<link rel="stylesheet" href="\.\.\/shared\/bulletin-lightbox\.css">\s*/g, '')
            .replace(/<link rel="stylesheet" href="\.\.\/astuces\/astuces\.css">\s*/g, '')
            .replace(/<link rel="stylesheet" href="\.\.\/shared\/bulletin-engagement\.css">\s*/g, '')
            .replace(/<link rel="stylesheet" href="\.\.\/shared\/site-experience\.css">\s*/g, '')
            .replace(/(<meta charset="utf-8">)/, `$1\n    <base href="${_previewBaseHref()}">`)
            .replace('</head>', `    <style>\n${inlineCss}\n    </style>\n</head>`);

        const doc = iframe.contentDocument;
        doc.open();
        doc.write(html);
        doc.close();

        // fallback thème si le CSS de thème n'a pas pu être fetché
        if (form.theme === 'halloween' && !inlineCss.includes('theme-halloween') && !inlineCss.includes('--orange')) {
            const s = doc.createElement('style');
            s.textContent = `
                body { background: #0d0505 !important; color: #e8dcc8; }
                .blue-banner { background: linear-gradient(135deg,#1a0505,#3a0a0a,#0d0d0d,#2a0a00) !important; color:#ff9500 !important; font-family:Creepster,cursive !important; border:2px solid #ff6a00; border-radius:14px; text-shadow:0 0 20px #ff6a00; }
                .journal-title { color:#ff9500 !important; font-family:Creepster,cursive !important; text-shadow:0 0 20px #ff6a00,2px 2px 0 #000; }
                .wanted-box, .right-col { background:rgba(20,10,20,0.85) !important; border-color:rgba(255,106,0,0.25) !important; }
                h2 { color:#ff9500 !important; border-bottom-color:rgba(255,106,0,0.35) !important; }
            `;
            doc.head.appendChild(s);
        } else if (form.theme === 'valentine' && !inlineCss.includes('theme-valentine') && !inlineCss.includes('--rose')) {
            const s = doc.createElement('style');
            s.textContent = `
                body { background: linear-gradient(170deg,#1a0a0f,#2d0a1e 30%,#3d1025 60%,#1a0a0f) !important; color:#f0d0d8 !important; }
                .blue-banner { background: linear-gradient(135deg,#8b0000,#c2185b,#d4a017,#c2185b,#8b0000) !important; background-size:300% auto !important; }
                .journal-title { color:#ffd700 !important; }
                .wanted-box, .right-col { background:rgba(40,5,20,0.85) !important; border-color:rgba(255,55,95,0.4) !important; }
                h2 { color:#ff8aa8 !important; border-bottom-color:rgba(255,55,95,0.5) !important; }
            `;
            doc.head.appendChild(s);
        }
    }

    function _previewBaseHref() {
        // Depuis index.html (racine) on simule un sous-dossier NNN/ pour que
        // les chemins ../shared/… et ../BF_news.png du template résolvent.
        const dir = location.pathname.replace(/[^/]*$/, '');
        return location.origin + dir + '000/';
    }

    /* ── UI ── */
    function ensureStyles() {
        if (document.getElementById('bcStyles')) return;
        const css = `
/* ── Overlay ── */
.bcx-overlay{position:fixed;inset:0;z-index:99990;background:rgba(4,7,20,.68);backdrop-filter:blur(22px) saturate(1.45);-webkit-backdrop-filter:blur(22px) saturate(1.45);display:flex;align-items:flex-start;justify-content:center;padding:20px 16px;opacity:0;pointer-events:none;transition:opacity .3s}
.bcx-overlay.is-active{opacity:1;pointer-events:auto}

/* ── Panel ── */
.bcx-panel{position:relative;width:min(1000px,100%);max-height:calc(100vh - 40px);overflow-y:auto;background:radial-gradient(ellipse at 8% 0%,rgba(255,65,80,.13),transparent 38%),radial-gradient(ellipse at 100% 10%,rgba(85,120,255,.16),transparent 40%),rgba(17,20,35,.88);border:1px solid rgba(255,255,255,.17);border-radius:24px;color:#f1f3ff;font-family:Inter,sans-serif;box-shadow:0 36px 110px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.18);-webkit-backdrop-filter:blur(30px) saturate(1.5);backdrop-filter:blur(30px) saturate(1.5)}
.bcx-panel::-webkit-scrollbar{width:5px}
.bcx-panel::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.1);border-radius:5px}

/* ── Header ── */
.bcx-head{display:flex;align-items:center;justify-content:space-between;padding:17px 24px;border-bottom:1px solid rgba(255,255,255,.11);position:sticky;top:0;background:linear-gradient(110deg,rgba(255,70,85,.13),rgba(255,255,255,.055) 45%,rgba(82,120,255,.13));-webkit-backdrop-filter:blur(24px);backdrop-filter:blur(24px);z-index:2;border-radius:24px 24px 0 0}
.bcx-head::after{content:'';position:absolute;left:4%;right:4%;bottom:-1px;height:1px;background:linear-gradient(90deg,transparent,rgba(255,90,105,.58),rgba(150,175,255,.55),transparent);pointer-events:none}
.bcx-title{font-size:16px;font-weight:900;margin:0;letter-spacing:.2px;display:flex;align-items:center;gap:8px;color:#fff}
.bcx-title-icon{width:30px;height:30px;border-radius:9px;background:linear-gradient(140deg,rgba(255,218,0,.19),rgba(255,255,255,.06));border:1px solid rgba(255,218,0,.27);display:grid;place-items:center;font-size:15px;flex-shrink:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}
.bcx-title-num{font-size:12px;font-weight:700;color:#ffe66a;background:rgba(255,218,0,.1);border:1px solid rgba(255,218,0,.24);border-radius:8px;padding:4px 9px;letter-spacing:.5px}
.bcx-base-block__label{font-size:10px;font-weight:800;color:rgba(220,228,255,.64);text-transform:uppercase;letter-spacing:1px;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.09)}
.bcx-close{width:34px;height:34px;border-radius:11px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.075);color:rgba(240,244,255,.75);font-size:16px;cursor:pointer;transition:all .2s;display:grid;place-items:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
.bcx-close:hover{background:rgba(255,60,60,0.18);color:#ff6b6b;border-color:rgba(255,60,60,0.25)}

/* ── Body ── */
.bcx-body{padding:22px 24px 28px}

/* ── Bloc infos de base ── */
.bcx-base-block{background:linear-gradient(145deg,rgba(255,255,255,.075),rgba(255,255,255,.025));border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:17px 18px 5px;margin-bottom:18px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}
.bcx-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media(max-width:700px){.bcx-grid{grid-template-columns:1fr}}

/* ── Champs ── */
.bcx-field{display:flex;flex-direction:column;gap:5px;margin-bottom:12px}
.bcx-field label{font-size:10.5px;font-weight:750;color:rgba(204,215,255,.66);text-transform:uppercase;letter-spacing:.7px}
.bcx-field input[type="text"],
.bcx-field input[type="number"],
.bcx-field input[type="date"],
.bcx-field input[type="url"],
.bcx-field textarea,
.bcx-field select{background:rgba(255,255,255,.065);border:1px solid rgba(255,255,255,.13);border-radius:11px;padding:10px 13px;color:#edf0ff;font-family:Inter,sans-serif;font-size:13.5px;outline:none;transition:border-color .2s,background .2s,box-shadow .2s;width:100%;box-sizing:border-box;box-shadow:inset 0 1px 0 rgba(255,255,255,.06)}
.bcx-field input[type="text"]:focus,
.bcx-field input[type="number"]:focus,
.bcx-field input[type="date"]:focus,
.bcx-field input[type="url"]:focus,
.bcx-field textarea:focus{border-color:rgba(135,164,255,.75);background:rgba(110,140,255,.08);box-shadow:0 0 0 3px rgba(110,140,255,.14)}
.bcx-import-field{margin-bottom:14px}
.bcx-urlbox{display:flex;align-items:center;gap:10px;padding:6px 6px 6px 14px;border-radius:14px;background:linear-gradient(135deg,rgba(18,23,48,.92),rgba(9,12,28,.94));border:1px solid rgba(135,164,255,.32);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 8px 24px rgba(0,0,0,.22);transition:border-color .2s,box-shadow .2s,background .2s}
.bcx-urlbox:focus-within{border-color:rgba(255,218,0,.68);background:linear-gradient(135deg,rgba(24,28,54,.96),rgba(12,15,32,.96));box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 0 0 3px rgba(255,218,0,.13),0 10px 30px rgba(0,0,0,.28)}
.bcx-urlbox__icon{font-size:16px;line-height:1;flex-shrink:0;filter:drop-shadow(0 0 7px rgba(255,218,0,.35));opacity:.9}
.bcx-import-field .bcx-urlbox input.bcx-url-input{flex:1;min-width:0;width:auto;padding:10px 2px;background:transparent;border:none;border-radius:0;box-shadow:none;color:#f2f5ff;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;letter-spacing:.1px;outline:none}
.bcx-urlbox__paste{flex-shrink:0;border:1px solid rgba(255,218,0,.28);border-radius:10px;padding:8px 14px;background:linear-gradient(135deg,rgba(255,218,0,.92),rgba(255,190,0,.92));color:#17130a;font:800 11.5px Inter,sans-serif;text-transform:uppercase;letter-spacing:.45px;cursor:pointer;box-shadow:0 3px 12px rgba(255,200,0,.2),inset 0 1px 0 rgba(255,255,255,.35);transition:transform .18s,box-shadow .18s,filter .18s}
.bcx-urlbox__paste:hover{transform:translateY(-1px);filter:brightness(1.05);box-shadow:0 5px 18px rgba(255,200,0,.3),inset 0 1px 0 rgba(255,255,255,.35)}
.bcx-urlbox__paste:active{transform:translateY(0)}
.bcx-field input[type="file"]{display:block;width:100%;min-width:0;box-sizing:border-box;color:rgba(230,235,255,.68);font:12px Inter,sans-serif;padding:7px 9px;background:rgba(7,10,24,.25);border:1px solid rgba(255,255,255,.12);border-radius:11px;cursor:pointer;transition:border-color .18s,background .18s,box-shadow .18s}
.bcx-field input[type="file"]:hover{border-color:rgba(155,175,255,.35);background:rgba(255,255,255,.055)}
.bcx-field input[type="file"]::file-selector-button{margin-right:11px;padding:7px 12px;border:1px solid rgba(170,187,255,.3);border-radius:8px;color:#f3f5ff;background:linear-gradient(135deg,rgba(91,119,255,.32),rgba(255,255,255,.09));font:700 11px Inter,sans-serif;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.14);transition:background .18s,border-color .18s}
.bcx-field input[type="file"]::file-selector-button:hover{background:linear-gradient(135deg,rgba(255,65,80,.42),rgba(91,119,255,.34));border-color:rgba(210,220,255,.48)}
.bcx-field input[type="date"]{color-scheme:dark;min-height:40px}
.bcx-field input[type="date"]::-webkit-calendar-picker-indicator{cursor:pointer;opacity:.8;filter:invert(1) brightness(1.25);padding:3px;border-radius:5px}
.bcx-field input[type="date"]::-webkit-calendar-picker-indicator:hover{background:rgba(255,255,255,.12);opacity:1}
.bcx-field textarea{min-height:88px;resize:vertical;line-height:1.55}
.bcx-field input::placeholder,.bcx-field textarea::placeholder{color:rgba(197,207,241,.35)}
.bcx-import-field .bcx-urlbox input.bcx-url-input::placeholder{color:rgba(167,180,220,.42)}

/* ── Toolbar markdown ── */
.bcx-mdbar{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 7px;padding:7px;background:rgba(5,8,20,.24);border:1px solid rgba(255,255,255,.08);border-radius:12px}
.bcx-mdbar button{min-height:30px;background:linear-gradient(145deg,rgba(255,255,255,.09),rgba(255,255,255,.035));border:1px solid rgba(255,255,255,.12);color:rgba(230,235,255,.78);border-radius:8px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;transition:all .16s;font-family:Inter,sans-serif;box-shadow:inset 0 1px 0 rgba(255,255,255,.07)}
.bcx-mdbar button:hover{background:linear-gradient(120deg,rgba(255,65,80,.32),rgba(91,119,255,.3));border-color:rgba(180,195,255,.35);color:#fff;transform:translateY(-1px)}
.bcx-field input:focus-visible,.bcx-field textarea:focus-visible,.bcx-field select:focus-visible,.bcx-mdbar button:focus-visible,.bcx-btn:focus-visible{outline:2px solid rgba(139,169,255,.8);outline-offset:2px}

/* ── Sections ── */
.bcx-section{border:1px solid rgba(255,255,255,.11);border-radius:18px;padding:17px 18px;margin-bottom:15px;background:linear-gradient(145deg,rgba(255,255,255,.055),rgba(255,255,255,.018));box-shadow:inset 0 1px 0 rgba(255,255,255,.055)}
.bcx-section h3{margin:0 0 14px;font-size:11px;font-weight:800;color:rgba(220,228,255,.76);text-transform:uppercase;letter-spacing:.8px;display:flex;align-items:center;gap:7px}
.bcx-section h3::before{content:'';display:inline-block;width:3px;height:14px;border-radius:2px;background:linear-gradient(180deg,#ff6575,#839cff);flex-shrink:0;box-shadow:0 0 10px rgba(116,139,255,.4)}

/* ── Thèmes ── */
.bcx-checks{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 14px}
.bcx-check{display:flex;align-items:center;gap:7px;cursor:pointer;font-size:13px;color:#b0b8d0;padding:8px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.07);background:rgba(255,255,255,0.03);transition:all .18s;user-select:none}
.bcx-check:hover{background:rgba(255,255,255,0.07);border-color:rgba(255,255,255,0.12);color:#fff}
.bcx-check input{accent-color:#ffd900;width:15px;height:15px;flex-shrink:0}
.bcx-theme-preview{width:100%;height:80px;border-radius:12px;border:1.5px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:center;font-family:'Luckiest Guy',cursive;font-size:15px;letter-spacing:1.5px;transition:all .3s}
.bcx-theme-preview.preview-halloween{background:linear-gradient(135deg,#1a0505,#3a0a0a,#0d0d0d);color:#ff9500;font-family:Creepster,cursive;border-color:rgba(255,106,0,0.45);text-shadow:0 0 14px #ff6a00;box-shadow:0 0 24px rgba(255,106,0,0.15)}
.bcx-theme-preview.preview-valentine{background:linear-gradient(135deg,#8b0000,#c2185b,#d4a017,#c2185b);color:#fff;text-shadow:0 0 10px rgba(255,20,80,0.5);border-color:rgba(255,48,96,0.4);box-shadow:0 0 24px rgba(255,20,80,0.15)}
.bcx-theme-preview.preview-default{background:linear-gradient(135deg,#175ec2,#2980d4,#175ec2);color:#fff;box-shadow:0 0 20px rgba(23,94,194,0.2)}

/* ── Actions ── */
.bcx-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.06)}
.bcx-btn{border:1px solid rgba(255,255,255,0.09);border-radius:12px;padding:11px 20px;font-weight:800;font-size:13px;cursor:pointer;font-family:Inter,sans-serif;transition:all .2s;display:inline-flex;align-items:center;gap:6px}
.bcx-btn:hover{transform:translateY(-1px);box-shadow:0 6px 20px rgba(0,0,0,0.3)}
.bcx-btn:active{transform:translateY(0)}
.bcx-btn--primary{background:linear-gradient(135deg,#ffd900,#ffbe00);color:#000;border-color:rgba(255,218,0,0.2);box-shadow:0 3px 16px rgba(255,218,0,0.25)}
.bcx-btn--ghost{background:rgba(255,255,255,0.06);color:#c0c8e0;border-color:rgba(255,255,255,0.08)}
.bcx-btn--ghost:hover{background:rgba(255,255,255,0.1);color:#fff}
.bcx-btn--danger{background:linear-gradient(135deg,#c62828,#e53935);color:#fff;border-color:rgba(255,80,80,0.15)}
.bcx-btn:disabled{opacity:.4;cursor:not-allowed;transform:none!important;box-shadow:none!important}

/* ── Status ── */
.bcx-status{margin-top:12px;font-size:12.5px;color:#6b7499;padding:10px 14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.05);min-height:16px;line-height:1.5}
.bcx-status.ok{color:#6fcf97;border-color:rgba(111,207,151,0.2);background:rgba(111,207,151,0.05)}
.bcx-status.err{color:#ff7b7b;border-color:rgba(255,123,123,0.2);background:rgba(255,123,123,0.05)}

/* ── Aperçu ── */
.bcx-preview-wrap{margin-top:16px;border:1px solid rgba(255,255,255,.15);border-radius:16px;overflow:hidden;background:rgba(255,255,255,.035);box-shadow:0 12px 32px rgba(0,0,0,.14),inset 0 1px 0 rgba(255,255,255,.08)}
.bcx-preview-bar{display:flex;justify-content:space-between;align-items:center;padding:9px 14px;background:rgba(255,255,255,.055);border-bottom:1px solid rgba(255,255,255,.09);font-size:11px;color:rgba(225,232,255,.68)}
.bcx-preview-frame{width:100%;height:420px;border:none;display:block;background:#f5f6fa}

/* ── Image label ── */
.bcx-imglabel{display:inline-flex;align-items:center;gap:6px;margin-top:3px;font-size:11.5px;color:#6b7499}
.bcx-imglabel img{width:34px;height:34px;object-fit:cover;border-radius:7px;border:1px solid rgba(255,255,255,0.12)}

/* ── Article card ── */
.bcx-article{background:rgba(100,120,255,0.04)!important;border-color:rgba(100,120,255,0.12)!important}
@media(max-width:600px){.bcx-overlay{padding:8px}.bcx-panel{max-height:calc(100vh - 16px);border-radius:18px}.bcx-head{padding:13px 15px;border-radius:18px 18px 0 0}.bcx-title{font-size:14px;gap:6px;flex-wrap:wrap}.bcx-body{padding:16px 13px 20px}.bcx-base-block,.bcx-section{padding:14px 12px}.bcx-actions .bcx-btn{flex:1;justify-content:center}.bcx-mdbar{gap:5px;padding:6px}.bcx-mdbar button{flex:1 0 auto}}
@media(prefers-reduced-motion:reduce){.bcx-overlay,.bcx-field input,.bcx-field textarea,.bcx-field select,.bcx-mdbar button,.bcx-btn{transition:none}}
`;
        const st = document.createElement('style');
        st.id = 'bcStyles';
        st.textContent = css;
        document.head.appendChild(st);
    }

    function mdBar(targetId) {
        return `<div class="bcx-mdbar">
            <button type="button" onclick="_bcMd('${targetId}','**')">Gras</button>
            <button type="button" onclick="_bcMd('${targetId}','*')">Ital</button>
            <button type="button" onclick="_bcMd('${targetId}','__')">Soul</button>
            <button type="button" onclick="_bcMd('${targetId}','~~')">Barré</button>
            <button type="button" onclick="_bcMd('${targetId}','hl')">Surligner</button>
            <button type="button" onclick="_bcMd('${targetId}','color')">Couleur</button>
        </div>`;
    }

    window._bcMd = function (id, token) {
        const ta = document.getElementById(id);
        if (ta) applyMdToken(ta, token);
    };

    let _bcState = { theme: null, sections: [] };

    function buildFormHtml(nextNum) {
        const today = new Date().toISOString().slice(0, 10);
        return `
<div class="bcx-head">
    <h2 class="bcx-title">
        <span class="bcx-title-icon">📰</span>
        Créer un bulletin
        <span class="bcx-title-num">#${fmtNum(nextNum)}</span>
    </h2>
    <button class="bcx-close" onclick="BulletinCreator.close()" aria-label="Fermer">✕</button>
</div>
<div class="bcx-body">
    <div class="bcx-section" id="bcImportSection">
        <h3>⚡ Import automatique depuis gamerrobot.com</h3>
        <div class="bcx-field bcx-import-field">
            <label for="bcImportUrl">Lien du bulletin officiel</label>
            <div class="bcx-urlbox">
                <span class="bcx-urlbox__icon" aria-hidden="true">🔗</span>
                <input id="bcImportUrl" class="bcx-url-input" type="url" placeholder="https://gamerrobot.com/blogs/news/the-blox-bulletin-026" autocomplete="off" spellcheck="false" inputmode="url">
                <button class="bcx-urlbox__paste" type="button" onclick="BulletinCreator.pasteImportUrl()">Coller</button>
            </div>
        </div>
        <div class="bcx-actions" style="margin-top:4px;padding-top:0;border-top:none">
            <button class="bcx-btn bcx-btn--primary" type="button" id="bcImportBtn" onclick="BulletinCreator.importFromUrl()">📥 Importer + traduire</button>
            <button class="bcx-btn bcx-btn--ghost" type="button" onclick="document.getElementById('bcImportUrl').value='';document.getElementById('bcImportUrl').focus()">Effacer</button>
        </div>
        <div class="bcx-status" id="bcImportStatus" style="margin-top:10px"></div>
        <p style="margin:8px 0 0;font-size:11px;line-height:1.55;color:rgba(210,220,255,.45)">
            Le contenu, les images et les auteurs sont extraits puis traduits en français. Vérifie l’aperçu avant de publier.
        </p>
    </div>

    <div class="bcx-base-block">
        <div class="bcx-base-block__label">Informations générales</div>
        <div class="bcx-grid">
            <div class="bcx-field">
                <label for="bcNum">Numéro</label>
                <input id="bcNum" type="number" min="1" max="999" value="${nextNum}">
            </div>
            <div class="bcx-field">
                <label for="bcDate">Date de publication</label>
                <input id="bcDate" type="date" value="${today}">
            </div>
            <div class="bcx-field">
                <label for="bcBanner">Texte du bandeau</label>
                <input id="bcBanner" type="text" placeholder="The Blox Bulletin #${fmtNum(nextNum)}">
            </div>
            <div class="bcx-field">
                <label for="bcJournal">Titre journal</label>
                <input id="bcJournal" type="text" value="The Blox Bulletin">
            </div>
            <div class="bcx-field" style="grid-column:1/-1">
                <label for="bcSubtitle">Sous-titre</label>
                <input id="bcSubtitle" type="text" placeholder="Un chapitre s'ouvre…">
            </div>
            <div class="bcx-field">
                <label for="bcAuthor">Auteur principal</label>
                <input id="bcAuthor" type="text" value="BloxNews">
            </div>
            <div class="bcx-field">
                <label for="bcHero">Image à la une (hero)</label>
                <input id="bcHero" type="file" accept="image/*">
                <span class="bcx-imglabel" id="bcHeroLabel"></span>
            </div>
        </div>
    </div>

    <div class="bcx-section">
        <h3>✨ Carte spéciale (index + thème du bulletin)</h3>
        <div class="bcx-checks">
            <label class="bcx-check"><input type="checkbox" id="bcThemeHalloween"> 🎃 Halloween</label>
            <label class="bcx-check"><input type="checkbox" id="bcThemeValentine"> ❤️ Saint-Valentin</label>
            <label class="bcx-check"><input type="checkbox" id="bcThemeNone" checked> ⬜ Standard</label>
        </div>
        <div class="bcx-theme-preview preview-default" id="bcThemePreview">THE BLOX BULLETIN</div>
    </div>

    <div class="bcx-section">
        <h3>📌 À la une (wanted-box)</h3>
        <div class="bcx-field">
            <label for="bcWantedTitle">Titre</label>
            <input id="bcWantedTitle" type="text" placeholder="L'ÎLE TORTUE ASSIÉGÉE…">
        </div>
        <div class="bcx-field">
            <label for="bcWantedAuthor">Par</label>
            <input id="bcWantedAuthor" type="text">
        </div>
        <div class="bcx-field">
            <label for="bcWantedImg">Image</label>
            <input id="bcWantedImg" type="file" accept="image/*">
            <span class="bcx-imglabel" id="bcWantedImgLabel"></span>
        </div>
        <div class="bcx-field">
            <label for="bcWantedBody">Corps (markdown-lite)</label>
            ${mdBar('bcWantedBody')}
            <textarea id="bcWantedBody" placeholder="**Gras**, *ital*, ==surligné==, [#hex]couleur[/]"></textarea>
        </div>
        <div class="bcx-field">
            <label for="bcWantedSummary">Résumé</label>
            <input id="bcWantedSummary" type="text">
        </div>
    </div>

    <div class="bcx-section">
        <h3>📰 Articles (colonnes)</h3>
        <div id="bcArticles"></div>
        <button class="bcx-btn bcx-btn--ghost" type="button" onclick="BulletinCreator.addArticle()">+ Ajouter un article</button>
    </div>

    <div class="bcx-section">
        <h3>🧩 Colonne latérale (right-col)</h3>
        <div class="bcx-field">
            <label for="bcSideTitle">Titre</label>
            <input id="bcSideTitle" type="text">
        </div>
        <div class="bcx-field">
            <label for="bcSideAuthor">Par</label>
            <input id="bcSideAuthor" type="text">
        </div>
        <div class="bcx-field">
            <label for="bcSideImg">Image</label>
            <input id="bcSideImg" type="file" accept="image/*">
            <span class="bcx-imglabel" id="bcSideImgLabel"></span>
        </div>
        <div class="bcx-field">
            <label for="bcSideBody">Corps (markdown-lite)</label>
            ${mdBar('bcSideBody')}
            <textarea id="bcSideBody"></textarea>
        </div>
        <div class="bcx-field">
            <label for="bcSideSummary">Résumé</label>
            <input id="bcSideSummary" type="text">
        </div>
    </div>

    <div class="bcx-section">
        <h3>🟡 Encadré (yellow-box)</h3>
        <div class="bcx-field">
            <label for="bcBoxTitle">Titre</label>
            <input id="bcBoxTitle" type="text" placeholder="ACHETEZ MAINTENANT – …">
        </div>
        <div class="bcx-field">
            <label for="bcBoxAuthor">Par (optionnel)</label>
            <input id="bcBoxAuthor" type="text">
        </div>
        <div class="bcx-field">
            <label for="bcBoxImg">Image</label>
            <input id="bcBoxImg" type="file" accept="image/*">
            <span class="bcx-imglabel" id="bcBoxImgLabel"></span>
        </div>
        <div class="bcx-field">
            <label for="bcBoxBody">Corps (markdown-lite)</label>
            ${mdBar('bcBoxBody')}
            <textarea id="bcBoxBody"></textarea>
        </div>
        <div class="bcx-field">
            <label for="bcBoxSummary">Résumé</label>
            <input id="bcBoxSummary" type="text">
        </div>
    </div>

    <div class="bcx-actions">
        <button class="bcx-btn bcx-btn--ghost" type="button" onclick="BulletinCreator.preview()">👁 Aperçu</button>
        <button class="bcx-btn bcx-btn--primary" type="button" id="bcPublishBtn" onclick="BulletinCreator.publish()">🚀 Publier le bulletin</button>
    </div>
    <div class="bcx-status" id="bcStatus"></div>

    <div class="bcx-preview-wrap">
        <div class="bcx-preview-bar"><span>Aperçu (design standard)</span><span id="bcPreviewMeta"></span></div>
        <iframe class="bcx-preview-frame" id="bcPreviewFrame" title="Aperçu bulletin"></iframe>
    </div>
</div>`;
    }

    function articleRowHtml(i) {
        return `
<div class="bcx-section bcx-article" data-i="${i}" style="background:rgba(120,140,255,0.04)">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="margin:0">Article ${i + 1}</h3>
        <button type="button" class="bcx-btn bcx-btn--danger" style="padding:6px 12px;font-size:12px" onclick="BulletinCreator.removeArticle(${i})">Retirer</button>
    </div>
    <div class="bcx-grid">
        <div class="bcx-field">
            <label>Titre</label>
            <input type="text" class="bc-art-title" placeholder="Questions aux Développeurs">
        </div>
        <div class="bcx-field">
            <label>Par</label>
            <input type="text" class="bc-art-author">
        </div>
        <div class="bcx-field" style="grid-column:1/-1">
            <label>Image</label>
            <input type="file" class="bc-art-img" accept="image/*">
            <span class="bcx-imglabel bc-art-imglabel"></span>
        </div>
    </div>
    <div class="bcx-field">
        <label>Corps (markdown-lite)</label>
        ${mdBar('bcArtBody' + i)}
        <textarea id="bcArtBody${i}" class="bc-art-body"></textarea>
    </div>
    <div class="bcx-field">
        <label>Résumé</label>
        <input type="text" class="bc-art-summary">
    </div>
</div>`;
    }

    function collectForm() {
        const num = parseInt(document.getElementById('bcNum').value, 10);
        const imported = _bcState.imported || {};
        const heroInputFile = document.getElementById('bcHero').files[0] || null;
        const heroFile = heroInputFile || imported.heroFile || null;
        const heroPreview = heroInputFile
            ? URL.createObjectURL(heroInputFile)
            : (imported.heroPreview || null);
        const heroUrl = heroFile ? null : (imported.heroUrl || null);

        const articles = [...document.querySelectorAll('.bcx-article')].map((row, i) => {
            const file = row.querySelector('.bc-art-img').files[0] || null;
            const imp = (imported.articles && imported.articles[i]) || {};
            const files = file ? [file] : (Array.isArray(imp.files) ? imp.files : []);
            const images = file ? [URL.createObjectURL(file)] : (Array.isArray(imp.images) ? imp.images : []);
            return {
                title: row.querySelector('.bc-art-title').value.trim(),
                author: row.querySelector('.bc-art-author').value.trim(),
                body: row.querySelector('.bc-art-body').value,
                summary: row.querySelector('.bc-art-summary').value.trim(),
                file: files[0] || null,
                files,
                image: images[0] || null,
                images
            };
        });

        const readBlock = (prefix, impKey) => {
            const inputFile = document.getElementById(prefix + 'Img').files[0] || null;
            const imp = imported[impKey] || {};
            const impFiles = Array.isArray(imp.files) ? imp.files : (imp.file ? [imp.file] : []);
            const file = inputFile || impFiles[0] || null;
            return {
                title: document.getElementById(prefix + 'Title').value.trim(),
                author: document.getElementById(prefix + 'Author') ? document.getElementById(prefix + 'Author').value.trim() : '',
                body: document.getElementById(prefix + 'Body').value,
                summary: document.getElementById(prefix + 'Summary').value.trim(),
                image: inputFile
                    ? URL.createObjectURL(inputFile)
                    : (imp.image || (file ? null : imp.remoteUrl) || null),
                remoteUrl: file ? null : (imp.remoteUrl || null),
                variant: imp.variant || null,
                file
            };
        };

        return {
            num,
            date: document.getElementById('bcDate').value,
            bannerText: document.getElementById('bcBanner').value.trim(),
            journalTitle: document.getElementById('bcJournal').value.trim(),
            subtitle: document.getElementById('bcSubtitle').value.trim(),
            author: document.getElementById('bcAuthor').value.trim(),
            theme: _bcState.theme || null,
            heroFile,
            heroPreview,
            heroImg: heroPreview,
            heroUrl,
            wanted: readBlock('bcWanted', 'wanted'),
            articles,
            side: readBlock('bcSide', 'side'),
            box: readBlock('bcBox', 'box')
        };
    }

    function setStatus(msg, kind) {
        const el = document.getElementById('bcStatus');
        if (!el) return;
        if (/<[a-z][\s\S]*>/i.test(msg || '')) el.innerHTML = msg || '';
        else el.textContent = msg || '';
        el.className = 'bcx-status' + (kind ? ' ' + kind : '');
    }

    function setImportStatus(msg, kind) {
        const el = document.getElementById('bcImportStatus');
        if (!el) return;
        if (/<[a-z][\s\S]*>/i.test(msg || '')) el.innerHTML = msg || '';
        else el.textContent = msg || '';
        el.className = 'bcx-status' + (kind ? ' ' + kind : '');
    }

    function isAdminForImport() {
        try {
            const raw = localStorage.getItem('bloxbulletin_discord_user');
            const user = raw ? JSON.parse(raw) : null;
            return !!(user && ADMIN_DISCORD_IDS.includes(String(user.id || '')));
        } catch { return false; }
    }

    function wireThemeChecks() {
        const h = document.getElementById('bcThemeHalloween');
        const v = document.getElementById('bcThemeValentine');
        const n = document.getElementById('bcThemeNone');
        const prev = document.getElementById('bcThemePreview');
        function sync(source) {
            if (source === 'h') { v.checked = false; n.checked = false; }
            else if (source === 'v') { h.checked = false; n.checked = false; }
            else if (source === 'n') { h.checked = false; v.checked = false; }
            if (!h.checked && !v.checked) n.checked = true;
            _bcState.theme = h.checked ? 'halloween' : (v.checked ? 'valentine' : null);
            prev.className = 'bcx-theme-preview preview-' + (_bcState.theme || 'default');
            prev.textContent = _bcState.theme === 'halloween' ? '🎃 THE BLOX BULLETIN 👻'
                : _bcState.theme === 'valentine' ? '❤ THE BLOX BULLETIN ❤'
                : 'THE BLOX BULLETIN';
        }
        h.addEventListener('change', () => sync('h'));
        v.addEventListener('change', () => sync('v'));
        n.addEventListener('change', () => sync('n'));
    }

    function wireImgLabel(inputId, labelId) {
        const inp = document.getElementById(inputId);
        const lab = document.getElementById(labelId);
        if (!inp || !lab) return;
        inp.addEventListener('change', () => {
            const f = inp.files[0];
            if (!f) { lab.innerHTML = ''; return; }
            const url = URL.createObjectURL(f);
            lab.innerHTML = `<img src="${url}" alt=""> ${esc(f.name)} (${Math.round(f.size / 1024)} Ko)`;
        });
    }

    const API = {
        isOpen: false,

        open(nextNum) {
            ensureStyles();
            let ov = document.getElementById('bcxOverlay');
            if (!ov) {
                ov = document.createElement('div');
                ov.id = 'bcxOverlay';
                ov.className = 'bcx-overlay';
                ov.innerHTML = '<div class="bcx-panel" id="bcxPanel" role="dialog" aria-modal="true" aria-label="Créer un bulletin"></div>';
                document.body.appendChild(ov);
                ov.addEventListener('click', (e) => { if (e.target === ov) API.close(); });
                document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && API.isOpen) API.close(); });
            }
            const n = nextNum || (window.BLOX_LAST_BULLETIN || 25) + 1;
            document.getElementById('bcxPanel').innerHTML = buildFormHtml(n);
            _bcState = { theme: null, articles: [], imported: { heroFile: null, heroPreview: null, heroUrl: null, wanted: {}, side: {}, box: {}, articles: [] } };
            wireThemeChecks();
            wireImgLabel('bcHero', 'bcHeroLabel');
            wireImgLabel('bcWantedImg', 'bcWantedImgLabel');
            wireImgLabel('bcSideImg', 'bcSideImgLabel');
            wireImgLabel('bcBoxImg', 'bcBoxImgLabel');
            API.addArticle();
            ov.classList.add('is-active');
            API.isOpen = true;
            setStatus('');
        },

        close() {
            const ov = document.getElementById('bcxOverlay');
            if (ov) ov.classList.remove('is-active');
            API.isOpen = false;
        },

        addArticle() {
            const wrap = document.getElementById('bcArticles');
            if (!wrap) return;
            const i = wrap.querySelectorAll('.bcx-article').length;
            wrap.insertAdjacentHTML('beforeend', articleRowHtml(i));
        },

        removeArticle(i) {
            const row = document.querySelector(`.bcx-article[data-i="${i}"]`);
            if (row) row.remove();
        },

        async pasteImportUrl() {
            const input = document.getElementById('bcImportUrl');
            if (!input) return;
            try {
                const text = await navigator.clipboard.readText();
                if (!text || !text.trim()) {
                    setImportStatus('Le presse-papiers est vide.', 'err');
                    input.focus();
                    return;
                }
                input.value = text.trim();
                input.focus();
                try { input.setSelectionRange(input.value.length, input.value.length); } catch { /* ignore */ }
                setImportStatus('Lien collé. Clique sur « Importer + traduire ».', 'ok');
            } catch {
                input.focus();
                setImportStatus('Impossible de lire le presse-papiers — colle le lien avec Cmd/Ctrl+V.', 'err');
            }
        },

        async importFromUrl() {
            if (API._importing) return;
            if (!isAdminForImport()) {
                setImportStatus('Connexion admin Discord requise.', 'err');
                return;
            }

            const urlInput = document.getElementById('bcImportUrl');
            const btn = document.getElementById('bcImportBtn');
            let url;
            try { url = normalizeImportUrl(urlInput ? urlInput.value : ''); }
            catch (e) { setImportStatus(e.message, 'err'); return; }

            API._importing = true;
            if (btn) { btn.disabled = true; btn.textContent = 'Import en cours…'; }
            setStatus('');
            try {
                setImportStatus('Téléchargement du bulletin officiel…');
                const page = await callUpdateRelay('fetchBulletinPage', { url });
                const src = extractBulletinSource(page.html || '', page.url || url);

                setImportStatus('Traduction en français…');
                const translated = await callUpdateRelay('translateBulletin', {
                    subtitle: src.subtitle,
                    footer: src.footer,
                    sections: src.sections.map((s) => ({ title: s.title, author: s.author, body: s.body }))
                });
                const tr = translated && translated.data ? translated.data : translated;
                const trSections = Array.isArray(tr.sections) ? tr.sections : [];
                if (trSections.length !== src.sections.length) {
                    throw new Error('La traduction ne correspond pas au nombre de sections extraites.');
                }

                setImportStatus('Téléchargement des images…');
                const fetchMap = new Map();
                const ensureFile = async (imageUrl, name) => {
                    if (!imageUrl) return null;
                    if (fetchMap.has(imageUrl)) return fetchMap.get(imageUrl);
                    const promise = fetchImageAsFile(imageUrl, name)
                        .then((file) => {
                            const url = URL.createObjectURL(file);
                            return { file, url, remoteUrl: imageUrl };
                        })
                        .catch((err) => {
                            console.warn('[BulletinCreator] image ignorée', imageUrl, err);
                            return { file: null, url: null, remoteUrl: imageUrl };
                        });
                    fetchMap.set(imageUrl, promise);
                    return promise;
                };

                const imported = { heroFile: null, heroPreview: null, heroUrl: null, wanted: {}, side: {}, box: {}, articles: [] };
                if (src.hero) {
                    const hero = await ensureFile(src.hero, 'hero-source.jpg');
                    imported.heroFile = hero?.file || null;
                    imported.heroPreview = hero?.url || null;
                    imported.heroUrl = hero?.file ? null : (hero?.remoteUrl || src.hero);
                }

                const cleanAuthor = (value) => String(value || '')
                    .replace(/^\s*(?:par|by)\s+/i, '')
                    .trim();
                const mapSection = async (section, i) => {
                    const fr = trSections[i] || {};
                    const images = [];
                    const files = [];
                    let firstRemote = null;
                    for (let j = 0; j < (section.images || []).length; j++) {
                        const img = await ensureFile(section.images[j], `article-${i + 1}-${j + 1}.jpg`);
                        if (img?.url) images.push(img.url);
                        else if (img?.remoteUrl) images.push(img.remoteUrl);
                        if (img?.file) files.push(img.file);
                        if (!firstRemote && img?.remoteUrl) firstRemote = img.remoteUrl;
                    }
                    return {
                        title: String(fr.title || section.title || '').trim(),
                        author: cleanAuthor(fr.author || section.author),
                        body: String(fr.body || section.body || '').trim(),
                        summary: String(fr.summary || '').trim(),
                        image: images[0] || null,
                        images,
                        file: files[0] || null,
                        files,
                        remoteUrl: firstRemote,
                        fullWidth: !!section.fullWidth,
                        sideArticle: !!section.sideArticle
                    };
                };

                const translatedSections = [];
                for (let i = 0; i < src.sections.length; i++) {
                    setImportStatus(`Téléchargement des images… (${i + 1}/${src.sections.length})`);
                    translatedSections.push(await mapSection(src.sections[i], i));
                }

                // On respecte la disposition du bulletin officiel :
                // - 1re section = story à la une
                // - dernière section "side-article" = colonne de droite
                // - section "full-width" finale = story pleine largeur (box)
                // - le reste = articles de la colonne de gauche
                imported.wanted = translatedSections[0] || {};
                const rest = translatedSections.slice(1);
                let sideIndex = -1;
                for (let i = rest.length - 1; i >= 0; i--) {
                    if (rest[i].sideArticle && !rest[i].fullWidth) { sideIndex = i; break; }
                }
                let fullIndex = -1;
                for (let i = rest.length - 1; i >= 0; i--) {
                    if (i !== sideIndex && rest[i].fullWidth) { fullIndex = i; break; }
                }
                if (rest.length === 1) {
                    // Pas assez de contenu pour une colonne de droite.
                    imported.articles = [rest[0]];
                    imported.side = {};
                    imported.box = {};
                } else {
                    imported.articles = rest.filter((_, i) => i !== sideIndex && i !== fullIndex);
                    imported.side = sideIndex >= 0
                        ? rest[sideIndex]
                        : (rest.length ? rest[rest.length - 1] : {});
                    imported.box = fullIndex >= 0
                        ? Object.assign({}, rest[fullIndex], { variant: 'story' })
                        : {};
                }
                _bcState.imported = imported;

                // Remplissage du formulaire
                if (src.num && Number.isFinite(src.num)) document.getElementById('bcNum').value = src.num;
                if (src.dateIso) document.getElementById('bcDate').value = src.dateIso;
                if (src.banner) document.getElementById('bcBanner').value = src.banner;
                if (src.journalTitle) document.getElementById('bcJournal').value = src.journalTitle;
                document.getElementById('bcSubtitle').value = String(tr.subtitle || src.subtitle || '').trim();
                document.getElementById('bcAuthor').value = '';

                const fill = (prefix, data) => {
                    document.getElementById(prefix + 'Title').value = data?.title || '';
                    const authorEl = document.getElementById(prefix + 'Author');
                    if (authorEl) authorEl.value = data?.author || '';
                    document.getElementById(prefix + 'Body').value = data?.body || '';
                    document.getElementById(prefix + 'Summary').value = data?.summary || '';
                    const imgInput = document.getElementById(prefix + 'Img');
                    const label = document.getElementById(prefix + 'ImgLabel');
                    if (imgInput) imgInput.value = '';
                    if (label) {
                        if (data?.image) label.innerHTML = `<img src="${esc(data.image)}" alt=""> Image importée`;
                        else if (data?.remoteUrl) label.innerHTML = `<span style="color:rgba(210,220,255,.55)">Image distante conservée</span>`;
                        else label.innerHTML = '';
                    }
                };
                fill('bcWanted', imported.wanted);
                fill('bcSide', imported.side);
                fill('bcBox', imported.box);

                const heroInput = document.getElementById('bcHero');
                if (heroInput) heroInput.value = '';
                const heroLabel = document.getElementById('bcHeroLabel');
                if (heroLabel) {
                    if (imported.heroPreview) heroLabel.innerHTML = `<img src="${esc(imported.heroPreview)}" alt=""> Image importée`;
                    else if (imported.heroUrl) heroLabel.innerHTML = `<span style="color:rgba(210,220,255,.55)">Image distante conservée</span>`;
                    else heroLabel.innerHTML = '';
                }

                const wrap = document.getElementById('bcArticles');
                wrap.innerHTML = '';
                const artList = imported.articles.length ? imported.articles : [{ title: '', author: '', body: '', summary: '', image: null, images: [], file: null, files: [] }];
                artList.forEach((art, i) => {
                    wrap.insertAdjacentHTML('beforeend', articleRowHtml(i));
                    const row = wrap.querySelector(`.bcx-article[data-i="${i}"]`);
                    row.querySelector('.bc-art-title').value = art.title || '';
                    row.querySelector('.bc-art-author').value = art.author || '';
                    row.querySelector('.bc-art-body').value = art.body || '';
                    row.querySelector('.bc-art-summary').value = art.summary || '';
                    const label = row.querySelector('.bc-art-imglabel');
                    if (label) {
                        if (art.image) label.innerHTML = `<img src="${esc(art.image)}" alt=""> Image importée`;
                        else if (art.remoteUrl) label.innerHTML = `<span style="color:rgba(210,220,255,.55)">Image distante conservée</span>`;
                    }
                });

                const heroNote = imported.heroPreview ? 'hero OK' : (imported.heroUrl ? 'hero distant' : 'pas de hero');
                setImportStatus(`✅ Import terminé : ${translatedSections.length} sections traduites (${heroNote}). Vérifie puis clique sur « Aperçu ».`, 'ok');
                document.getElementById('bcPreviewMeta').textContent = 'Importé depuis gamerrobot.com — aperçu à générer';
            } catch (e) {
                console.error('[BulletinCreator] import', e);
                setImportStatus('❌ ' + (e.message || 'Import impossible.'), 'err');
            } finally {
                API._importing = false;
                if (btn) { btn.disabled = false; btn.textContent = '📥 Importer + traduire'; }
            }
        },

        async preview() {
            try {
                const form = collectForm();
                if (!form.num) { setStatus('Numéro invalide', 'err'); return; }
                const frame = document.getElementById('bcPreviewFrame');
                setStatus('Chargement de l’aperçu…');
                await renderPreview(frame, form);
                document.getElementById('bcPreviewMeta').textContent =
                    '#' + fmtNum(form.num) + (form.theme ? ' · ' + form.theme : ' · standard');
                setStatus('');
            } catch (e) {
                setStatus('Aperçu impossible : ' + e.message, 'err');
            }
        },

        async deleteBulletin(num, password) {
            const n = parseInt(num, 10);
            if (!n || n < 1 || n > MAX_NUM) throw new Error('Numéro invalide');
            const padded = fmtNum(n);
            if (!password) throw new Error('Mot de passe requis');

            setStatus('Vérification des droits de suppression…');
            const check = await callUpdateRelay('gitCheck', { password });
            if (check) {
                if (check.deletePasswordSet === false) {
                    throw new Error('Aucun mot de passe de suppression n’est configuré dans le Worker. Ajoute le secret DELETE_PASSWORD dans Cloudflare, puis redéploie.');
                }
                if (check.passwordOk === false) {
                    throw new Error('Mot de passe de suppression incorrect.');
                }
            }

            setStatus('Vérification de la base Git…');
            const base = await callUpdateRelay('gitBase', {});

            // Prépare les mises à jour de index/archives + pagination du précédent
            setStatus('Mise à jour de l’index et des archives…');
            const [indexSrc, archivesSrc, prevSrc] = await Promise.all([
                fetchText('./index.html'),
                fetchText('./archives.html'),
                n > 1 ? fetchText(`./${fmtNum(n - 1)}/bulletin-${fmtNum(n - 1)}.html`) : Promise.resolve(null)
            ]);

            const files = [];
            if (indexSrc) {
                const patched = removeIndexBulletin(indexSrc, n);
                if (patched !== indexSrc) files.push({ path: 'index.html', content: patched, encoding: 'utf-8' });
            }
            if (archivesSrc) {
                const patched = removeArchivesBulletin(archivesSrc, n);
                if (patched !== archivesSrc) files.push({ path: 'archives.html', content: patched, encoding: 'utf-8' });
            }
            if (prevSrc && n > 1) {
                const patched = patchPrevBulletinEngagement(prevSrc, n - 1);
                if (patched !== prevSrc) {
                    files.push({
                        path: `${fmtNum(n - 1)}/bulletin-${fmtNum(n - 1)}.html`,
                        content: patched,
                        encoding: 'utf-8'
                    });
                }
            }

            const entries = [];
            let i = 0;
            for (const file of files) {
                i++;
                setStatus(`Préparation ${i}/${files.length} : ${file.path}…`);
                const res = await callUpdateRelay('gitBlob', { file });
                entries.push({ path: file.path, sha: res.sha });
            }

            setStatus('Suppression du bulletin…');
            const result = await callUpdateRelay('gitDeleteCommit', {
                baseCommitSha: base.baseCommitSha,
                baseTreeSha: base.baseTreeSha,
                num: padded,
                password,
                entries
            });

            // Nettoyage des éditions cloud de ce bulletin (best-effort)
            try {
                setStatus('Nettoyage des éditions…');
                const res = await fetch(
                    'https://blox-bulletin-comments-default-rtdb.europe-west1.firebasedatabase.app/content_edits.json',
                    { cache: 'no-store' }
                );
                if (res.ok) {
                    const data = await res.json() || {};
                    const edits = {};
                    for (const key of Object.keys(data)) {
                        let decoded = key;
                        try { decoded = decodeURIComponent(key); } catch (e) { /* ignore */ }
                        if (decoded.startsWith(padded + '::')) edits[key] = null;
                    }
                    if (Object.keys(edits).length) {
                        await callUpdateRelay('saveContentEdits', { edits });
                    }
                }
            } catch (e) { /* best-effort : ne bloque pas la suppression */ }

            return result;
        },

        async publish() {
            const btn = document.getElementById('bcPublishBtn');
            try {
                const form = collectForm();
                if (!form.num || form.num < 1) throw new Error('Numéro invalide');
                if (!form.wanted.title && !form.articles.some(a => a.title)) {
                    throw new Error('Ajoutez au moins un contenu (à la une ou article)');
                }
                setStatus('Génération des fichiers…');
                btn.disabled = true;
                const payload = await buildPayload(form);

                // Envoi par fichier : gitBase → gitBlob×N → gitCommit
                // (la limite réelle des Workers Cloudflare est de 100 Mo,
                //  on évite juste une seule requête géante)
                setStatus('Vérification de la configuration GitHub…');
                let check = null;
                try { check = await callUpdateRelay('gitCheck', {}); } catch (e) { /* ignore */ }
                if (check && typeof check.hasToken === 'boolean') {
                    console.log('[BulletinCreator] gitCheck', check);
                    if (!check.hasToken) throw new Error('GITHUB_TOKEN absent du Worker. Ajoute-le dans Cloudflare → Worker → Settings → Variables and Secrets, puis redéploie.');
                    if (!check.repoValid) throw new Error('GITHUB_REPO invalide : "' + check.repo + '". Valeur attendue : BloxNewsFr/BloxNews-FR.');
                    if (check.authTest && !check.authTest.ok) {
                        throw new Error('GitHub refuse le token (' + check.authTest.status + ' : ' + (check.authTest.message || '?') + '). Vérifie que le token a le scope repo (classic) ou Contents: Read and write (fine-grained).');
                    }
                }
                setStatus('Récupération de la base Git…');
                const base = await callUpdateRelay('gitBase', {});
                const entries = [];
                let i = 0;
                for (const file of payload.files) {
                    i++;
                    setStatus(`Envoi ${i}/${payload.files.length} : ${file.path}…`);
                    const res = await callUpdateRelay('gitBlob', { file });
                    entries.push({ path: file.path, sha: res.sha });
                }
                setStatus('Création du commit…');
                const result = await callUpdateRelay('gitCommit', {
                    baseCommitSha: base.baseCommitSha,
                    baseTreeSha: base.baseTreeSha,
                    entries,
                    message: payload.theme
                        ? `bulletin: publie #${payload.num} (theme ${payload.theme})`
                        : `bulletin: publie #${payload.num}`,
                    num: payload.num,
                    theme: payload.theme
                });

                const url = './' + payload.num + '/bulletin-' + payload.num + '.html';
                const statusEl = document.getElementById('bcStatus');
                if (statusEl) {
                    let pushInfo = '';
                    const note = result && result.notification;
                    if (note && Number(note.sent) > 0) {
                        pushInfo = `🔔 Notification envoyée à ${note.sent} appareil(s).`;
                    } else {
                        // Diagnostic : le Worker renvoie le détail de l’échec push.
                        let status = null;
                        try { status = await callUpdateRelay('pushStatus', {}); } catch (e) { /* ancien Worker */ }
                        if (status && status.fcmReady === false) {
                            pushInfo = `⚠️ Push non configuré : ${status.fcmError || 'FCM_SERVICE_ACCOUNT_JSON manquant dans Cloudflare.'}`;
                        } else if (status && Number(status.tokens) === 0) {
                            pushInfo = '⚠️ Aucun appareil n’a activé les alertes.';
                        } else if (note && note.error) {
                            pushInfo = `⚠️ Notification non envoyée : ${note.error}`;
                        } else if (note && Number(note.sent) === 0) {
                            pushInfo = '⚠️ Aucun appareil n’a reçu la notification.';
                        }
                    }
                    statusEl.innerHTML = `✅ Bulletin #${payload.num} publié ! ` +
                        `<a href="${url}" target="_blank" rel="noopener" style="color:#8ab4ff;text-decoration:underline;font-weight:700">Ouvrir le bulletin</a> ` +
                        `<span style="opacity:.65">— GitHub Pages peut prendre 1–2 min pour se déployer.</span>` +
                        (pushInfo ? `<br><span style="font-size:12px">${esc(pushInfo)}</span>` : '');
                    statusEl.className = 'bcx-status ok';
                }
            } catch (e) {
                setStatus('❌ ' + e.message, 'err');
            } finally {
                btn.disabled = false;
            }
        }
    };

    window.BulletinCreator = API;
})();
