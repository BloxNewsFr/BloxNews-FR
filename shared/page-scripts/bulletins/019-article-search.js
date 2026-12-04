        function openSearch() {
            var el = document.getElementById('searchOverlay');
            if (el) el.classList.add('is-active');
            var inp = document.getElementById('searchInput');
            if (inp) { inp.value = ''; setTimeout(function() { inp.focus(); }, 200); }
            var st = document.getElementById('searchStats');
            if (st) st.textContent = '';
        }
        function closeSearch(keepHl) {
            var el = document.getElementById('searchOverlay');
            if (el) el.classList.remove('is-active');
        }
    
