// Remedy 60 s film. render(t) is a pure function of time: it sets every style,
// so any frame can be rendered alone and renders the same way every time.
(() => {
  const DURATION = 60;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
  /** 0→1 over [a, a+d]. */
  const ramp = (t, a, d = 0.6) => ease((t - a) / d);
  const XF = 0.6;
  /** Scene visibility with crossfades at both ends. */
  const vis = (t, a, b) => Math.min(ramp(t, a - XF / 2, XF), 1 - ramp(t, b - XF / 2, XF));
  /** Fade + slide up for text and elements. */
  const rise = (el, t, a, dist = 30, d = 0.7) => {
    const p = out((t - a) / d);
    el.style.opacity = p;
    el.style.transform = `translateY(${(1 - p) * dist}px)`;
  };

  // ---------- build static pieces once ----------
  const shelfBoxes = $('shelfBoxes');
  const BOXES = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('div');
      b.className = 'box';
      b.style.left = `${400 + i * 128}px`;
      b.style.top = `${(row === 0 ? 330 : 560) - 130}px`;
      shelfBoxes.appendChild(b);
      BOXES.push(b);
    }
  }
  // Removal order: scattered, deterministic.
  const ORDER = [4, 11, 1, 15, 7, 9, 13, 2, 16, 6, 0, 12, 8, 17, 3, 10, 14, 5];

  const NODES = [
    [260, 220], [520, 140], [820, 230], [1100, 130], [1400, 210], [1680, 150],
    [180, 520], [420, 860], [700, 920], [1000, 860], [1300, 930], [1600, 860], [1760, 560],
    [330, 360], [1560, 380], [600, 780], [1340, 760],
  ];
  const EDGES = [];
  for (let i = 0; i < NODES.length; i++) {
    for (let j = i + 1; j < NODES.length; j++) {
      const [x1, y1] = NODES[i]; const [x2, y2] = NODES[j];
      if (Math.hypot(x2 - x1, y2 - y1) < 400) EDGES.push([i, j]);
    }
  }
  const nodesEl = $('nodes');
  const NODE_EL = NODES.map(([x, y]) => {
    const n = document.createElement('div');
    n.className = 'node';
    n.style.left = `${x}px`; n.style.top = `${y}px`;
    nodesEl.appendChild(n);
    return n;
  });
  const lines = $('lines');
  const LINE_EL = EDGES.map(([i, j]) => {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const [x1, y1] = NODES[i]; const [x2, y2] = NODES[j];
    l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    l.setAttribute('stroke', 'rgba(90,200,250,0.45)'); l.setAttribute('stroke-width', '3');
    const len = Math.hypot(x2 - x1, y2 - y1);
    l.setAttribute('stroke-dasharray', `${len}`);
    l.dataset.len = String(len);
    lines.appendChild(l);
    return l;
  });

  const POST = 'I have Tylenol if anyone needs it.';

  function render(t) {
    t = clamp(t, 0, DURATION);
    const scenes = [
      ['s1', 0, 6], ['s2', 6, 12], ['s3', 12, 19], ['s4', 19, 25], ['s5', 25, 29],
      ['s6', 29, 37], ['s7', 37, 44], ['s8', 44, 51], ['s9', 51, 56], ['s10', 56, 60.5],
    ];
    for (const [id, a, b] of scenes) {
      // The first scene starts fully visible (the global fade handles the open).
      $(id).style.opacity = a === 0 ? 1 - ramp(t, b - XF / 2, XF) : vis(t, a, b);
    }

    // Global fade in / out.
    $('fade').style.opacity = Math.max(1 - ramp(t, 0, 0.8), ramp(t, 59.3, 0.7));

    // 1. Shelves empty out, one box at a time.
    ORDER.forEach((idx, k) => {
      const p = ramp(t, 0.8 + k * 0.22, 0.35);
      BOXES[idx].style.opacity = 1 - p;
      BOXES[idx].style.transform = `translateY(${p * -18}px)`;
    });
    rise($('c1'), t, 1.4);

    // 2. One has, one needs; a dashed line tries to connect them.
    rise($('c2'), t, 7.0);
    const hold = ramp(t, 7.6, 0.6);
    $('hold').style.opacity = hold;
    $('ask').style.opacity = ramp(t, 8.2, 0.6);
    $('ask').style.transform = `scale(${0.7 + 0.3 * out((t - 8.2) / 0.6)})`;
    $('dash').style.width = `${560 * ease((t - 9.0) / 1.8)}px`;

    // 3. The post is typed, then REMOVED.
    const chars = Math.round(POST.length * clamp((t - 12.6) / 2.0));
    $('postText').textContent = POST.slice(0, chars) || ' ';
    rise($('post'), t, 12.2, 40);
    const stampIn = (t - 15.5) / 0.35;
    const stamp = $('stamp');
    if (stampIn <= 0) {
      stamp.style.opacity = 0;
    } else {
      const p = out(stampIn);
      stamp.style.opacity = p;
      stamp.style.transform = `rotate(-9deg) scale(${2.2 - 1.2 * p})`;
    }
    const grey = ramp(t, 15.6, 0.8);
    const postEl = $('post');
    postEl.style.filter = `grayscale(${grey}) blur(${grey * 2}px)`;
    postEl.style.opacity = Math.min(Number(postEl.style.opacity), 1 - 0.45 * grey);
    rise($('c3'), t, 16.3);

    // 4. The turn.
    rise($('c4a'), t, 19.4);
    rise($('c4b'), t, 20.6);

    // 5. Remedy.
    const tp = out((t - 25.1) / 0.9);
    $('tile').style.opacity = tp;
    $('tile').style.transform = `scale(${0.8 + 0.2 * tp})`;
    const wp = out((t - 25.5) / 0.8);
    $('word').style.opacity = wp;
    $('word').style.transform = `translateX(${(1 - wp) * -30}px)`;
    rise($('c5'), t, 26.3);

    // 6. Snap + check.
    rise($('p6'), t, 29.0, 60, 0.9);
    rise($('c6a'), t, 29.6);
    rise($('c6b'), t, 31.6);
    rise($('c6c'), t, 33.8);
    const scanP = clamp((t - 30.4) / 2.0);
    const scan = $('scan');
    scan.style.opacity = scanP > 0 && scanP < 1 ? 1 : 0;
    scan.style.top = `${210 + 360 * ease(scanP)}px`;
    const sheet = out((t - 32.6) / 0.7);
    $('sheet').style.transform = `translateY(${(1 - sheet) * 440}px)`;

    // 7. Browse, then a private chat.
    rise($('p7'), t, 37.0, 60, 0.9);
    rise($('c7a'), t, 37.5);
    rise($('c7b'), t, 39.6);
    rise($('c7c'), t, 41.2);
    const chat = ramp(t, 39.4, 0.6);
    $('chat7').style.opacity = chat;
    $('chat7').style.transform = `translateX(${(1 - chat) * 60}px)`;
    rise($('b1'), t, 40.0, 16, 0.4);
    rise($('b2'), t, 41.0, 16, 0.4);
    rise($('b3'), t, 42.0, 16, 0.4);

    // 8. Badges pop in.
    rise($('p8'), t, 44.0, 60, 0.9);
    ['bd1', 'bd2', 'bd3', 'bd4'].forEach((id, k) => {
      const p = out((t - (45.0 + k * 0.8)) / 0.35);
      const el = $(id);
      el.style.opacity = p;
      el.style.transform = `scale(${0.6 + 0.4 * p})`;
      el.style.display = 'inline-flex';
    });
    rise($('c8a'), t, 44.6);
    rise($('c8b'), t, 46.4);

    // 9. Decentralized: a network draws itself.
    NODE_EL.forEach((n, k) => {
      const p = out((t - (51.0 + k * 0.08)) / 0.4);
      n.style.opacity = 0.9 * p;
      n.style.transform = `scale(${p})`;
    });
    LINE_EL.forEach((l, k) => {
      const p = ease((t - (51.4 + k * 0.03)) / 1.0);
      l.setAttribute('stroke-dashoffset', String(Number(l.dataset.len) * (1 - p)));
    });
    rise($('c9a'), t, 51.6);
    rise($('c9b'), t, 52.6);
    rise($('c9c'), t, 53.6);

    // 10. End card.
    rise($('c10a'), t, 56.3);
    rise($('c10b'), t, 56.9);
    rise($('cta'), t, 57.5);
  }

  window.DURATION = DURATION;
  window.render = render;

  const q = new URLSearchParams(location.search);
  if (q.has('play')) {
    const start = performance.now();
    const loop = () => { render(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  } else {
    render(Number(q.get('t') ?? 0));
  }
})();
