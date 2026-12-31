(() => {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const small = () => window.innerWidth < 900;

  function prep(c) {
    const r = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth || window.innerWidth;
    const h = c.clientHeight || window.innerHeight;
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) {
      c.width = Math.round(w * r);
      c.height = Math.round(h * r);
    }
    const g = c.getContext("2d");
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, w, h);
    g.lineJoin = "round";
    return [g, w, h];
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ==================== 1. Graceful Asset Fallbacks ==================== */
  function attachFallback(img, wrapper) {
    if (!img || !wrapper) return;
    const markMissing = () => wrapper.classList.add("no-img");
    img.addEventListener("error", markMissing);
    if (img.complete && img.naturalWidth === 0) markMissing();
  }

  attachFallback(document.getElementById("hero-photo"), document.querySelector(".figure"));
  attachFallback(document.querySelector(".desk img"), document.querySelector(".desk"));
  document.querySelectorAll(".cert .see").forEach((btn) => {
    attachFallback(btn.querySelector("img"), btn);
  });

  /* ==================== 2. Scroll Progress Bars & Active Nav ==================== */
  const barL = document.getElementById("progress");
  const barR = document.getElementById("progress2");
  const navLinks = Array.from(document.querySelectorAll("nav a:not(.nav-mark)"));
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

  function updateScrollUI() {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? clamp(window.scrollY / docH) : 0;
    if (barL) barL.style.transform = `scaleY(${pct})`;
    if (barR) barR.style.transform = `scaleY(${pct})`;

    const probe = window.scrollY + window.innerHeight * 0.35;
    let activeId = "home";
    for (const sec of sections) {
      if (sec.offsetTop <= probe) activeId = sec.id;
    }
    navLinks.forEach((a) => {
      a.classList.toggle("on", a.getAttribute("href") === `#${activeId}`);
    });

    updateStoryWords();
    drawJourneyPath();
  }

  window.addEventListener("scroll", updateScrollUI, { passive: true });
  window.addEventListener("resize", () => {
    drawJourneyPath();
    layoutOrbit();
  });

  /* ==================== 3. Liquid Glass Specular Cursor, 3D Card Tilt, Hero Parallax & Hand Tracking ==================== */
  const hand = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const heroFig = document.querySelector("#home .figure");
  document.addEventListener("pointermove", (e) => {
    hand.x = e.clientX;
    hand.y = e.clientY;
    if (!prefersReduced && heroFig && window.innerWidth > 900 && window.scrollY < window.innerHeight) {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      heroFig.style.setProperty("--px", `${(nx * 2).toFixed(1)}px`);
      heroFig.style.setProperty("--py", `${(ny * 1.5).toFixed(1)}px`);
    }
    document.querySelectorAll(".glass:hover, .card:hover").forEach((el) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  }, { passive: true });

  // Subtle 3D tilt on non-orbit cards (matches reference card hover feel)
  if (!prefersReduced) {
    document.querySelectorAll(".card:not(.pc)").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(700px) rotateY(${(px * 6).toFixed(2)}deg) rotateX(${(-py * 6).toFixed(2)}deg)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* ==================== 4. Story Word-by-Word Scroll Reveal ==================== */
  const story = document.getElementById("story");
  let storyWords = [];
  if (story) {
    const walker = document.createTreeWalker(story, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    textNodes.forEach((node) => {
      const parts = node.textContent.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      parts.forEach((part) => {
        if (!part.trim()) {
          frag.appendChild(document.createTextNode(part));
        } else {
          const span = document.createElement("span");
          span.className = "wd";
          span.textContent = part;
          frag.appendChild(span);
          storyWords.push(span);
        }
      });
      node.parentNode.replaceChild(frag, node);
    });
  }

  function updateStoryWords() {
    if (!story || !storyWords.length) return;
    const r = story.getBoundingClientRect();
    const start = window.innerHeight * 0.92;
    const end = window.innerHeight * 0.25;
    const progress = clamp((start - r.top) / (start - end + r.height * 0.35));
    const count = Math.ceil(progress * storyWords.length);
    storyWords.forEach((w, idx) => w.classList.toggle("lit", idx < count));
  }

  /* ==================== 5. Animated Counters ==================== */
  const countEls = document.querySelectorAll("[data-count]");
  const countObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.count);
      const suffix = el.dataset.suffix || "";
      countObserver.unobserve(el);
      if (prefersReduced) {
        el.textContent = `${target}${suffix}`;
        return;
      }
      const start = performance.now();
      const dur = 1100;
      function tick(now) {
        const t = Math.min(1, (now - start) / dur);
        el.textContent = `${Math.round(target * ease(t))}${suffix}`;
        if (t < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.4 });
  countEls.forEach((el) => countObserver.observe(el));

  /* ==================== 6. Glowing Cursor Sprites, Arrow-Circle Intro & Crew ==================== */
  const COLOURS = ["#5b93ff", "#ffd02e", "#ff4f93", "#b06bff", "#ff8126", "#3fdcd6", "#56e36f", "#d8f23a", "#ff4a4a"];
  const NAMES = ["Data", "Features", "Model", "Trainer", "Tester", "Critic", "Metrics", "Deploy", "Tuner", "Vision", "ResNeXt", "Django", "React"];
  const DOING = {
    Card: "filling in",
    Details: "blocking out",
    Photo: "materializing",
    Heading: "typing",
    Stats: "placing",
    Timeline: "aligning",
    Milestone: "connecting",
    Form: "wiring up",
  };

  // Pre-render glowing crisp pointer arrow sprites (fast & razor sharp)
  const sprites = COLOURS.map((c) => {
    const s = document.createElement("canvas");
    s.width = s.height = 128;
    const g = s.getContext("2d");
    g.translate(64, 64);
    g.scale(2.2, 2.2);
    const p = new Path2D("M0 0l6 15 2.4-6.4L15 6z");
    g.shadowColor = c;
    g.shadowBlur = 26;
    g.fillStyle = c;
    g.fill(p);
    g.shadowBlur = 0;
    g.strokeStyle = "#ffffffb8";
    g.lineWidth = 0.9;
    g.stroke(p);
    return s;
  });

  const drawArrow = (g, x, y, c, size = 1, turn = 0, alpha = 1) => {
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.rotate(turn);
    g.scale(size / 2.2, size / 2.2);
    g.drawImage(sprites[c], -64, -64);
    g.restore();
  };

  const heading = (dx, dy) => Math.atan2(dy, dx) + 2.3;

  // Figma-style reveal wireframe frame with blue name & dimension pills
  const drawFrame = (g, r, w, h, name, a, tint = 0.16) => {
    g.save();
    g.globalAlpha = a;
    g.fillStyle = `rgba(255, 190, 178, ${tint})`;
    g.fillRect(r.left, r.top, w, h);
    g.strokeStyle = "#e6edff";
    g.lineWidth = 1.3;
    g.strokeRect(r.left, r.top, w, h);
    g.font = '600 11px "Instrument Sans", sans-serif';
    g.textBaseline = "middle";
    const tag = (t, x, y) => {
      const q = g.measureText(t).width + 10;
      const cx = clamp(x, 6, window.innerWidth - q - 6);
      const cy = clamp(y, 6, window.innerHeight - 20);
      g.fillStyle = "#3f7cff";
      g.fillRect(cx, cy, q, 16);
      g.fillStyle = "#fff";
      g.fillText(t, cx + 5, cy + 8.5);
    };
    tag(name, r.left - 0.5, r.top - 18);
    const dim = `${Math.round(w)} × ${Math.round(h)}`;
    tag(dim, r.left + w / 2 - g.measureText(dim).width / 2 - 5, r.top + h + 5);
    g.restore();
  };

  const crewCanvas = document.getElementById("crew");
  const introEl = document.getElementById("intro");
  const homeEl = document.getElementById("home");
  const discEl = document.getElementById("team");

  const activeCount = small() ? 6 : 13;
  const crew = NAMES.slice(0, activeCount).map((name, i) => ({
    name,
    i,
    c: i % COLOURS.length,
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    tx: window.innerWidth / 2,
    ty: window.innerHeight / 2,
    rest: 0,
    say: "",
    job: null,
    sel: null,
    at: null,
    off: [0, 0],
    cross: false,
    path: [],
    show: 0,
    turn: 0,
  }));

  const queue = [];
  const FLY = 380;
  const DRAW = 410;

  const revealEl = (el) => {
    el.classList.remove("wait");
    el.classList.add("built");
  };

  const buildTargets = Array.from(document.querySelectorAll("[data-build]"));
  if (prefersReduced) {
    buildTargets.forEach(revealEl);
    document.querySelectorAll(".tile").forEach((t) => t.classList.add("in"));
    document.documentElement.classList.remove("intro");
    if (introEl) introEl.hidden = true;
  } else {
    buildTargets.forEach((el) => el.classList.add("wait"));

    const seen = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            seen.unobserve(e.target);
            queue.push({ el: e.target, at: performance.now() });
          } else if (e.boundingClientRect.bottom < 0) {
            seen.unobserve(e.target);
            revealEl(e.target);
          }
        });
      },
      { rootMargin: "0px 0px -6% 0px" }
    );
    buildTargets.forEach((el) => seen.observe(el));

    const tileObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            tileObs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    document.querySelectorAll(".tile").forEach((t) => tileObs.observe(t));

    // Exact reference arrow-circle swarm: 52 arrows (46 base + 6 extra) converging & swirling around HKS
    const SW = 52;
    let ready = false;
    let born = 0;
    let went = 0;
    let nextStart = 0;
    let heroEnd = 0;

    const place = (i, age) => {
      const reach =
        Math.min(200, window.innerWidth * 0.31) *
        (age < 0.78 ? 1 + Math.pow(1 - age / 0.78, 2) * 5.2 : 1);
      const a = i * 2.39996 + Math.max(0, age - 0.38) * 1.55;
      const k = reach * (0.45 + (0.62 * ((i * 7) % 11)) / 10);
      const x = Math.cos(a) * k * 1.26;
      const y = Math.sin(a) * k * 0.82;
      return [
        window.innerWidth / 2 + x * 0.97 - y * 0.2,
        window.innerHeight / 2 + y + x * 0.16,
      ];
    };

    const startJob = (a, el) => {
      const kind = el.dataset.build || "Block";
      a.sel = null;
      a.at = null;
      a.say = pick(["blocking out", "laying out", "adding frame"]);
      a.job = {
        el,
        kind,
        t0: performance.now(),
        from: [a.x, a.y],
        on: false,
        fill: 820,
      };
    };

    const workJob = (g, a, now) => {
      const j = a.job;
      const r = j.el.getBoundingClientRect();
      const t = now - j.t0;
      if (r.bottom < 0) {
        revealEl(j.el);
        a.job = null;
        return;
      }
      if (t < FLY) {
        const e = ease(t / FLY);
        a.x = j.from[0] + (r.left - j.from[0]) * e;
        a.y = j.from[1] + (r.top - j.from[1]) * e;
        return;
      }
      const d = ease(clamp((t - FLY) / DRAW));
      const p = clamp((t - FLY - DRAW) / j.fill);
      const gone = clamp((t - FLY - DRAW - j.fill) / 300);
      drawFrame(g, r, r.width * d, r.height * d, j.kind, 1 - gone, 0.2 - 0.08 * p);
      a.cross = p < 1;
      if (d < 1) {
        a.x = r.left + r.width * d;
        a.y = r.top + r.height * d;
        return;
      }
      if (!j.on) {
        j.on = true;
        a.say = DOING[j.kind] || "filling in";
        revealEl(j.el);
      }
      a.x += (r.left + r.width * (0.5 + Math.sin(now / 380 + a.i) * 0.08) - a.x) * 0.16;
      a.y += (r.top + r.height * (0.55 + Math.cos(now / 300 + a.i) * 0.08) - a.y) * 0.16;
      if (gone === 1) {
        a.job = null;
        a.cross = false;
        a.say = "";
        a.rest = now + 600 + Math.random() * 900;
        a.tx = a.x + 26;
        a.ty = a.y + 22;
      }
    };

    const wander = (g, a, now) => {
      if (now > a.rest) {
        a.rest = now + 2200 + Math.random() * 3200;
        a.say = "";
        a.sel = null;
        const near = Array.from(document.querySelectorAll(".built")).filter((e) => {
          const r = e.getBoundingClientRect();
          return r.top > 60 && r.bottom < window.innerHeight - 40 && r.width;
        });
        const el = Math.random() < 0.72 && near.length ? pick(near) : null;
        if (el) {
          const r = el.getBoundingClientRect();
          a.sel = Math.random() < 0.3 && !crew.some((b) => b.sel) ? el : null;
          a.say = a.sel
            ? "selecting"
            : pick(["reviewing", "commenting", "tweaking", "tuning", "testing", ""]);
          a.off = [Math.min(r.width, window.innerWidth - r.left - 110), r.height + 4];
          a.at = el;
        } else {
          a.at = null;
          a.tx = window.innerWidth * (0.07 + Math.random() * 0.8);
          a.ty = window.innerHeight * (0.14 + Math.random() * 0.72);
        }
      }
      if (a.at) {
        const r = a.at.getBoundingClientRect();
        a.tx = r.left + a.off[0];
        a.ty = r.top + a.off[1];
        if (r.bottom < 0) {
          a.at = null;
          a.rest = 0;
        }
      }
      a.x += (a.tx - a.x) * 0.05;
      a.y += (a.ty - a.y) * 0.05;

      // Cyan Figma selection box with 4 white corner resize handles
      if (a.sel && Math.hypot(a.tx - a.x, a.ty - a.y) < 34) {
        const r = a.sel.getBoundingClientRect();
        g.save();
        g.strokeStyle = "#7fdcec";
        g.lineWidth = 1.25;
        g.strokeRect(r.left - 4, r.top - 4, r.width + 8, r.height + 8);
        g.fillStyle = "#fff";
        for (const x of [r.left - 4, r.right + 4]) {
          for (const y of [r.top - 4, r.bottom + 4]) {
            g.fillRect(x - 3, y - 3, 6, 6);
            g.strokeRect(x - 3, y - 3, 6, 6);
          }
        }
        g.restore();
      }
    };

    const drawCursor = (g, a) => {
      const old = a.path[0];
      const fast = old && Math.hypot(a.x - old[0], a.y - old[1]) > 55;
      a.path.push([a.x, a.y]);
      if (a.path.length > 7) a.path.shift();
      a.show += ((a.job || a.i < (small() ? 3 : 8) ? 1 : 0) - a.show) * 0.08;
      if (a.show < 0.02) return;

      const xClamp = clamp(a.x, 8, window.innerWidth - 96);
      const yClamp = clamp(a.y, 8, window.innerHeight - 36);

      g.save();
      g.globalAlpha = a.show;
      a.turn = fast && !a.cross ? heading(a.x - old[0], a.y - old[1]) : 0;

      // Motion-ghost trail when zipping fast
      if (fast) {
        for (const [k, al] of [[1, 0.16], [3, 0.3], [5, 0.5]]) {
          if (a.path[k]) {
            drawArrow(g, a.path[k][0], a.path[k][1], a.c, 1, heading(a.x - old[0], a.y - old[1]), al);
          }
        }
      }

      if (a.cross) {
        g.strokeStyle = COLOURS[a.c];
        g.lineWidth = 1.6;
        g.beginPath();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          g.moveTo(xClamp + dx * 3, yClamp + dy * 3);
          g.lineTo(xClamp + dx * 9, yClamp + dy * 9);
        }
        g.stroke();
      } else {
        drawArrow(g, xClamp, yClamp, a.c, 1, a.turn);
      }

      g.font = '700 12px "Instrument Sans", sans-serif';
      g.textBaseline = "middle";
      const lx = xClamp + 12;
      const ly = yClamp + 14;
      const lw = g.measureText(a.name).width + 14;
      g.fillStyle = COLOURS[a.c];
      roundRect(g, lx, ly, lw, 20, 4);
      g.fill();
      g.fillStyle = "#14080a";
      g.fillText(a.name, lx + 7, ly + 10.5);

      if (a.say && !small()) {
        g.font = "600 11px Consolas, monospace";
        const qw = g.measureText(a.say).width + 12;
        if (lx + lw + 2 + qw < window.innerWidth - 6) {
          g.fillStyle = "#000";
          roundRect(g, lx + lw + 2, ly, qw, 20, 4);
          g.fill();
          g.fillStyle = "#fff";
          g.fillText(a.say, lx + lw + 8, ly + 10.5);
        }
      }
      g.restore();
    };

    const drawSwarm = (g, now) => {
      const age = ((ready ? went : now) - born) / 1000;
      const after = ready ? (now - went) / 1000 : 0;
      if (after > 2.4) return;
      for (let i = 0; i < SW; i++) {
        const alpha = ready
          ? clamp((0.5 + ((i * 13) % 19) / 10 - after) * 3)
          : clamp(age * 5);
        if (!alpha) continue;
        const [x, y] = place(i, age);
        const [px, py] = place(i, age - 0.05);
        const size = 0.56 + ((i * 7) % 5) * 0.13;
        const turn = ready ? i * 0.5 * clamp(1 - after * 2) : heading(x - px, y - py);
        if (age < 0.78) {
          for (const [d, al] of [[0.09, 0.15], [0.06, 0.3], [0.03, 0.5]]) {
            const [qx, qy] = place(i, Math.max(0, age - d));
            drawArrow(g, qx, qy, i % COLOURS.length, size, turn, al * alpha);
          }
        }
        drawArrow(
          g,
          x,
          y + Math.sin(now / 400 + i) * after * 3,
          i % COLOURS.length,
          size,
          turn,
          alpha
        );
      }
    };

    const openPortfolio = () => {
      if (ready) return;
      const now = performance.now();
      ready = true;
      went = now;
      introEl?.classList.add("bye");
      if (window.scrollY < 50) heroEnd = now + 2600;
      crew.forEach((a, i) => {
        [a.x, a.y] = place(i * 3, (now - born) / 1000);
        a.tx = a.x;
        a.ty = a.y;
        a.rest = now + 600;
      });
      queue.forEach((q) => {
        q.at = now;
      });
      setTimeout(() => {
        document.documentElement.classList.remove("intro");
        if (introEl) introEl.hidden = true;
      }, 440);
    };

    const tickCrew = (now) => {
      born = born || now;
      if (crewCanvas) {
        const [g] = prep(crewCanvas);
        if (heroEnd && now < heroEnd + 500 && homeEl) {
          const r = homeEl.getBoundingClientRect();
          const d = ease(clamp((now - went) / 420));
          const a = clamp((heroEnd + 500 - now) / 500);
          if (now > went) {
            drawFrame(g, { left: 2, top: Math.max(2, r.top + 14) }, (r.width - 4) * d, (r.height - 96) * d, "Hero", a, 0.08);
          }
        }
        if (!ready && now - born > 1950) openPortfolio();
        if (!ready || now - went < 2400) drawSwarm(g, now);
        if (ready) {
          if (queue.length && now > nextStart) {
            const { el, at } = queue[0];
            const r = el.getBoundingClientRect();
            const free = crew.filter((a) => !a.job);
            if (r.bottom < 0) revealEl(queue.shift().el);
            else if (free.length) {
              queue.shift();
              free.sort(
                (p, q) =>
                  Math.hypot(p.x - r.left, p.y - r.top) -
                  Math.hypot(q.x - r.left, q.y - r.top)
              );
              startJob(free[0], el);
              nextStart = now + 60;
            } else if (now - at > 1000) revealEl(queue.shift().el);
          }
          for (const a of crew) {
            if (a.job) workJob(g, a, now);
            else wander(g, a, now);
          }
          for (const a of crew) drawCursor(g, a);
        }
      }
      requestAnimationFrame(tickCrew);
    };

    // Play the circle-of-arrows opening transition on EVERY fresh page load / refresh
    if (window.scrollY > 50 && window.location.hash) {
      openPortfolio();
    } else {
      if (introEl) introEl.hidden = false;
      for (const type of ["wheel", "pointerdown", "keydown", "touchmove"]) {
        window.addEventListener(type, openPortfolio, { once: true, passive: true });
      }
    }
    document.fonts.load("80px Anton").finally(() => requestAnimationFrame(tickCrew));

    // Click empty space and free crew arrows swoop over saying "hi!"
    window.addEventListener("pointerdown", (e) => {
      if (!ready || e.target.closest("a, button, input, textarea, dialog")) return;
      crew.forEach((a, i) => {
        if (!a.job) {
          a.at = a.sel = null;
          a.tx = e.clientX + Math.cos(i * 0.85) * 78;
          a.ty = e.clientY + Math.sin(i * 0.85) * 66;
          a.rest = performance.now() + 2100;
          a.say = pick(["hi!", "ready", "ship it"]);
        }
      });
    });
  }

  /* ==================== 7. Team 90-Arrow Interactive Disc (#team in Contact) ==================== */
  const drawTeam = (now) => {
    if (discEl) {
      const box = discEl.getBoundingClientRect();
      if (box.bottom > 0 && box.top < window.innerHeight) {
        const [g, w] = prep(discEl);
        for (let i = 0; i < 90; i++) {
          const k = Math.sqrt((i + 0.5) / 90);
          const a = i * 2.39996 + now / 8000;
          const r = w * 0.45 * k + Math.sin(now / 800 + i) * 4.5;
          const x = w / 2 + Math.cos(a) * r;
          const y = w / 2 + Math.sin(a) * r;
          drawArrow(
            g,
            x,
            y,
            i % COLOURS.length,
            0.44 + ((i * 7) % 6) * 0.15,
            heading(hand.x - box.left - x, hand.y - box.top - y)
          );
        }
      }
    }
    if (!prefersReduced) requestAnimationFrame(drawTeam);
  };
  if (discEl) requestAnimationFrame(drawTeam);

  /* ==================== 8. Live Code Overlay Canvas (#live in About) ==================== */
  const liveCanvas = document.getElementById("live");
  const liveCtx = liveCanvas?.getContext("2d");
  const codeLines = [
    "$ python train_deepfake.py --epochs 40",
    "model = ResNeXt50() + LSTM(2048 -> 512)",
    "dataset: 10,000+ videos · 3 benchmarks",
    "precision: 0.94  |  false_pos: -12%",
    "--------------------------------------",
    "$ python symptom_rf.py --cv 5",
    "kaggle_rows: 50,000+ · RandomForest",
    "accuracy: 0.92   |  f1_gain: +15%",
    "status: READY_TO_SHIP ✓",
  ];
  let liveTick = 0;

  function renderLive() {
    if (!liveCanvas || !liveCtx) return;
    const rect = liveCanvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    liveCanvas.width = rect.width * dpr;
    liveCanvas.height = rect.height * dpr;
    liveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    liveCtx.clearRect(0, 0, rect.width, rect.height);
    const boxW = rect.width - 36;
    const boxH = Math.min(230, rect.height - 60);
    const bx = 18;
    const by = 22;

    liveCtx.fillStyle = "rgba(10, 5, 6, 0.72)";
    roundRect(liveCtx, bx, by, boxW, boxH, 14);
    liveCtx.fill();
    liveCtx.strokeStyle = "rgba(255, 138, 128, 0.35)";
    liveCtx.lineWidth = 1;
    liveCtx.stroke();

    ["#ff5a50", "#ffbd39", "#6df2ab"].forEach((c, i) => {
      liveCtx.fillStyle = c;
      liveCtx.beginPath();
      liveCtx.arc(bx + 16 + i * 14, by + 16, 4, 0, Math.PI * 2);
      liveCtx.fill();
    });

    liveCtx.font = "600 11.5px Consolas, monospace";
    const totalChars = codeLines.join("").length;
    const shown = prefersReduced ? totalChars : liveTick % (totalChars + 80);
    let left = shown;

    codeLines.forEach((line, i) => {
      if (left <= 0) return;
      const chunk = line.slice(0, left);
      left -= line.length;
      liveCtx.fillStyle =
        i === 3 || i === 7 || i === 8
          ? "#6df2ab"
          : line.startsWith("$")
          ? "#ff8a80"
          : "#fff6f2dd";
      liveCtx.fillText(chunk, bx + 16, by + 44 + i * 19);
    });

    if (!prefersReduced && Math.floor(liveTick / 16) % 2 === 0) {
      liveCtx.fillStyle = "#ff2a23";
      liveCtx.fillRect(bx + 16, by + boxH - 22, 8, 12);
    }

    liveTick += 1.1;
  }
  if (liveCanvas) {
    renderLive();
    if (!prefersReduced) setInterval(renderLive, 65);
  }

  /* ==================== 9. Continuous 3D Circular Project Orbit (exact reference) ==================== */
  const ring = document.getElementById("ring");
  const pcs = ring ? Array.from(ring.querySelectorAll(".pc")) : [];
  const orbitCanvas = document.getElementById("orbit");
  const orbCaption = document.getElementById("orb-caption");
  const orbTitles = [
    "DeepFake Detection System — ResNeXt + LSTM (94% precision)",
    "Disease Prediction Engine — Random Forest & Naïve Bayes (92% acc)",
    "Transcriber App — Fast speech-to-text workflow",
    "Vultr Cloud Finalist — Top 10 of 500+ teams in 48 hours",
  ];
  const many = pcs.length;
  let spin = 0;
  let push = 0;
  let ringAt = 0;

  const layRing = () => {
    if (!ring || !many) return;
    const w = ring.clientWidth;
    const h = ring.clientHeight;
    const cw = pcs[0].offsetWidth;
    const ch = pcs[0].offsetHeight;
    const rx = Math.min(w * 0.5 - cw * 0.28, 460);
    const ry = h * 0.23;

    pcs.forEach((c, i) => {
      const a = ((i - spin) * 6.28319) / many;
      const z = (Math.cos(a) + 1) / 2;
      const s = 0.52 + 0.48 * Math.pow(z, 1.35);
      c.style.transform = `translate(-50%, 0) translate(${(Math.sin(a) * rx).toFixed(1)}px, ${(h - ch - 34 - (1 - z) * ry * 2).toFixed(1)}px) scale(${s.toFixed(3)})`;
      c.style.zIndex = String(Math.round(z * 100));
      c.style.filter = z > 0.96 ? "" : `brightness(${(0.42 + z * 0.55).toFixed(3)})`;
      c.classList.toggle("front", z > 0.96);
    });

    if (orbCaption) {
      const frontIdx = ((Math.round(spin) % many) + many) % many;
      orbCaption.textContent = orbTitles[frontIdx];
    }

    if (orbitCanvas && orbitCanvas.dataset.size !== `${w}x${h}`) {
      orbitCanvas.dataset.size = `${w}x${h}`;
      const [g] = prep(orbitCanvas);
      const cy = h - 34 - ry;
      for (const [k, al] of [[1, 0.55], [1.12, 0.22], [0.86, 0.22]]) {
        g.strokeStyle = `rgba(255, 74, 64, ${al})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(w / 2, cy, Math.max(10, rx * k), Math.max(10, ry * k), 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  };

  const turnRing = (now) => {
    if (ring && many) {
      const dt = Math.min(0.05, Math.max(0, (now - ringAt) / 1000));
      const r = ring.getBoundingClientRect();
      ringAt = now;
      if (r.bottom > 0 && r.top < window.innerHeight) {
        if (!prefersReduced) {
          const jump = push * Math.min(1, dt * 5);
          push -= jump;
          spin += jump + dt * (0.2 + 0.2 * Math.pow(Math.sin(Math.PI * spin), 2));
        }
        layRing();
      }
    }
    requestAnimationFrame(turnRing);
  };

  let grab = null;
  let dragged = false;
  pcs.forEach((c, i) => {
    c.addEventListener("click", () => {
      if (dragged) return;
      const d = ((((i - spin) % many) + many) % many);
      push = d > many / 2 ? d - many : d;
    });
  });

  ring?.addEventListener("pointerdown", (e) => {
    grab = e.clientX;
    dragged = false;
  });
  document.getElementById("orb-prev")?.addEventListener("click", () => {
    push -= 1;
  });
  document.getElementById("orb-next")?.addEventListener("click", () => {
    push += 1;
  });
  window.addEventListener("pointerup", (e) => {
    if (grab !== null && Math.abs(e.clientX - grab) > 45) {
      dragged = true;
      push = e.clientX < grab ? 1 : -1;
    }
    grab = null;
  });

  const layoutOrbit = () => {
    if (orbitCanvas) orbitCanvas.dataset.size = "";
    layRing();
  };
  if (ring && many) {
    layRing();
    requestAnimationFrame(turnRing);
  }

  /* ==================== 10. Interactive Demo Toggles ==================== */
  document.querySelectorAll(".demo-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.demo;
      const panel = document.getElementById(targetId);
      if (!panel) return;
      document.querySelectorAll(".demo").forEach((d) => {
        if (d.id !== targetId) d.hidden = true;
      });
      panel.hidden = false;
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (targetId === "demo-deepfake") drawDeepfakeFrame();
    });
  });

  document.querySelectorAll(".demo-close").forEach((btn) => {
    btn.addEventListener("click", () => {
      const panel = document.getElementById(btn.dataset.close);
      if (panel) panel.hidden = true;
    });
  });

  /* ==================== 11. DeepFake Detection Simulator ==================== */
  const dfCanvas = document.getElementById("df-canvas");
  const dfCtx = dfCanvas?.getContext("2d");
  const dfThresh = document.getElementById("df-thresh");
  const dfThreshVal = document.getElementById("df-thresh-val");
  const dfVerdict = document.getElementById("df-verdict");
  const dfScore = document.getElementById("df-score");
  const dfDesc = document.getElementById("df-desc");

  const clipProfiles = {
    authentic: {
      prob: 0.14,
      desc: "Consistent facial geometry across consecutive LSTM temporal frames; low artifact variance.",
      frames: [0.12, 0.15, 0.11, 0.18, 0.14, 0.09, 0.16, 0.13, 0.15, 0.12, 0.14, 0.11, 0.16, 0.13, 0.14, 0.12],
    },
    faceswap: {
      prob: 0.91,
      desc: "Strong spatial blending seams along jawline & eye sockets flagged by ResNeXt-50 feature maps.",
      frames: [0.76, 0.88, 0.93, 0.91, 0.84, 0.95, 0.92, 0.89, 0.94, 0.91, 0.87, 0.93, 0.96, 0.9, 0.89, 0.92],
    },
    lipsync: {
      prob: 0.78,
      desc: "Temporal jitter detected in lower-face landmarks across LSTM sequence window frames 5–12.",
      frames: [0.28, 0.34, 0.45, 0.62, 0.84, 0.89, 0.82, 0.79, 0.88, 0.85, 0.77, 0.73, 0.49, 0.38, 0.32, 0.29],
    },
    splice: {
      prob: 0.64,
      desc: "Abrupt compression/lighting discontinuity between spliced frames 7–10 triggers anomaly spike.",
      frames: [0.18, 0.21, 0.19, 0.22, 0.2, 0.25, 0.89, 0.94, 0.92, 0.86, 0.28, 0.23, 0.19, 0.21, 0.18, 0.2],
    },
  };

  let activeClip = "authentic";
  let scanPhase = 0;

  function drawDeepfakeFrame() {
    if (!dfCanvas || !dfCtx) return;
    const W = dfCanvas.width;
    const H = dfCanvas.height;
    const profile = clipProfiles[activeClip];
    const thresh = Number(dfThresh?.value || 0.55);
    const isFake = profile.prob >= thresh;

    dfCtx.clearRect(0, 0, W, H);
    const bg = dfCtx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#1c0a0d");
    bg.addColorStop(1, "#0d0406");
    dfCtx.fillStyle = bg;
    dfCtx.fillRect(0, 0, W, H);

    dfCtx.strokeStyle = "rgba(255,255,255,0.05)";
    dfCtx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      dfCtx.beginPath();
      dfCtx.moveTo(x, 0);
      dfCtx.lineTo(x, H);
      dfCtx.stroke();
    }

    const fx = 34;
    const fy = 26;
    const fw = 128;
    const fh = 128;
    dfCtx.fillStyle = "rgba(255,255,255,0.04)";
    roundRect(dfCtx, fx, fy, fw, fh, 12);
    dfCtx.fill();

    dfCtx.strokeStyle = isFake ? "#ff4a3d" : "#6df2ab";
    dfCtx.lineWidth = 2;
    dfCtx.beginPath();
    dfCtx.ellipse(fx + fw / 2, fy + fh / 2 - 4, 30, 38, 0, 0, Math.PI * 2);
    dfCtx.stroke();

    const landmarks = [
      [fw / 2 - 12, fh / 2 - 12],
      [fw / 2 + 12, fh / 2 - 12],
      [fw / 2, fh / 2],
      [fw / 2 - 11, fh / 2 + 15],
      [fw / 2, fh / 2 + 18],
      [fw / 2 + 11, fh / 2 + 15],
    ];
    dfCtx.fillStyle = isFake ? "#ff8a80" : "#6df2ab";
    landmarks.forEach(([lx, ly]) => {
      dfCtx.beginPath();
      dfCtx.arc(fx + lx, fy + ly, 2.5, 0, Math.PI * 2);
      dfCtx.fill();
    });

    const sy = fy + ((scanPhase * 2.1) % fh);
    dfCtx.fillStyle = isFake ? "rgba(255,42,35,0.45)" : "rgba(109,242,171,0.35)";
    dfCtx.fillRect(fx + 2, sy, fw - 4, 2.5);

    dfCtx.fillStyle = "#fff6f2";
    dfCtx.font = "700 14px Instrument Sans, sans-serif";
    dfCtx.fillText(`CLIP: ${activeClip.toUpperCase()}`, 184, 52);
    dfCtx.fillStyle = "#c9b9b6";
    dfCtx.font = "600 12px Consolas, monospace";
    dfCtx.fillText("STAGE 1: OpenCV Face Crop + Align", 184, 78);
    dfCtx.fillText("STAGE 2: ResNeXt-50 Spatial Vectors", 184, 100);
    dfCtx.fillText("STAGE 3: LSTM Temporal Sequence Score", 184, 122);
    dfCtx.fillStyle = isFake ? "#ff8a80" : "#6df2ab";
    dfCtx.fillText(`VERDICT: ${isFake ? "MANIPULATED (FAKE)" : "AUTHENTIC (REAL)"}`, 184, 148);

    const gx = 34;
    const gy = 178;
    const gw = W - 68;
    const gh = 68;
    const bw = gw / profile.frames.length - 5;

    profile.frames.forEach((v, i) => {
      const bh = v * gh;
      const bx = gx + i * (bw + 5);
      const by = gy + gh - bh;
      dfCtx.fillStyle = v >= thresh ? "#ff2a23" : "#44c982";
      roundRect(dfCtx, bx, by, bw, bh, 4);
      dfCtx.fill();
    });

    const ty = gy + gh - thresh * gh;
    dfCtx.strokeStyle = "#fff6f2";
    dfCtx.setLineDash([5, 4]);
    dfCtx.lineWidth = 1.5;
    dfCtx.beginPath();
    dfCtx.moveTo(gx, ty);
    dfCtx.lineTo(gx + gw, ty);
    dfCtx.stroke();
    dfCtx.setLineDash([]);

    if (dfThreshVal) dfThreshVal.textContent = thresh.toFixed(2);
    if (dfScore) dfScore.textContent = `${Math.round(profile.prob * 100)}% fake prob.`;
    if (dfDesc) dfDesc.textContent = profile.desc;
    if (dfVerdict) {
      const badge = dfVerdict.querySelector(".badge");
      if (badge) {
        badge.className = `badge ${isFake ? "fake" : "real"}`;
        badge.textContent = isFake ? "DEEPFAKE" : "AUTHENTIC";
      }
    }
  }

  document.querySelectorAll("[data-clip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeClip = btn.dataset.clip;
      document.querySelectorAll("[data-clip]").forEach((b) => b.classList.toggle("on", b === btn));
      drawDeepfakeFrame();
    });
  });

  dfThresh?.addEventListener("input", drawDeepfakeFrame);
  document.getElementById("df-auto")?.addEventListener("click", () => {
    if (dfThresh) dfThresh.value = "0.52";
    drawDeepfakeFrame();
  });

  if (dfCanvas) {
    drawDeepfakeFrame();
    if (!prefersReduced) {
      setInterval(() => {
        const panel = document.getElementById("demo-deepfake");
        if (panel && !panel.hidden) {
          scanPhase += 1;
          drawDeepfakeFrame();
        }
      }, 45);
    }
  }

  /* ==================== 12. Disease Prediction Simulator ==================== */
  const symptomWeights = {
    "Viral Influenza": { fever: 2.2, cough: 1.8, fatigue: 1.6, bodyache: 2.0, chills: 1.8, headache: 1.2, throat: 1.1 },
    "Common Cold": { cough: 1.5, runny: 2.6, throat: 2.2, headache: 0.9, fatigue: 0.8 },
    "Dengue-like Fever": { fever: 2.4, joint: 2.5, rash: 2.2, headache: 1.9, bodyache: 2.0, nausea: 1.1 },
    "Migraine Episode": { headache: 3.1, nausea: 2.1, fatigue: 1.4 },
    "Bronchitis / Respiratory": { cough: 2.4, breath: 2.8, fatigue: 1.5, fever: 1.0, throat: 1.0 },
    "Gastroenteritis": { nausea: 2.8, fatigue: 1.5, fever: 1.2, bodyache: 1.0, chills: 0.8 },
  };
  const algoMultipliers = { rf: 1.0, nb: 0.93, dt: 0.87 };
  let activeAlgo = "rf";

  document.querySelectorAll(".chip.sym").forEach((btn) => {
    btn.addEventListener("click", () => btn.classList.toggle("on"));
  });

  document.querySelectorAll(".chip.algo").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeAlgo = btn.dataset.algo;
      document.querySelectorAll(".chip.algo").forEach((b) => b.classList.toggle("on", b === btn));
    });
  });

  document.getElementById("dz-clear")?.addEventListener("click", () => {
    document.querySelectorAll(".chip.sym.on").forEach((b) => b.classList.remove("on"));
    const out = document.getElementById("dz-results");
    if (out) {
      out.innerHTML = `<p class="empty-msg">Pick symptoms and click <strong>Predict disease</strong> to run the simulated classifier.</p>`;
    }
  });

  document.getElementById("dz-predict")?.addEventListener("click", () => {
    const selected = Array.from(document.querySelectorAll(".chip.sym.on")).map((b) => b.dataset.sym);
    const out = document.getElementById("dz-results");
    if (!out) return;
    if (selected.length < 2) {
      out.innerHTML = `<p class="empty-msg">Select at least <strong>2 symptoms</strong> for a meaningful prediction.</p>`;
      return;
    }

    const raw = Object.entries(symptomWeights).map(([name, w]) => {
      const score = selected.reduce((sum, s) => sum + (w[s] || 0.05), 0);
      return { name, score: score * (algoMultipliers[activeAlgo] || 1) };
    });

    const total = raw.reduce((s, r) => s + r.score, 0);
    const top = raw
      .map((r) => ({ name: r.name, pct: Math.min(96, Math.round((r.score / total) * 100 * 1.45)) }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3);

    out.innerHTML = top
      .map(
        (t) => `
      <div class="pred-row">
        <div class="pred-top">
          <span>${t.name}</span>
          <span>${t.pct}%</span>
        </div>
        <div class="bar"><i style="width:${t.pct}%"></i></div>
      </div>`
      )
      .join("");
  });

  /* ==================== 13. Glowing Journey Path Canvas ==================== */
  const pathCanvas = document.getElementById("path");
  const pathCtx = pathCanvas?.getContext("2d");
  const roadNodes = Array.from(document.querySelectorAll(".road .node i"));

  function drawJourneyPath() {
    if (!pathCanvas || !pathCtx || window.innerWidth <= 900) return;
    const road = document.querySelector(".road");
    if (!road) return;
    const rr = road.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    pathCanvas.width = rr.width * dpr;
    pathCanvas.height = rr.height * dpr;
    pathCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pathCtx.clearRect(0, 0, rr.width, rr.height);

    const pts = roadNodes.map((n) => {
      const nr = n.getBoundingClientRect();
      return { x: nr.left - rr.left + nr.width / 2, y: nr.top - rr.top + nr.height / 2 };
    });

    if (pts.length < 2) return;
    pathCtx.save();
    pathCtx.strokeStyle = "rgba(255, 138, 128, 0.25)";
    pathCtx.lineWidth = 3;
    pathCtx.setLineDash([7, 8]);
    pathCtx.beginPath();
    pathCtx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const cx = (pts[i - 1].x + pts[i].x) / 2;
      pathCtx.bezierCurveTo(cx, pts[i - 1].y, cx, pts[i].y, pts[i].x, pts[i].y);
    }
    pathCtx.stroke();

    const vis = clamp((window.innerHeight * 0.78 - rr.top) / (rr.height * 0.85));
    pathCtx.setLineDash([]);
    pathCtx.strokeStyle = "#ff2a23";
    pathCtx.shadowColor = "#ff2a23";
    pathCtx.shadowBlur = 14;
    pathCtx.beginPath();
    pathCtx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const segStart = (i - 1) / (pts.length - 1);
      if (vis >= segStart) {
        const cx = (pts[i - 1].x + pts[i].x) / 2;
        pathCtx.bezierCurveTo(cx, pts[i - 1].y, cx, pts[i].y, pts[i].x, pts[i].y);
      }
    }
    pathCtx.stroke();
    pathCtx.restore();

    roadNodes.forEach((n, idx) => {
      n.classList.toggle("lit", vis >= idx / (pts.length - 1) - 0.08);
    });
  }

  /* ==================== 14. Certificate Preview Modal ==================== */
  const paper = document.getElementById("paper");
  const paperMedia = document.getElementById("paper-media");
  const paperTitle = document.getElementById("paper-title");
  const paperSub = document.getElementById("paper-sub");

  document.querySelectorAll(".cert .see").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".cert");
      if (!card || !paper) return;
      paperTitle.textContent = card.dataset.title || "Certificate";
      paperSub.textContent = card.dataset.sub || "";
      const img = btn.querySelector("img");
      if (btn.classList.contains("no-img") || !img?.naturalWidth) {
        paperMedia.innerHTML = card.querySelector(".cert-art").outerHTML;
        paperMedia.querySelector(".cert-art").style.display = "flex";
      } else {
        paperMedia.innerHTML = `<img src="${card.dataset.img}" alt="${card.dataset.title}" />`;
      }
      paper.showModal();
    });
  });

  document.getElementById("paper-close")?.addEventListener("click", () => paper?.close());
  paper?.addEventListener("click", (e) => {
    if (e.target === paper) paper.close();
  });

  /* ==================== 15. Contact Actions & Live IST Clock ==================== */
  const copyBtn = document.getElementById("copy-email");
  copyBtn?.addEventListener("click", async () => {
    const email = "harshitsingh182001@gmail.com";
    try {
      await navigator.clipboard.writeText(email);
      copyBtn.textContent = "Email copied ✓";
    } catch {
      copyBtn.textContent = email;
    }
    setTimeout(() => (copyBtn.textContent = "Copy my email"), 2200);
  });

  const hiForm = document.getElementById("hi");
  const hiStatus = document.getElementById("hi-status");
  hiForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(hiForm);
    const name = String(fd.get("name") || "").trim();
    const org = String(fd.get("org") || "").trim();
    const message = String(fd.get("message") || "").trim();
    const subject = encodeURIComponent(`Portfolio Hello from ${name}${org ? ` (${org})` : ""}`);
    const body = encodeURIComponent(`${message || "Hi Harshit, I just visited your portfolio!"}\n\n— ${name}${org ? `\n${org}` : ""}`);
    window.open(
      `https://mail.google.com/mail/?view=cm&fs=1&to=harshitsingh182001@gmail.com&su=${subject}&body=${body}`,
      "_blank",
      "noopener"
    );
    if (hiStatus) hiStatus.textContent = "Opened Gmail compose with your message prefilled!";
  });

  const clockEl = document.getElementById("clock");
  function updateClock() {
    if (!clockEl) return;
    const ist = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date());
    clockEl.textContent = `Greater Noida, ${ist} IST`;
  }
  updateClock();
  setInterval(updateClock, 1000);

  updateScrollUI();
})();
