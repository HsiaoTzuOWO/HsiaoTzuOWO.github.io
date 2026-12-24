// 3D 鍵盤分解圖（純 Canvas，沒有用外部套件）。跟產品資料無關，平常不用改

/* ---------- 省電模式：瀏覽器沒開硬體加速、或電腦跑不動時，自動把動畫簡化（html 加上 lite） ---------- */
const isLite = () => document.documentElement.classList.contains('lite');
function goLite() {
    if (isLite()) return;
    document.documentElement.classList.add('lite');
    dispatchEvent(new Event('lite'));
}
(() => { // 沒有硬體加速的瀏覽器，要不到「跑得快」的 WebGL
    try {
        const gl = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
        if (!gl) goLite();
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { goLite(); }
})();

(() => {
    const canvas = document.getElementById('kb');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const INK = { yellow: '#fcee0a', pink: '#ff003c', cyan: '#00f3ff', violet: '#b026ff', black: '#08080a', bone: '#e9e8e4', line: 'rgba(233,232,228,0.72)', soft: 'rgba(233,232,228,0.34)' };

    /* ---------- 鍵盤配置（60%）：[鍵帽文字, 寬度, 對應的實體按鍵] ---------- */
    const letters = (s) => [...s].map((c) => [c, 1, 'Key' + c]);
    const ROWS = [
        [['ESC', 1, 'Escape'], ...[...'1234567890'].map((c) => [c, 1, 'Digit' + c]), ['-', 1, 'Minus'], ['=', 1, 'Equal'], ['BACK', 2, 'Backspace']],
        [['TAB', 1.5, 'Tab'], ...letters('QWERTYUIOP'), ['[', 1, 'BracketLeft'], [']', 1, 'BracketRight'], ['\\', 1.5, 'Backslash']],
        [['CAPS', 1.75, 'CapsLock'], ...letters('ASDFGHJKL'), [';', 1, 'Semicolon'], ["'", 1, 'Quote'], ['ENTER', 2.25, 'Enter']],
        [['SHIFT', 2.25, 'ShiftLeft'], ...letters('ZXCVBNM'), [',', 1, 'Comma'], ['.', 1, 'Period'], ['/', 1, 'Slash'], ['SHIFT', 2.75, 'ShiftRight']],
        [['CTRL', 1.25, 'ControlLeft'], ['WIN', 1.25, 'MetaLeft'], ['ALT', 1.25, 'AltLeft'], ['', 6.25, 'Space'], ['ALT', 1.25, 'AltRight'], ['FN', 1.25, ''], ['MENU', 1.25, 'ContextMenu'], ['CTRL', 1.25, 'ControlRight']]
    ];
    const keys = [];
    ROWS.forEach((row, r) => {
        let x = -7.5;
        row.forEach(([label, w, code]) => {
            keys.push({ label, w, code, x: x + w / 2, z: r - 2, down: 0, target: 0, poly: null });
            x += w;
        });
    });
    const byCode = new Map(keys.map((k) => [k.code, k]));
    const OWO = ['KeyO', 'KeyW'].map((c) => byCode.get(c));

    /* ---------- 投影 ---------- */
    let W = 0, H = 0, unit = 1, cx = 0, cy = 0, narrow = false, tall = false;
    const YAW = 0.32, PITCH = 0.42;
    let yaw = YAW, pitch = PITCH, lift = 0, sinY, cosY, sinP, cosP;
    const DIST = 34;
    let eye = { x: 0, z: 0 };
    function aim() {
        sinY = Math.sin(yaw); cosY = Math.cos(yaw); sinP = Math.sin(pitch); cosP = Math.cos(pitch);
        eye = { x: -DIST * cosP * sinY, z: DIST * cosP * cosY };
    }
    function P(x, y, z) {
        y -= lift;
        const x1 = x * cosY + z * sinY, z1 = z * cosY - x * sinY;
        const s = (unit * DIST) / (DIST - (y * sinP + z1 * cosP));
        return [cx + x1 * s, cy - (y * cosP - z1 * sinP) * s];
    }
    const facing = (p) => (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) > 0;
    function trace(p) {
        ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
        ctx.closePath();
    }
    function face(p, fill, line) {
        if (!facing(p)) return;
        ctx.beginPath();
        trace(p);
        ctx.fillStyle = fill;
        ctx.fill();
        if (line) { ctx.strokeStyle = line; ctx.stroke(); }
    }
    // 方塊；inset 讓上緣內縮，就是鍵帽的梯形
    function block(x0, x1, y0, y1, z0, z1, inset, c) {
        const i = inset;
        const a = P(x0, y0, z0), b = P(x1, y0, z0), d = P(x1, y0, z1), e = P(x0, y0, z1);
        const A = P(x0 + i, y1, z0 + i), B = P(x1 - i, y1, z0 + i), D = P(x1 - i, y1, z1 - i), E = P(x0 + i, y1, z1 - i);
        face([A, a, e, E], c.side, c.line);
        face([D, d, b, B], c.side, c.line);
        face([B, b, a, A], c.front, c.line);
        face([E, e, d, D], c.front, c.line);
        const top = [A, B, D, E];
        if (c.top) face(top, c.top, c.line);
        return top;
    }
    const rect = (x0, x1, y, z0, z1) => [P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)];

    /* ---------- 各層 ---------- */
    const CASE = { side: '#0b0b0e', front: '#101014', top: '#17171b', line: INK.line };
    function drawCase(y) {
        block(-8, 8, y, y + 1.1, -3, 3, 0, CASE);
        const well = rect(-7.6, 7.6, y + 1.1, -2.6, 2.6);
        ctx.save();
        ctx.beginPath(); trace(well);
        ctx.fillStyle = INK.black; ctx.fill();
        ctx.clip();
        ctx.beginPath(); trace(rect(-7.6, 7.6, y + 0.25, -2.6, 2.6));
        ctx.fillStyle = '#0d0d10'; ctx.fill();
        ctx.beginPath(); // 斜紋底
        for (let x = -11; x < 9; x += 0.8) {
            const a = P(x, y + 0.25, 2.6), b = P(x + 5.2, y + 0.25, -2.6);
            ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        }
        ctx.strokeStyle = 'rgba(252,238,10,0.4)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
    }
    const PCB = { side: INK.black, front: INK.black, top: '#0c0a14', line: INK.line };
    function drawPcb(y) {
        block(-7.5, 7.5, y, y + 0.16, -2.5, 2.5, 0, PCB);
        const t = y + 0.16;
        ctx.beginPath(); // 走線：每顆軸 45 度拉到該列匯流排
        for (const k of keys) {
            const pts = [[k.x, k.z], [k.x + 0.22, k.z + 0.22], [k.x + 0.22, k.z + 0.36], [Math.min(k.x + 1.1, 7.3), k.z + 0.36]];
            pts.forEach(([x, z], i) => { const p = P(x, t, z); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
        }
        ctx.strokeStyle = INK.violet; ctx.lineWidth = Math.max(0.6, unit * 0.028); ctx.stroke();
        ctx.beginPath();
        for (const k of keys) trace(rect(k.x - 0.12, k.x + 0.12, t, k.z - 0.12, k.z + 0.12));
        ctx.fillStyle = INK.violet; ctx.fill();
        ctx.lineWidth = 1;
        block(-6.6, -5.6, t, t + 0.35, -2.7, -2.1, 0, { side: INK.black, front: INK.black, top: '#26262c', line: INK.line });
    }
    function drawPlate(y) {
        const t = y + 0.14;
        block(-7.6, 7.6, y, t, -2.6, 2.6, 0, { side: INK.black, front: INK.black, top: null, line: INK.line });
        ctx.beginPath(); // 真的挖洞，看得到下面的電路板
        trace(rect(-7.6, 7.6, t, -2.6, 2.6));
        for (const k of keys) trace(rect(k.x - 0.34, k.x + 0.34, t, k.z - 0.34, k.z + 0.34));
        ctx.fillStyle = '#121a1e'; ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(0,243,255,0.6)'; ctx.stroke();
    }
    const HOUSING = { side: INK.black, front: INK.black, top: '#101014', line: INK.soft };
    const STEM = { side: '#7a001d', front: '#b8002b', top: INK.pink, line: null };
    function drawSwitch(k, y) {
        ctx.lineWidth = 0.6;
        block(k.x - 0.33, k.x + 0.33, y, y + 0.42, k.z - 0.33, k.z + 0.33, 0.05, HOUSING);
        const d = y + 0.72 - k.down * 0.25;
        block(k.x - 0.13, k.x + 0.13, y + 0.42, d, k.z - 0.13, k.z + 0.13, 0, STEM);
    }
    const CAP = { side: '#0b0b0e', front: '#101014', top: '#1b1b20', line: INK.line };
    const CAP_O = { side: '#00656a', front: '#00a5ad', top: INK.cyan, line: INK.black };
    const CAP_W = { side: '#7a001d', front: '#b8002b', top: INK.pink, line: INK.black };
    const CAP_ENTER = { side: '#6e6804', front: '#b0a607', top: INK.yellow, line: INK.black };
    const TINT = { KeyO: CAP_O, KeyW: CAP_W, Enter: CAP_ENTER };
    const CAP_DARK = { side: '#08080a', front: '#0b0b0e', top: '#0e0e12', line: INK.line };
    const DARK = new Set(['Escape', 'Enter', 'Tab', 'CapsLock', 'ShiftLeft', 'ShiftRight', 'Backspace', 'ControlLeft', 'ControlRight']);
    function drawCap(k, y) {
        y -= k.down * 0.34;
        const h = k.w / 2 - 0.04;
        ctx.lineWidth = Math.max(0.6, unit * 0.026);
        const tint = TINT[k.code], dark = DARK.has(k.code);
        const top = block(k.x - h, k.x + h, y, y + 0.62, k.z - 0.46, k.z + 0.46, 0.12, tint || (dark ? CAP_DARK : CAP));
        k.poly = top;
        if (!k.label || unit < 9) return;
        // 文字貼在鍵帽上，跟著透視轉
        const [a, b, , e] = top, wu = k.w - 0.32, S = 100;
        ctx.save();
        ctx.transform((b[0] - a[0]) / wu / S, (b[1] - a[1]) / wu / S, (e[0] - a[0]) / 0.68 / S, (e[1] - a[1]) / 0.68 / S, a[0], a[1]);
        ctx.fillStyle = tint ? INK.black : INK.bone;
        const big = k.label.length === 1;
        ctx.font = `600 ${big ? 42 : 22}px Tektur, sans-serif`;
        ctx.textBaseline = 'middle';
        if (big) { ctx.textAlign = 'center'; ctx.fillText(k.label, wu * 50, 37); }
        else { ctx.textAlign = 'left'; ctx.fillText(k.label, 7, 37); }
        ctx.restore();
    }

    /* ---------- 標示線：引線把平面文字接到立體零件上 ---------- */
    const PARTS = [['鍵帽', 'KEYCAP', INK.bone], ['磁軸', 'SWITCH', INK.pink], ['定位板', 'PLATE', INK.cyan], ['電路板', 'PCB', INK.violet], ['外殼', 'CASE', INK.yellow]];
    function drawCallouts(ys, amount) {
        if (amount < 0.55) return;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (amount - 0.55) / 0.35);
        ctx.lineWidth = 1;
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'right';
        const right = W - (narrow ? 12 : 40);
        const width = W > 700 ? 104 : 42;
        PARTS.forEach(([zh, en, color], i) => {
            ctx.strokeStyle = ctx.fillStyle = color;
            const [px, py] = P(7.7, ys[i] + 0.1, sinY < 0 ? -2.5 : 2.5);
            const ly = py + (narrow ? 6 : 10);
            const lx = Math.max(px + Math.abs(ly - py), right - width);
            if (lx > right - 20) return;
            ctx.beginPath();
            ctx.moveTo(px, py); ctx.lineTo(px + (ly - py), ly); ctx.lineTo(right, ly);
            ctx.stroke();
            ctx.fillRect(px - 2, py - 2, 4, 4);
            ctx.fillStyle = INK.bone;
            ctx.font = `500 ${narrow ? 12 : 14}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
            ctx.fillText(zh, right, ly - 5);
            if (W > 700) { const w = ctx.measureText(zh).width; ctx.font = '500 10px Tektur, sans-serif'; ctx.fillStyle = 'rgba(233,232,228,0.6)'; ctx.fillText(en, right - w - 8, ly - 5); }
        });
        ctx.restore();
    }

    /* ---------- 畫一格 ---------- */
    let open = calm ? 1 : 0;
    function draw() {
        ctx.clearRect(0, 0, W, H);
        aim();
        const o = open * (tall ? Math.min(1.8, (H / unit - 6) * 0.113) : narrow ? 0.55 : 0.34); // 拆開的距離，數字越小鍵盤越扁
        const y = { case: 0, pcb: 0.4 + o * 2.4, plate: 0.75 + o * 4.7, sw: 0.89 + o * 6.6, cap: 1.45 + o * 9.4 };
        lift = 1 + o * 4.7;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 1;
        // 由下往上、由遠到近畫，前後遮擋就會正確
        const order = [...keys].sort((a, b) => Math.abs(b.z - eye.z) - Math.abs(a.z - eye.z) || Math.abs(b.x - eye.x) - Math.abs(a.x - eye.x));
        drawCase(y.case);
        ctx.lineWidth = 1; drawPcb(y.pcb);
        ctx.lineWidth = 1; drawPlate(y.plate);
        order.forEach((k) => drawSwitch(k, y.sw));
        order.forEach((k) => drawCap(k, y.cap));
        drawCallouts([y.cap, y.sw, y.plate, y.pcb, y.case + 0.5], open);
    }

    /* ---------- 尺寸 ---------- */
    function fit() {
        W = canvas.clientWidth; H = canvas.clientHeight;
        if (!W || !H) return;
        const dpr = Math.min(devicePixelRatio || 1, isLite() ? 1.25 : 2);
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        narrow = W < 560; tall = H > W; // 縮到左欄變直的時候，零件拆開一點
        unit = Math.min(W / (tall ? 23.5 : narrow ? 21.5 : 24), H / (narrow ? 10.6 : 9.6));
        cx = W * (narrow ? 0.425 : 0.5); cy = H * (tall ? 0.585 : narrow ? 0.53 : 0.5);
        draw();
    }

    /* ---------- 互動 ---------- */
    let aimX = 0, aimY = 0, spin = 0, drag = null, visible = true, running = false, ready = calm;
    const press = (k, ms = 130) => { if (!k) return; k.target = 1; clearTimeout(k.t); k.t = setTimeout(() => { k.target = 0; wake(); }, ms); wake(); };

    addEventListener('keydown', (e) => { // 打自己的鍵盤，畫面上的鍵會跟著按下去
        if (e.repeat || !visible || e.target.closest?.('input, select, textarea')) return;
        const k = byCode.get(e.code);
        if (k) { idle = performance.now(); press(k, 160); }
    });
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, spin, moved: false }; });
    addEventListener('pointermove', (e) => {
        if (drag) {
            const dx = e.clientX - drag.x;
            if (Math.abs(dx) > 5) drag.moved = true;
            spin = drag.spin + dx * 0.007;
        }
        if (isLite() && !drag) return; // 省電模式：鍵盤不跟著滑鼠轉，拖曳才轉
        if (e.pointerType === 'mouse' && visible && !isLite()) {
            aimX = e.clientX / innerWidth - 0.5;
            aimY = e.clientY / innerHeight - 0.5;
        }
        if (visible) { active = performance.now(); wake(); }
    }, { passive: true });
    addEventListener('scroll', () => { if (visible) wake(); }, { passive: true });
    addEventListener('pointerup', (e) => {
        if (drag && !drag.moved && e.target === canvas) {
            const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
            press(keys.find((k) => {
                if (!k.poly) return false;
                const path = new Path2D();
                k.poly.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
                const m = ctx.getTransform().a;
                return ctx.isPointInPath(path, x * m, y * m);
            }), 180);
        }
        drag = null;
    });
    addEventListener('pointercancel', () => { drag = null; });

    /* ---------- 動畫 ---------- */
    let last = 0, idle = 0, typed = 0, active = 0, slow = 0, nap = 0;
    function frame(t) {
        if (!visible) { running = false; return; }
        const gap = t - last;
        if (gap < (isLite() ? 38 : t - active > 1500 ? 30 : 14)) { requestAnimationFrame(frame); return; } // 一秒最多 60 張（高更新率螢幕也一樣），沒人在動它時 30 張
        slow = gap > 45 && gap < 400 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 25 && !isLite()) goLite(); // 一直跑不動
        const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
        last = t;
        const ease = (v, to, k) => v + (to - v) * (1 - Math.exp(-k * dt));
        const box = canvas.getBoundingClientRect(); // 拆開的程度跟著捲動走：露出越多，拆得越開
        const seen = tall ? 1 : Math.min(1, Math.max(0, ((innerHeight - box.top) / box.height - 0.3) / 0.7));
        const aimOpen = ready ? seen : 0, still = calm || isLite();
        open = ease(open, aimOpen, 6);
        if (Math.abs(open - aimOpen) > 0.004) active = t;
        if (!drag) spin = ease(spin, Math.round(spin / (Math.PI * 2)) * Math.PI * 2, 1.2); // 放手後慢慢轉回來
        yaw = ease(yaw, YAW + aimX * 0.5 + spin + (still ? 0 : Math.sin(t / 2600) * 0.05), 7);
        pitch = ease(pitch, (tall ? 0.72 : PITCH) + aimY * 0.22, 7);
        let moving = false;
        for (const k of keys) {
            k.down = ease(k.down, k.target, 26);
            if (Math.abs(k.down - k.target) > 0.01) moving = true;
        }
        if (!calm && ready && t - idle > 4200) { // 閒置時自己打 O W O
            if (t - typed > 190) { typed = t; press(OWO[step % 2]); if (++step === 3) { step = 0; idle = t; } }
        }
        draw();
        if (moving || drag) active = t;
        const settled = Math.abs(yaw - (YAW + aimX * 0.5 + spin)) < 0.002 && Math.abs(pitch - (tall ? 0.72 : PITCH) - aimY * 0.22) < 0.002 && Math.abs(open - aimOpen) < 0.004 && Math.abs(spin % (Math.PI * 2)) < 0.01;
        if (still && settled && !moving && !drag && !step) { // 停下來就不再重畫；省電模式隔幾秒醒來打一次 OWO
            running = false;
            clearTimeout(nap);
            if (!calm) nap = setTimeout(wake, Math.max(200, 4300 - (t - idle)));
            return;
        }
        requestAnimationFrame(frame);
    }
    let step = 0;
    function wake() {
        if (running || !visible) return;
        running = true;
        last = performance.now() - 40;
        requestAnimationFrame(frame);
    }

    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }, { threshold: [0, 1] }).observe(canvas); // 捲出畫面就停，省電
    new ResizeObserver(fit).observe(canvas);
    addEventListener('lite', () => { aimX = aimY = 0; fit(); });
    document.fonts?.ready.then(draw);
    setTimeout(() => { ready = true; idle = performance.now() - 2500; wake(); }, 1300); // 等開場動畫結束再展開
    fit();
    wake();

    /* ---------- 開關過往紀錄時，鍵盤滑到左欄／滑回最底下（位置由 cyber.css 決定） ---------- */
    const past = document.getElementById('past-archives');
    past?.querySelector('summary').addEventListener('click', (e) => {
        if (calm || isLite() || !document.startViewTransition || !matchMedia('(min-width: 1024px)').matches || document.body.classList.contains('force-mobile')) return;
        e.preventDefault();
        document.startViewTransition(() => { past.open = !past.open; });
    });
})();
