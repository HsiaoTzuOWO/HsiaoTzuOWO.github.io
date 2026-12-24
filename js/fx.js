// 兩個特效：鍵盤後面的亂碼背景、產品卡片的像素切換。整個檔案拿掉，網站照樣能用
// 改寫自 React Bits 的 LetterGlitch 與 PixelTransition（https://reactbits.dev）
// Copyright (c) 2026 David Haz — MIT + Commons Clause License
// 授權全文：https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md
(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    /* ---------- 亂碼背景 ---------- */
    const box = document.querySelector('.box-kb');
    if (box) {
        const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/_#$%&*+=(){}[]';
        const CW = 13, CH = 20;    // 每個字佔的寬、高
        const REST = 0.2;          // 平常的亮度，調大就更明顯
        const RADIUS = 110;        // 滑鼠周圍會亮起來的範圍
        const canvas = Object.assign(document.createElement('canvas'), { className: 'glitch-bg' });
        canvas.setAttribute('aria-hidden', 'true');
        box.prepend(canvas);
        box.classList.add('has-glitch');
        const ctx = canvas.getContext('2d');
        const rand = (n) => Math.random() * n | 0;
        let cols = 0, rows = 0, cells = [], visible = false, timer = 0, mouse = null;

        const paint = (i) => {
            const c = cells[i], x = i % cols * CW, y = (i / cols | 0) * CH;
            ctx.clearRect(x, y, CW, CH);
            ctx.globalAlpha = (c.rest + (0.85 - c.rest) * c.heat) * c.k;
            ctx.fillStyle = c.heat > 0.05 ? '#fcee0a' : '#e9e8e4';
            ctx.fillText(c.ch, x + CW / 2, y + CH / 2);
        };
        const fit = () => {
            const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, isLite() ? 1.25 : 2);
            if (!w || !h) return;
            canvas.width = w * dpr; canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.font = '15px "Share Tech Mono", monospace';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            cols = Math.ceil(w / CW); rows = Math.ceil(h / CH);
            cells = Array.from({ length: cols * rows }, () => ({ ch: CHARS[rand(CHARS.length)], rest: REST * (0.35 + Math.random() * 0.65), heat: 0, k: 1 }));
            const a = canvas.getBoundingClientRect(), m = box.querySelector('.motto')?.getBoundingClientRect();
            const soft = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
            cells.forEach((c, i) => {
                const px = (i % cols + 0.5) * CW, py = ((i / cols | 0) + 0.5) * CH;
                c.k = 0.12 + 0.88 * soft((Math.hypot((px / w - 0.52) / 0.58, (py / h - 0.5) / 0.75) - 0.45) / 0.55); // 中間壓暗，讓鍵盤清楚
                if (!m) return;
                const x = a.left + px, y = a.top + py; // 越靠近「虛實共融」越淡，字才讀得清楚，也不會有明顯的邊界
                const d = Math.hypot(Math.max(m.left - x, 0, x - m.right), Math.max(m.top - y, 0, y - m.bottom));
                c.k *= 0.16 + 0.84 * soft(d / Math.min(110, a.width * 0.2));
            });
            cells.forEach((_, i) => paint(i));
        };
        const tick = () => { // 一秒約 14 次，只重畫有變的字
            const dirty = new Set();
            for (let n = Math.ceil(cells.length * 0.025); n--;) {
                const i = rand(cells.length);
                cells[i].ch = CHARS[rand(CHARS.length)];
                if (Math.random() < 0.05) cells[i].heat = 0.6; // 偶爾有幾個字閃一下黃色
                dirty.add(i);
            }
            cells.forEach((c, i) => {
                let near = 0;
                if (mouse) {
                    const d = Math.hypot((i % cols + 0.5) * CW - mouse.x, ((i / cols | 0) + 0.5) * CH - mouse.y) / RADIUS;
                    if (d < 1) near = (1 - d * d) * 0.7;
                }
                if (near > c.heat) { c.heat = near; if (Math.random() < 0.15) c.ch = CHARS[rand(CHARS.length)]; dirty.add(i); }
                else if (c.heat) { c.heat = c.heat < 0.04 ? 0 : c.heat * 0.86; dirty.add(i); }
            });
            dirty.forEach(paint);
        };
        const run = () => { clearInterval(timer); if (visible && !document.hidden) timer = setInterval(tick, isLite() ? 280 : 70); }; // 省電模式跳慢一點
        new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas); // 捲出畫面就停，省電
        document.addEventListener('visibilitychange', run);
        addEventListener('lite', () => { mouse = null; fit(); run(); });
        new ResizeObserver(fit).observe(canvas);
        document.fonts?.ready.then(fit);
        box.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse' || isLite()) return;
            const r = canvas.getBoundingClientRect();
            mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
        }, { passive: true });
        box.addEventListener('pointerleave', () => { mouse = null; });
    }

    /* ---------- 像素切換：從滑鼠進來的地方，一格一格換成黃色 ---------- */
    if (!matchMedia('(hover: hover)').matches) return;
    document.documentElement.classList.add('fx');
    const CELL = 15, TIME = 380; // 方塊大小、換完要幾毫秒
    const cards = new WeakMap();

    function setup(card) {
        const canvas = Object.assign(document.createElement('canvas'), { className: 'px' });
        canvas.setAttribute('aria-hidden', 'true');
        card.prepend(canvas);
        const s = { canvas, ctx: canvas.getContext('2d'), p: 0, goal: 0, raf: 0, last: 0, grid: [] };
        cards.set(card, s);
        return s;
    }
    function plan(s, e) { // 決定每一格什麼時候換：離滑鼠越近越早，再加一點隨機
        const r = s.canvas.getBoundingClientRect(), w = Math.ceil(r.width), h = Math.ceil(r.height);
        s.canvas.width = w; s.canvas.height = h;
        s.ctx.fillStyle = `rgb(${getComputedStyle(s.canvas).getPropertyValue('--c')})`;
        const ox = e.clientX - r.left, oy = e.clientY - r.top, far = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy));
        s.grid = [];
        for (let y = 0; y < h; y += CELL) for (let x = 0; x < w; x += CELL) {
            const near = Math.hypot(x + CELL / 2 - ox, y + CELL / 2 - oy) / far;
            s.grid.push({ x, y, at: 0.02 + 0.98 * Math.min(1, near * 0.6 + Math.random() * 0.4) });
        }
    }
    function frame(card, s, now) {
        const step = Math.min(50, now - s.last || 16) / TIME;
        s.last = now;
        s.p = s.goal > s.p ? Math.min(1, s.p + step) : Math.max(0, s.p - step);
        s.ctx.clearRect(0, 0, s.canvas.width, s.canvas.height);
        for (const g of s.grid) if (s.p >= g.at) s.ctx.fillRect(g.x, g.y, CELL, CELL);
        card.classList.toggle('px-on', s.p > 0.5); // 換到一半，文字轉黑
        s.raf = s.p === s.goal ? 0 : requestAnimationFrame((t) => frame(card, s, t));
    }
    function go(card, goal, e) {
        const s = cards.get(card) || setup(card);
        if (goal && s.p === 0) plan(s, e);
        s.goal = goal;
        if (!s.raf) { s.last = performance.now(); s.raf = requestAnimationFrame((t) => frame(card, s, t)); }
    }
    const cardOf = (el) => el?.closest?.('.collab-grid > *');
    document.addEventListener('pointerover', (e) => {
        const card = cardOf(e.target);
        if (card && e.pointerType === 'mouse' && !card.contains(e.relatedTarget)) go(card, 1, e);
    });
    document.addEventListener('pointerout', (e) => {
        const card = cardOf(e.target);
        if (card && cards.has(card) && !card.contains(e.relatedTarget)) go(card, 0, e);
    });
})();
