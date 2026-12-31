(() => {
  const SAVE_KEY = "grail_flap_pro_v1";
  const W = 480, H = 720;
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // --- Audio ---
  let audioCtx = null;
  let soundOn = true;
  function beep(freq, dur = 0.08, type = "sine", vol = 0.08) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(vol, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch {}
  }

  // --- Save State ---
  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
      return {
        theme: s.theme || "pokemon",
        charId: s.charId || null,
        best: s.best || 0,
        gems: s.gems || 50,
        xp: s.xp || 0,
        grails: s.grails || 0,
        pity: s.pity || 0,
        binder: s.binder || {},
        upgrades: s.upgrades || { magnet: 0, shield: 0, combo: 0, luck: 0 }
      };
    } catch {
      return { theme: "pokemon", charId: null, best: 0, gems: 50, xp: 0, grails: 0, pity: 0, binder: {}, upgrades: { magnet: 0, shield: 0, combo: 0, luck: 0 } };
    }
  }
  const save = loadSave();
  function persist() { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }

  // --- Runtime State ---
  let state = "menu"; // menu | playing | gameover
  let frame = 0;
  let score = 0;
  let heat = 1;
  let combo = 1;
  let comboTimer = 0;
  let grailMeter = 0; // 0..100
  let seals = 0;      // 0..3
  let shields = 0;
  let runCards = 0;
  let runGems = 0;
  let bestPullThisRun = null;

  let player = { x: 115, y: H / 2, vy: 0, r: 16, rot: 0 };
  let pipes = [];
  let items = [];
  let particles = [];
  let grailOrb = null;
  let stars = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 2 + 1 }));

  function currentTheme() { return GAME_DATA.themes[save.theme]; }
  function currentChar() {
    const t = currentTheme();
    return t.characters.find(c => c.id === save.charId) || t.characters[0];
  }
  function getRank() {
    let r = GAME_DATA.ranks[0].name;
    for (const tier of GAME_DATA.ranks) if (save.xp >= tier.xp) r = tier.name;
    return r;
  }

  // --- UI Helpers ---
  const $ = id => document.getElementById(id);
  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 1800);
  }

  function applyTheme(themeKey) {
    save.theme = themeKey;
    document.body.dataset.theme = themeKey;
    document.querySelectorAll(".theme-btn").forEach(b => b.classList.toggle("active", b.dataset.theme === themeKey));
    const chars = currentTheme().characters;
    if (!chars.some(c => c.id === save.charId)) save.charId = chars[0].id;
    renderChars();
    persist();
  }

  function renderChars() {
    const grid = $("char-grid");
    grid.innerHTML = "";
    currentTheme().characters.forEach(c => {
      const div = document.createElement("div");
      div.className = "char-card" + (c.id === currentChar().id ? " selected" : "");
      div.innerHTML = `<div class="char-name" style="color:${c.color}">${c.name}</div><div class="char-trait">${c.trait}</div>`;
      div.onclick = () => { save.charId = c.id; persist(); renderChars(); beep(520, 0.05); };
      grid.appendChild(div);
    });
  }

  function refreshMetaUI() {
    $("hud-gems").textContent = save.gems;
    $("shop-gems").textContent = save.gems;
    $("meta-rank").textContent = getRank();
    $("meta-grails").textContent = save.grails;
    const pityMax = Math.max(5, 10 - save.upgrades.luck);
    $("meta-pity").textContent = `${save.pity}/${pityMax}`;
  }

  function updateHUD() {
    $("hud-score").textContent = score;
    $("hud-best").textContent = Math.max(save.best, score);
    $("hud-heat").textContent = heat;
    $("hud-combo").textContent = combo;
    $("hud-meter-fill").style.width = `${Math.min(100, grailMeter)}%`;
    $("hud-seals").textContent = `SEALS: ${seals}/3`;
    if (grailOrb) $("grail-stage-label").textContent = "CATCH THE 10/10 GRAIL!";
    else if (grailMeter >= 100) $("grail-stage-label").textContent = "BREAK VAULT SEALS!";
    else $("grail-stage-label").textContent = "GRAIL METER";

    const buffs = $("hud-buffs");
    buffs.innerHTML = "";
    if (shields > 0) buffs.innerHTML += `<span class="buff-tag">🛡️ SHIELD x${shields}</span>`;
    if (save.upgrades.magnet > 0) buffs.innerHTML += `<span class="buff-tag">🧲 LV.${save.upgrades.magnet}</span>`;
  }

  function addCardToBinder(themeKey, card) {
    const key = `${themeKey}:${card.id}`;
    if (!save.binder[key]) save.binder[key] = { ...card, theme: themeKey, count: 1 };
    else save.binder[key].count++;
    if (!bestPullThisRun || card.value > bestPullThisRun.value) bestPullThisRun = card;
  }

  function rollCard(forceHigh = false) {
    const pool = currentTheme().cards.filter(c => c.rarity !== "Grail");
    const r = Math.random() * 100 - save.upgrades.luck * 3;
    if (forceHigh || r < 4) return pool.find(c => c.rarity === "Secret") || pool[pool.length - 1];
    if (r < 14) return pool.find(c => c.rarity === "Ultra") || pool[pool.length - 1];
    if (r < 34) return pool.find(c => c.rarity === "Rare") || pool[3];
    if (r < 62) return pool.find(c => c.rarity === "Uncommon") || pool[2];
    return pool[Math.floor(Math.random() * 2)];
  }

  // --- Gameplay ---
  function startRun() {
    state = "playing";
    frame = 0; score = 0; heat = 1; combo = 1; comboTimer = 0;
    grailMeter = 0; seals = 0; runCards = 0; runGems = 0; bestPullThisRun = null;
    shields = save.upgrades.shield;
    player = { x: 115, y: H / 2, vy: -5, r: 15, rot: 0 };
    pipes = []; items = []; particles = []; grailOrb = null;
    $("overlay-start").classList.add("hidden");
    $("overlay-gameover").classList.add("hidden");
    $("hud").classList.remove("hidden");
    updateHUD();
    beep(440, 0.08, "triangle");
  }

  function flap() {
    if (state !== "playing") return;
    player.vy = currentChar().lift;
    spawnBurst(player.x - 10, player.y + 8, currentChar().color, 6);
    beep(340, 0.06, "sine", 0.05);
  }

  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        life: 25 + Math.random() * 15,
        color, size: Math.random() * 3.5 + 1.5
      });
    }
  }

  function spawnPipe() {
    const gap = Math.max(138, 198 - (heat - 1) * 11 - Math.min(28, score * 0.6));
    const minY = 95, maxY = H - 95 - gap;
    const topH = minY + Math.random() * (maxY - minY);
    const moving = heat >= 2 || score >= 8;
    pipes.push({
      x: W + 20, w: 68, topH, gap, passed: false,
      baseTop: topH, phase: Math.random() * Math.PI * 2,
      amp: moving ? Math.min(48, 16 + heat * 6) : 0,
      spd: 0.025 + heat * 0.005
    });

    const centerY = topH + gap / 2;
    if (grailMeter >= 100 && !grailOrb && seals < 3) {
      items.push({ x: W + 54, y: centerY, type: "seal", r: 15 });
    } else if (Math.random() < 0.78) {
      const cursed = score >= 5 && Math.random() < Math.min(0.28, 0.1 + heat * 0.03);
      if (cursed) {
        items.push({ x: W + 54, y: centerY + (Math.random() - 0.5) * 40, type: "cursed", r: 14 });
      } else {
        const card = rollCard();
        items.push({ x: W + 54, y: centerY + (Math.random() - 0.5) * 50, type: "card", card, r: 15 });
      }
    }
  }

  function spawnGrailOrb() {
    const grails = currentTheme().cards.filter(c => c.rarity === "Grail");
    const chosen = grails[Math.floor(Math.random() * grails.length)];
    grailOrb = {
      x: W + 60, y: H / 2, baseY: H / 2, r: 22, phase: 0, card: chosen,
      vx: 2.3 + heat * 0.35
    };
    showToast(`10/10 GRAIL INBOUND: ${chosen.name}!`);
    beep(880, 0.18, "triangle", 0.1);
  }

  function endRun() {
    if (state !== "playing") return;
    state = "gameover";
    const gemBonus = Math.floor(score * 1.5) + runCards * 2;
    runGems += gemBonus;
    save.gems += runGems;
    save.xp += score * 4 + runCards * 6;
    if (score > save.best) save.best = score;
    persist();
    refreshMetaUI();

    $("hud").classList.add("hidden");
    $("go-score").textContent = score;
    $("go-best").textContent = save.best;
    $("go-cards").textContent = runCards;
    $("go-gems").textContent = `+${runGems}`;
    $("go-best-pull").textContent = bestPullThisRun ? `Best Pull: ${bestPullThisRun.name} ($${bestPullThisRun.value})` : "";
    $("overlay-gameover").classList.remove("hidden");
    beep(150, 0.28, "sawtooth", 0.08);
  }

  function update() {
    if (state !== "playing") return;
    frame++;

    const ch = currentChar();
    const speed = 2.6 + Math.min(2.8, (heat - 1) * 0.45 + score * 0.035);

    player.vy += ch.gravity;
    player.y += player.vy;
    player.rot = Math.max(-0.5, Math.min(1.0, player.vy * 0.075));

    if (player.y - player.r < 0 || player.y + player.r > H) {
      if (shields > 0) {
        shields--; player.y = Math.max(player.r + 10, Math.min(H - player.r - 10, player.y));
        player.vy = -6; spawnBurst(player.x, player.y, "#10b981", 16); showToast("SHIELD SAVED!"); beep(600, 0.12);
      } else {
        endRun(); return;
      }
    }

    // Combo decay
    const comboMax = 210 + save.upgrades.combo * 55;
    if (comboTimer > 0) {
      comboTimer--;
      if (comboTimer === 0) combo = 1;
    }

    const spawnRate = Math.max(78, 122 - heat * 7 - Math.floor(score * 0.4));
    if (frame % spawnRate === 0) spawnPipe();

    // Pipes
    for (let i = pipes.length - 1; i >= 0; i--) {
      const p = pipes[i];
      p.x -= speed;
      if (p.amp > 0) {
        p.phase += p.spd;
        p.topH = Math.max(70, Math.min(H - 70 - p.gap, p.baseTop + Math.sin(p.phase) * p.amp));
      }
      if (!p.passed && p.x + p.w < player.x) {
        p.passed = true;
        score += 1;
        runGems += 1;
        beep(520, 0.04, "sine", 0.03);
      }
      const inX = player.x + player.r > p.x && player.x - player.r < p.x + p.w;
      const hitTop = player.y - player.r < p.topH;
      const hitBot = player.y + player.r > p.topH + p.gap;
      if (inX && (hitTop || hitBot)) {
        if (shields > 0) {
          shields--; p.passed = true; pipes.splice(i, 1);
          spawnBurst(player.x, player.y, "#10b981", 18); showToast("TOP-LOADER SHIELD BROKEN!"); beep(280, 0.14);
          continue;
        }
        endRun(); return;
      }
      if (p.x + p.w < -20) pipes.splice(i, 1);
    }

    // Items
    const magnetRange = 28 + save.upgrades.magnet * 26;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.x -= speed;
      const dx = player.x - it.x, dy = player.y - it.y;
      const dist = Math.hypot(dx, dy);
      if (it.type !== "cursed" && dist < magnetRange) {
        it.x += (dx / dist) * 4.5;
        it.y += (dy / dist) * 4.5;
      }
      if (dist < player.r + it.r + 4) {
        if (it.type === "cursed") {
          combo = 1; comboTimer = 0; grailMeter = Math.max(0, grailMeter - 18);
          spawnBurst(it.x, it.y, "#f43f5e", 14); showToast("CURSED FAKEOUT! -Combo"); beep(160, 0.16, "sawtooth");
        } else if (it.type === "seal") {
          seals++; spawnBurst(it.x, it.y, "#22d3ee", 20);
          showToast(`VAULT SEAL ${seals}/3 BROKEN!`); beep(700 + seals * 90, 0.12, "triangle");
          if (seals >= 3) spawnGrailOrb();
        } else {
          runCards++;
          combo = Math.min(8, combo + 1);
          comboTimer = comboMax;
          const mult = currentChar().trait.includes("15%") ? 1.15 : 1;
          grailMeter = Math.min(100, grailMeter + it.card.charge * mult);
          score += Math.round((it.card.pts / 10) * combo);
          addCardToBinder(save.theme, it.card);
          spawnBurst(it.x, it.y, it.card.color, 12);
          showToast(`${it.card.rarity}: ${it.card.name} (+$${it.card.value})`);
          beep(480 + combo * 45, 0.08, "triangle");
        }
        items.splice(i, 1);
        continue;
      }
      if (it.x < -30) items.splice(i, 1);
    }

    // Moving Grail Orb
    if (grailOrb) {
      grailOrb.x -= grailOrb.vx;
      grailOrb.phase += 0.09;
      grailOrb.y = Math.max(85, Math.min(H - 85, grailOrb.baseY + Math.sin(grailOrb.phase) * 145));
      const d = Math.hypot(player.x - grailOrb.x, player.y - grailOrb.y);
      if (d < player.r + grailOrb.r + 6) {
        save.grails++;
        runGems += 75;
        score += 50 * heat;
        addCardToBinder(save.theme, grailOrb.card);
        spawnBurst(grailOrb.x, grailOrb.y, "#facc15", 35);
        showToast(`🏆 10/10 GRAIL CAUGHT! +75💎`);
        beep(988, 0.12, "triangle"); setTimeout(() => beep(1318, 0.25, "triangle"), 110);
        grailOrb = null; grailMeter = 0; seals = 0; heat++;
        persist();
      } else if (grailOrb.x < -50) {
        showToast("GRAIL ESCAPED! Recharging...");
        grailOrb = null; seals = 1; grailMeter = 60;
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.life--;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    updateHUD();
  }

  function draw() {
    const t = currentTheme();
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, t.skyTop);
    grad.addColorStop(1, t.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Stars
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    stars.forEach(s => {
      if (state === "playing") { s.x -= 0.6; if (s.x < 0) s.x = W; }
      ctx.fillRect(s.x, s.y, s.s, s.s);
    });

    // Pipes
    pipes.forEach(p => {
      ctx.fillStyle = t.pipeBody;
      ctx.strokeStyle = t.pipeEdge;
      ctx.lineWidth = 3;
      ctx.fillRect(p.x, 0, p.w, p.topH);
      ctx.strokeRect(p.x, 0, p.w, p.topH);
      ctx.fillRect(p.x, p.topH + p.gap, p.w, H - (p.topH + p.gap));
      ctx.strokeRect(p.x, p.topH + p.gap, p.w, H - (p.topH + p.gap));
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(t.pipeLabel, p.x + p.w / 2, Math.max(24, p.topH - 12));
    });

    // Items
    items.forEach(it => {
      ctx.save();
      ctx.translate(it.x, it.y);
      if (it.type === "cursed") {
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath(); ctx.arc(0, 0, it.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("✕", 0, 1);
      } else if (it.type === "seal") {
        ctx.fillStyle = "#22d3ee";
        ctx.beginPath();
        ctx.moveTo(0, -16); ctx.lineTo(14, 0); ctx.lineTo(0, 16); ctx.lineTo(-14, 0); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.fillStyle = it.card.color;
        ctx.fillRect(-11, -15, 22, 30);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.strokeRect(-11, -15, 22, 30);
      }
      ctx.restore();
    });

    // Grail Orb
    if (grailOrb) {
      ctx.save();
      ctx.translate(grailOrb.x, grailOrb.y);
      ctx.shadowColor = "#facc15"; ctx.shadowBlur = 22;
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-18, -24, 36, 48);
      ctx.fillStyle = "#0f172a";
      ctx.font = "900 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("10", 0, -2);
      ctx.fillText("GRAIL", 0, 12);
      ctx.restore();
    }

    // Player
    const ch = currentChar();
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.rot);
    if (shields > 0) {
      ctx.strokeStyle = "#10b981"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, player.r + 7, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = ch.color;
    ctx.beginPath(); ctx.roundRect(-16, -13, 32, 26, 7); ctx.fill();
    ctx.strokeStyle = ch.accent; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(6, -3, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(7.5, -3, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Particles
    particles.forEach(pt => {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life / 35);
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    });
    ctx.globalAlpha = 1;
  }

  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  // --- Binder / Shop / Pack Modals ---
  function renderBinder(filter = "all") {
    const grid = $("binder-grid");
    grid.innerHTML = "";
    const entries = Object.values(save.binder);
    let totalVal = 0;
    entries.forEach(e => totalVal += e.value * e.count);
    $("binder-count").textContent = entries.length;
    $("binder-value").textContent = totalVal.toLocaleString();

    const filtered = entries.filter(e => {
      if (filter === "all") return true;
      if (filter === "Grail") return e.rarity === "Grail";
      return e.theme === filter;
    });
    if (!filtered.length) {
      grid.innerHTML = `<p style="color:#94a3b8;font-size:12px;">No cards pulled here yet. Run a chase or rip a pack!</p>`;
      return;
    }
    filtered.sort((a, b) => b.value - a.value).forEach(c => {
      const div = document.createElement("div");
      div.className = `tcard ${c.rarity}`;
      div.innerHTML = `<div class="rarity">${c.rarity}</div><div class="cname">${c.name}</div><div class="cmeta"><span>$${c.value}</span><span>x${c.count}</span></div>`;
      grid.appendChild(div);
    });
  }

  function renderShop() {
    $("shop-gems").textContent = save.gems;
    const list = $("shop-list");
    list.innerHTML = "";
    GAME_DATA.upgrades.forEach(u => {
      const lv = save.upgrades[u.id] || 0;
      const cost = u.baseCost * (lv + 1);
      const maxed = lv >= u.max;
      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `<div><h4>${u.name} (Lv.${lv}/${u.max})</h4><p>${u.desc}</p></div>`;
      const btn = document.createElement("button");
      btn.className = "btn primary";
      btn.style.flex = "0 0 auto";
      btn.textContent = maxed ? "MAX" : `💎 ${cost}`;
      btn.disabled = maxed || save.gems < cost;
      btn.onclick = () => {
        if (save.gems < cost || maxed) return;
        save.gems -= cost;
        save.upgrades[u.id] = lv + 1;
        persist(); refreshMetaUI(); renderShop(); beep(720, 0.1, "triangle");
      };
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function openPack() {
    if (save.gems < 50) { showToast("Need 50 Gems to rip a pack!"); return; }
    save.gems -= 50;
    const pityMax = Math.max(5, 10 - save.upgrades.luck);
    save.pity++;
    const pulls = [];
    for (let i = 0; i < 3; i++) {
      const guaranteed = i === 2 && save.pity >= pityMax;
      if (guaranteed) save.pity = 0;
      const card = rollCard(guaranteed);
      addCardToBinder(save.theme, card);
      pulls.push(card);
    }
    persist(); refreshMetaUI();
    const res = $("pack-results");
    res.innerHTML = "";
    pulls.forEach(c => {
      const d = document.createElement("div");
      d.className = `tcard ${c.rarity}`;
      d.innerHTML = `<div class="rarity">${c.rarity}</div><div class="cname">${c.name}</div><div class="cmeta"><span>$${c.value}</span><span>NEW</span></div>`;
      res.appendChild(d);
    });
    $("modal-pack").classList.remove("hidden");
    beep(680, 0.12, "triangle");
  }

  // --- Wire Controls ---
  document.querySelectorAll(".theme-btn").forEach(b => b.onclick = () => applyTheme(b.dataset.theme));
  $("btn-sound").onclick = () => { soundOn = !soundOn; $("btn-sound").textContent = soundOn ? "🔊" : "🔇"; };
  $("btn-play").onclick = startRun;
  $("btn-retry").onclick = startRun;
  $("btn-menu").onclick = () => { state = "menu"; $("overlay-gameover").classList.add("hidden"); $("overlay-start").classList.remove("hidden"); refreshMetaUI(); };
  $("btn-binder").onclick = () => { renderBinder("all"); $("modal-binder").classList.remove("hidden"); };
  $("btn-shop").onclick = () => { renderShop(); $("modal-shop").classList.remove("hidden"); };
  $("btn-open-pack").onclick = openPack;
  $("btn-pack-again").onclick = openPack;
  document.querySelectorAll(".close-btn").forEach(b => b.onclick = () => $(b.dataset.close).classList.add("hidden"));
  document.querySelectorAll(".filter-btn").forEach(b => b.onclick = () => {
    document.querySelectorAll(".filter-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    renderBinder(b.dataset.filter);
  });

  canvas.addEventListener("pointerdown", flap);
  window.addEventListener("keydown", e => {
    if (e.code === "Space" || e.code === "ArrowUp") {
      e.preventDefault();
      if (state === "playing") flap();
      else if (state === "gameover") startRun();
    }
  });

  // Init
  applyTheme(save.theme);
  refreshMetaUI();
  loop();
})();
