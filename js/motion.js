// 捲動與切換的轉場。跟產品資料無關，平常不用改；整個檔案拿掉，網站照樣能用
(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
    const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'; // 起步快、收尾很慢

    /* ---------- 捲到哪一格，那一格就浮上來 ---------- */
    const boxes = [...document.querySelectorAll('#app-wrapper .box')];
    boxes.forEach((b) => b.classList.add('pre'));
    const show = (el, delay) => {
        el.classList.remove('pre');
        el.animate(
            [{ opacity: 0, transform: isLite() ? 'translateY(30px)' : 'translateY(90px) scale(0.93)' }, { opacity: 1, transform: 'none' }],
            { duration: isLite() ? 500 : 1100, delay, easing: EASE, fill: 'backwards' }
        );
        el.querySelectorAll('h2').forEach((h) => setTimeout(decode, delay + 150, h));
    };

    /* ---------- 英文標題：先跑亂碼，再由左到右解開 ---------- */
    const CODE = '01<>/_#$%&*+=';
    function decode(h) {
        const node = h.firstChild, text = node?.data;
        if (!text?.trim()) return;
        const began = performance.now();
        const timer = setInterval(() => {
            const done = Math.floor((performance.now() - began) / 700 * text.length);
            if (done >= text.length) { node.data = text; clearInterval(timer); return; }
            node.data = text.slice(0, done) + [...text.slice(done)].map((c) => (c === ' ' ? c : CODE[Math.random() * CODE.length | 0])).join('');
        }, 45);
    }
    function start() {
        const io = new IntersectionObserver((entries) => {
            entries.filter((e) => e.isIntersecting).forEach((e, i) => { // 同時出現的，一格接一格
                io.unobserve(e.target);
                show(e.target, i * 90);
            });
        }, { rootMargin: '0px 0px -8% 0px' });
        boxes.forEach((b) => io.observe(b));
    }
    // 載入畫面拉開的時候才開始
    if (document.documentElement.classList.contains('ready')) start();
    else addEventListener('site-ready', start, { once: true });

    /* ---------- 產品翻頁、換年份、換分類：卡片依方向滑進來 ---------- */
    const slide = (grid, x, y = 0) => {
        if (!grid) return;
        [...grid.children].forEach((card, i) => card.animate(
            [{ opacity: 0, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: 'none' }],
            { duration: 600, delay: i * 40, easing: EASE, fill: 'backwards' }
        ));
    };
    const gridOf = (el) => document.getElementById(el.closest('#past-archives') ? 'past-collab-content' : 'current-collab-content');
    document.addEventListener('click', (e) => {
        const btn = e.target.closest?.('#products button');
        if (!btn) return;
        const pager = btn.closest('[data-pager]');
        if (pager) slide(gridOf(btn), btn === pager.querySelector('button') ? -60 : 60);
        else if (btn.closest('#past-archives') && !btn.closest('.collab-grid')) slide(gridOf(btn), 0, 40);
    });
    document.addEventListener('change', (e) => {
        if (e.target.matches?.('#products select')) slide(gridOf(e.target), 0, 40);
    });
    document.getElementById('past-archives')?.addEventListener('toggle', (e) => {
        if (e.target.open) slide(document.getElementById('past-collab-content'), 0, 60);
    });
})();
