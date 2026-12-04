    (function() {
        // ── Cache + chargement distant ───────────────────────────────
        const _urlCache = new Map();
        function _imgFetch(id) {
            if (_urlCache.has(id)) return Promise.resolve(_urlCache.get(id));
            if (typeof FB_DB === 'undefined' || !FB_DB) return Promise.resolve(null);
            return FB_DB.ref('comment_images/' + id).once('value')
                .then(s => { const v = s.val(); _urlCache.set(id, v); return v; })
                .catch(() => null);
        }

        // ── Traitement local : resize + compression JPEG ─────────────
        function _imgProcess(file) {
            return new Promise((resolve, reject) => {
                const raw = URL.createObjectURL(file);
                const img = new Image();
                img.onload = () => {
                    let w = img.naturalWidth || 1280, h = img.naturalHeight || 1280;
                    const MAX = 1280;
                    if (Math.max(w, h) > MAX) { const s = MAX / Math.max(w, h); w = Math.round(w*s); h = Math.round(h*s); }
                    const cv = document.createElement('canvas');
                    cv.width = w; cv.height = h;
                    const ctx = cv.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    let q = 0.78, url = cv.toDataURL('image/jpeg', q);
                    while (url.length > 640000 && q > 0.45) { q -= 0.1; url = cv.toDataURL('image/jpeg', q); }
                    if (url.length > 640000 && Math.max(w, h) > 900) {
                        const s = 900 / Math.max(w, h); w = Math.round(w*s); h = Math.round(h*s);
                        cv.width = w; cv.height = h;
                        ctx.drawImage(img, 0, 0, w, h);
                        url = cv.toDataURL('image/jpeg', 0.65);
                    }
                    URL.revokeObjectURL(raw);
                    resolve({ id: uid(), url });
                };
                img.onerror = () => { URL.revokeObjectURL(raw); reject(new Error('image illisible')); };
                img.src = raw;
            });
        }

        // ── Store par write-box ──────────────────────────────────────
        const _stores = new WeakMap();
        function _getStore(boxEl) { return boxEl ? _stores.get(boxEl) : null; }

        function _renderStrip(st) {
            const strip = st.boxEl.querySelector('.cc-preview');
            if (!strip) return;
            strip.innerHTML = st.imgs.map((im, i) =>
                `<div class="cc-preview__item"><img src="${im.url}" alt="aperçu">` +
                `<button class="cc-preview__rm" onclick="_imgRemoveEl(this,${i})" title="Retirer">✕</button></div>`
            ).join('');
            strip.style.display = st.imgs.length ? 'flex' : 'none';
        }

        function _addFiles(st, files) {
            const max = st.max || 4;
            const list = [...files].filter(f => f.type && f.type.startsWith('image/'))
                .slice(0, Math.max(0, max - st.imgs.length));
            (list.length ? Promise.all(list.map(_imgProcess)) : Promise.resolve([]))
                .then(results => { results.forEach(r => st.imgs.push(r)); _renderStrip(st); })
                .catch(e => console.error('[img] attach error:', e));
        }

        // ── Liaison d'une write-box ──────────────────────────────────
        window._imgBindWriteBox = function(boxEl) {
            if (!boxEl || boxEl.dataset.imgBound) return null;
            boxEl.dataset.imgBound = '1';
            const ta = boxEl.querySelector('textarea');
            const st = { boxEl, imgs: [], max: 4 };
            let strip = boxEl.querySelector(':scope > .cc-preview');
            if (!strip) {
                strip = document.createElement('div');
                strip.className = 'cc-preview';
                strip.style.display = 'none';
                boxEl.insertBefore(strip, boxEl.firstChild);
            }
            const fi = document.createElement('input');
            fi.type = 'file'; fi.accept = 'image/*'; fi.multiple = true; fi.style.display = 'none';
            fi.addEventListener('change', () => { _addFiles(st, fi.files); fi.value = ''; });
            let btn = boxEl.querySelector('.cc-attach-btn');
            if (!btn) {
                btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'cc-attach-btn';
                btn.title = 'Ajouter une image (max 4)';
                btn.setAttribute('aria-label', 'Ajouter une image');
                btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="1.7"/><circle cx="9" cy="9.5" r="1.6" fill="currentColor"/><path d="m5 17 4.4-4.2a1.5 1.5 0 0 1 2.1 0l1.4 1.3 1.2-1.1a1.5 1.5 0 0 1 2.1 0l2.8 2.7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
                btn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); fi.click(); });
                const wrap = boxEl.querySelector('.card-comment-input-wrap');
                (wrap || boxEl).appendChild(btn);
            }
            boxEl.appendChild(fi);
            st.fi = fi;
            if (ta) {
            // Keep the placeholder aligned with the text; reserve a dedicated
            // bottom action row for the attachment button instead of indenting
            // the whole textarea by the button width.
            ta.style.paddingLeft = '14px';
            ta.style.paddingBottom = '44px';
                ta.addEventListener('paste', e => {
                    const files = [...(e.clipboardData?.files || [])].filter(f => f.type && f.type.startsWith('image/'));
                    if (files.length) { e.preventDefault(); _addFiles(st, files); }
                });
            }
            let depth = 0;
            const hasFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
            boxEl.addEventListener('dragenter', e => { if (hasFiles(e)) { e.preventDefault(); depth++; boxEl.classList.add('cc-dragover'); } });
            boxEl.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
            boxEl.addEventListener('dragleave', () => { if (depth > 0 && --depth === 0) boxEl.classList.remove('cc-dragover'); });
            boxEl.addEventListener('drop', e => {
                if (hasFiles(e)) { e.preventDefault(); depth = 0; boxEl.classList.remove('cc-dragover'); _addFiles(st, e.dataTransfer.files); }
            });
            _stores.set(boxEl, st);
            return st;
        };

        window._imgAttach = function(btnEl) {
            const st = _getStore(btnEl.closest('.card-comment-write'));
            if (st?.fi) st.fi.click();
        };

        window._imgRemoveEl = function(btnEl, i) {
            const st = _getStore(btnEl.closest('.card-comment-write'));
            if (!st) return;
            st.imgs.splice(i, 1);
            _renderStrip(st);
        };

        // ── Upload / suppression Firebase ────────────────────────────
        window._imgUpload = function(imgs) {
            if (!imgs || !imgs.length) return Promise.resolve([]);
            if (typeof FB_DB === 'undefined' || !FB_DB) return Promise.resolve(imgs.map(im => im.id));
            return Promise.all(imgs.map(im =>
                FB_DB.ref('comment_images/' + im.id).set(im.url)
                    .catch(e => console.error('[img] upload error:', e))
            )).then(() => imgs.map(im => im.id));
        };
        window._imgDelete = function(ids) {
            if (!ids || !ids.length || typeof FB_DB === 'undefined' || !FB_DB) return;
            ids.forEach(id => { _urlCache.delete(id); FB_DB.ref('comment_images/' + id).remove().catch(() => {}); });
        };
        window._imgTake = function(boxEl) {
            const st = _getStore(boxEl);
            if (!st) return { ids: [], imgs: [] };
            const imgs = st.imgs.slice();
            st.imgs = [];
            _renderStrip(st);
            return { ids: imgs.map(i => i.id), imgs };
        };

        // ── Rendu des images dans un commentaire ─────────────────────
        window._imgThumbs = function(c) {
            const ids = (c && c.images) || [];
            if (!ids.length) return '';
            return `<div class="cc-attach">${ids.map((id, i) =>
                `<img class="cc-attach__thumb" data-lz="${id}" loading="lazy" alt="image" ` +
                `onclick="_imgOpen(${ids.map(x => "'" + x + "'").join(',')},${i})">`).join('')}</div>`;
        };
        window._imgHydrate = function(root) {
            if (!root) return;
            root.querySelectorAll('img[data-lz]').forEach(el => {
                if (el.dataset.lzDone) return;
                el.dataset.lzDone = '1';
                _imgFetch(el.dataset.lz).then(url => {
                    if (!url) { el.classList.add('cc-thumb--missing'); return; }
                    el.src = url;
                });
            });
        };

        // ── Lightbox ─────────────────────────────────────────────────
        let _lbIds = [], _lbIdx = 0;
        window._imgOpen = function() {
            const ids = [...arguments].slice(0, -1), i = arguments[arguments.length - 1];
            _lbIds = ids; _lbIdx = i;
            _lbShow();
        };
        function _lbShow() {
            const lb = document.getElementById('ccLightbox');
            const img = document.getElementById('ccLightboxImg');
            if (!lb || !img) return;
            const id = _lbIds[_lbIdx];
            img.style.opacity = '.25';
            _imgFetch(id).then(url => { img.src = url || ''; img.style.opacity = '1'; });
            const count = document.getElementById('ccLightboxCount');
            if (count) count.textContent = _lbIds.length > 1 ? (_lbIdx + 1) + ' / ' + _lbIds.length : '';
            const prev = document.getElementById('ccLightboxPrev'), next = document.getElementById('ccLightboxNext');
            if (prev) prev.style.display = _lbIds.length > 1 ? '' : 'none';
            if (next) next.style.display = _lbIds.length > 1 ? '' : 'none';
            lb.classList.add('is-open');
        }
        window._imgNav = function(dir, e) {
            if (e) e.stopPropagation();
            if (_lbIds.length < 2) return;
            _lbIdx = (_lbIdx + dir + _lbIds.length) % _lbIds.length;
            _lbShow();
        };
        window._imgClose = function(e) {
            if (e) e.stopPropagation();
            document.getElementById('ccLightbox')?.classList.remove('is-open');
        };
        document.addEventListener('keydown', e => {
            const lb = document.getElementById('ccLightbox');
            if (!lb || !lb.classList.contains('is-open')) return;
            if (e.key === 'Escape') window._imgClose();
            if (e.key === 'ArrowLeft') window._imgNav(-1);
            if (e.key === 'ArrowRight') window._imgNav(1);
        });
    })();
    
