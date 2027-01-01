function initGrailFlap() {
  const SAVE_KEY = "grail_flap_pro_v1";
  const W = 480, H = 720;
  const REQUIRED_SEALS = 5;
  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let soundOn = true;
  let musicOn = true;
  const sfx = name => {
    try { if (window.GrailAudio && typeof GrailAudio.sfx === "function") GrailAudio.sfx(name); } catch {}
  };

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
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  }

  let state = "menu"; // menu | countdown | playing | gameover
  let countdownVal = 3;
  let countdownTimer = 0;
  let goBannerTimer = 0;
  let frame = 0;
  let pipeCount = 0;
  let score = 0;
  let heat = 1;
  let combo = 1;
  let comboTimer = 0;
  let grailMeter = 0;
  let seals = 0;
  let shields = 0;
  let runCards = 0;
  let runGems = 0;
  let bestPullThisRun = null;

  let player = { x: 115, y: H / 2, vy: 0, r: 12, rot: 0 };
  let pipes = [];
  let items = [];
  let particles = [];
  let grailOrb = null;
  let stars = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 2 + 1 }));

  function currentTheme() { return (window.GAME_DATA && GAME_DATA.themes && GAME_DATA.themes[save.theme]) || GAME_DATA.themes.pokemon; }
  function currentChar() {
    const t = currentTheme();
    return t.characters.find(c => c.id === save.charId) || t.characters[0];
  }
  function getRank() {
    let r = GAME_DATA.ranks[0].name;
    for (const tier of GAME_DATA.ranks) if (save.xp >= tier.xp) r = tier.name;
    return r;
  }

  const $ = id => document.getElementById(id);
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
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
    try { if (window.GrailAudio) GrailAudio.setTheme(themeKey); } catch {}
    renderChars();
    persist();
  }

  function renderChars() {
    const grid = $("char-grid");
    if (!grid) return;
    grid.innerHTML = "";
    currentTheme().characters.forEach(c => {
      const div = document.createElement("div");
      div.className = "char-card" + (c.id === currentChar().id ? " selected" : "");
      div.innerHTML = `<div class="char-name" style="color:${c.color}">${c.name}</div><div class="char-trait">${c.trait}</div>`;
      div.onclick = () => { save.charId = c.id; persist(); renderChars(); sfx("score"); };
      grid.appendChild(div);
    });
  }

  function refreshMetaUI() {
    if ($("hud-gems")) $("hud-gems").textContent = save.gems;
    if ($("shop-gems")) $("shop-gems").textContent = save.gems;
    if ($("meta-rank")) $("meta-rank").textContent = getRank();
    if ($("meta-grails")) $("meta-grails").textContent = save.grails;
    const pityMax = Math.max(5, 10 - (save.upgrades.luck || 0));
    if ($("meta-pity")) $("meta-pity").textContent = `${save.pity}/${pityMax}`;
  }

  function updateHUD() {
    if ($("hud-score")) $("hud-score").textContent = score;
    if ($("hud-best")) $("hud-best").textContent = Math.max(save.best, score);
    if ($("hud-heat")) $("hud-heat").textContent = heat;
    if ($("hud-combo")) $("hud-combo").textContent = combo;
    if ($("hud-meter-fill")) $("hud-meter-fill").style.width = `${Math.min(100, grailMeter)}%`;
    if ($("hud-seals")) $("hud-seals").textContent = `SEALS: ${seals}/${REQUIRED_SEALS}`;
    if ($("grail-stage-label")) {
      if (state === "countdown") $("grail-stage-label").textContent = "GET READY...";
      else if (grailOrb) $("grail-stage-label").textContent = "CATCH THE 10/10 GRAIL!";
      else if (grailMeter >= 100) $("grail-stage-label").textContent = "BREAK VAULT SEALS!";
      else $("grail-stage-label").textContent = "GRAIL METER";
    }

    const buffs = $("hud-buffs");
    if (buffs) {
      buffs.innerHTML = "";
      if (shields > 0) buffs.innerHTML += `<span class="buff-tag">🛡️ SHIELD x${shields}</span>`;
      if ((save.upgrades.magnet || 0) > 0) buffs.innerHTML += `<span class="buff-tag">🧲 LV.${save.upgrades.magnet}</span>`;
    }
  }

  function addCardToBinder(themeKey, card) {
    if (!card || !card.id) return;
    const key = `${themeKey}:${card.id}`;
    if (!save.binder[key]) save.binder[key] = { ...card, theme: themeKey, count: 1 };
    else save.binder[key].count++;
    if (!bestPullThisRun || card.value > bestPullThisRun.value) bestPullThisRun = card;
  }

  function rollCard(forceHigh = false) {
    const pool = currentTheme().cards.filter(c => c.rarity !== "Grail");
    if (!pool.length) return currentTheme().cards[0];
    const r = Math.random() * 100 - (save.upgrades.luck || 0) * 3;
    if (forceHigh || r < 4) return pool.find(c => c.rarity === "Secret") || pool[pool.length - 1];
    if (r < 14) return pool.find(c => c.rarity === "Ultra") || pool[pool.length - 1];
    if (r < 34) return pool.find(c => c.rarity === "Rare") || pool[Math.min(3, pool.length - 1)];
    if (r < 62) return pool.find(c => c.rarity === "Uncommon") || pool[Math.min(2, pool.length - 1)];
    return pool[Math.floor(Math.random() * Math.min(2, pool.length))];
  }

  function startRun() {
    state = "countdown";
    countdownVal = 3;
    countdownTimer = 50;
    goBannerTimer = 0;

    frame = 0; pipeCount = 0; score = 0; heat = 1; combo = 1; comboTimer = 0;
    grailMeter = 0; seals = 0; runCards = 0; runGems = 0; bestPullThisRun = null;
    shields = save.upgrades.shield || 0;
    player = { x: 115, y: H / 2, vy: 0, r: 12, rot: 0 };
    pipes = []; items = []; particles = []; grailOrb = null;
    if ($("overlay-start")) $("overlay-start").classList.add("hidden");
    if ($("overlay-gameover")) $("overlay-gameover").classList.add("hidden");
    if ($("hud")) $("hud").classList.remove("hidden");
    updateHUD();

    try {
      if (window.GrailAudio) {
        GrailAudio.setTheme(save.theme);
        GrailAudio.startMusic();
      }
    } catch {}
    sfx("score");
  }

  function flap() {
    if (state !== "playing") return;
    player.vy = currentChar().lift * 0.94;
    spawnBurst(player.x - 10, player.y + 8, currentChar().color, 6);
    sfx("flap");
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
    pipeCount++;
    const gap = Math.max(162, 218 - (heat - 1) * 9 - Math.min(22, score * 0.45));
    const minY = 95, maxY = H - 95 - gap;
    const topH = minY + Math.random() * (maxY - minY);
    const moving = heat >= 2 || score >= 14;
    pipes.push({
      x: W + 20, w: 68, topH, gap, passed: false,
      baseTop: topH, phase: Math.random() * Math.PI * 2,
      amp: moving ? Math.min(34, 12 + heat * 4) : 0,
      spd: 0.02 + heat * 0.004
    });

    const centerY = topH + gap / 2;
    if (grailMeter >= 100 && !grailOrb && seals < REQUIRED_SEALS && pipeCount % 2 === 0) {
      items.push({ x: W + 54, y: centerY + (Math.random() - 0.5) * 40, type: "seal", r: 12 });
    } else if (Math.random() < 0.82) {
      const cursed = score >= 10 && Math.random() < Math.min(0.16, 0.06 + heat * 0.02);
      if (cursed) {
        items.push({ x: W + 54, y: centerY + (Math.random() - 0.5) * 36, type: "cursed", r: 13 });
      } else {
        const card = rollCard();
        if (card) items.push({ x: W + 54, y: centerY + (Math.random() - 0.5) * 44, type: "card", card, r: 17 });
      }
    }
  }

  function spawnGrailOrb() {
    const grails = currentTheme().cards.filter(c => c.rarity === "Grail");
    const chosen = grails[Math.floor(Math.random() * grails.length)] || currentTheme().cards[currentTheme().cards.length - 1];
    grailOrb = {
      x: W + 60, y: H / 2, baseY: H / 2, r: 20, phase: 0, card: chosen,
      vx: 2.55 + heat * 0.35
    };
    showToast(`10/10 GRAIL INBOUND: ${chosen.name}!`);
    sfx("seal");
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

    if ($("hud")) $("hud").classList.add("hidden");
    if ($("go-score")) $("go-score").textContent = score;
    if ($("go-best")) $("go-best").textContent = save.best;
    if ($("go-cards")) $("go-cards").textContent = runCards;
    if ($("go-gems")) $("go-gems").textContent = `+${runGems}`;
    if ($("go-best-pull")) $("go-best-pull").textContent = bestPullThisRun ? `Best Pull: ${bestPullThisRun.name} ($${bestPullThisRun.value})` : "";
    if ($("overlay-gameover")) $("overlay-gameover").classList.remove("hidden");
    try { if (window.GrailAudio) GrailAudio.stopMusic(); } catch {}
    sfx("gameover");
  }

  function update() {
    if (state === "countdown") {
      frame++;
      player.y = H / 2 + Math.sin(frame * 0.12) * 8;
      player.rot = 0;
      countdownTimer--;
      if (countdownTimer <= 0) {
        countdownVal--;
        if (countdownVal <= 0) {
          state = "playing";
          goBannerTimer = 42;
          player.vy = -4.2;
          sfx("card");
          updateHUD();
        } else {
          countdownTimer = 50;
          sfx("score");
        }
      }
      return;
    }

    if (state !== "playing") return;
    frame++;
    if (goBannerTimer > 0) goBannerTimer--;

    const ch = currentChar();
    const speed = 2.2 + Math.min(2.2, (heat - 1) * 0.35 + score * 0.025);

    player.vy += ch.gravity * 0.88;
    player.y += player.vy;
    player.rot = Math.max(-0.45, Math.min(0.95, player.vy * 0.07));

    if (player.y - player.r < 0 || player.y + player.r > H) {
      if (shields > 0) {
        shields--;
        player.y = Math.max(player.r + 10, Math.min(H - player.r - 10, player.y));
        player.vy = -5.5;
        spawnBurst(player.x, player.y, "#10b981", 16);
        showToast("SHIELD SAVED!");
        sfx("shield");
      } else {
        endRun();
        return;
      }
    }

    const comboMax = 280 + (save.upgrades.combo || 0) * 65;
    if (comboTimer > 0) {
      comboTimer--;
      if (comboTimer === 0) combo = 1;
    }

    const spawnRate = Math.max(92, 138 - heat * 6 - Math.floor(score * 0.3));
    if (frame % spawnRate === 0) spawnPipe();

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
        sfx("score");
      }
      const inX = player.x + player.r > p.x && player.x - player.r < p.x + p.w;
      const hitTop = player.y - player.r < p.topH;
      const hitBot = player.y + player.r > p.topH + p.gap;
      if (inX && (hitTop || hitBot)) {
        if (shields > 0) {
          shields--;
          pipes.splice(i, 1);
          spawnBurst(player.x, player.y, "#10b981", 18);
          showToast("TOP-LOADER SHIELD BROKEN!");
          sfx("shield");
          continue;
        }
        endRun();
        return;
      }
      if (p.x + p.w < -20) pipes.splice(i, 1);
    }

    const magnetRange = 42 + (save.upgrades.magnet || 0) * 28;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.x -= speed;
      const dx = player.x - it.x, dy = player.y - it.y;
      const dist = Math.hypot(dx, dy);
      if (it.type === "card" && dist > 0.001 && dist < magnetRange) {
        it.x += (dx / dist) * 5;
        it.y += (dy / dist) * 5;
      }
      const grabPad = it.type === "seal" ? 2 : 6;
      if (dist < player.r + it.r + grabPad) {
        if (it.type === "cursed") {
          combo = 1; comboTimer = 0; grailMeter = Math.max(0, grailMeter - 12);
          spawnBurst(it.x, it.y, "#f43f5e", 14); showToast("CURSED FAKEOUT! -Combo"); sfx("cursed");
        } else if (it.type === "seal") {
          seals++; spawnBurst(it.x, it.y, "#22d3ee", 20);
          showToast(`VAULT SEAL ${seals}/${REQUIRED_SEALS} BROKEN!`); sfx("seal");
          if (seals >= REQUIRED_SEALS) spawnGrailOrb();
        } else if (it.card) {
          runCards++;
          combo = Math.min(8, combo + 1);
          comboTimer = comboMax;
          const mult = currentChar().trait.includes("15%") ? 1.15 : 1;
          grailMeter = Math.min(100, grailMeter + (it.card.charge || 6) * 0.55 * mult);
          score += Math.round(((it.card.pts || 10) / 10) * combo);
          addCardToBinder(save.theme, it.card);
          spawnBurst(it.x, it.y, it.card.color || "#fff", 12);
          showToast(`${it.card.rarity}: ${it.card.name} (+$${it.card.value})`);
          sfx("card");
        }
        items.splice(i, 1);
        continue;
      }
      if (it.x < -30) items.splice(i, 1);
    }

    if (grailOrb) {
      grailOrb.x -= grailOrb.vx;
      grailOrb.phase += 0.1;
      grailOrb.y = Math.max(85, Math.min(H - 85, grailOrb.baseY + Math.sin(grailOrb.phase) * 155));
      const d = Math.hypot(player.x - grailOrb.x, player.y - grailOrb.y);
      if (d < player.r + grailOrb.r + 4) {
        save.grails++;
        runGems += 75;
        score += 50 * heat;
        addCardToBinder(save.theme, grailOrb.card);
        spawnBurst(grailOrb.x, grailOrb.y, "#facc15", 35);
        showToast(`🏆 10/10 GRAIL CAUGHT! +75💎`);
        sfx("grail");
        grailOrb = null; grailMeter = 0; seals = 0; heat++;
        persist();
      } else if (grailOrb.x < -50) {
        showToast("GRAIL ESCAPED! Seals reset!");
        grailOrb = null; seals = 0; grailMeter = 40;
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.life--;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    updateHUD();
  }

  function roundedRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function draw() {
    const t = currentTheme();
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, t.skyTop);
    grad.addColorStop(1, t.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,255,255,0.45)";
    stars.forEach(s => {
      if (state === "playing") { s.x -= 0.6; if (s.x < 0) s.x = W; }
      ctx.fillRect(s.x, s.y, s.s, s.s);
    });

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
        ctx.moveTo(0, -14); ctx.lineTo(12, 0); ctx.lineTo(0, 14); ctx.lineTo(-12, 0); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      } else if (it.card) {
        ctx.fillStyle = it.card.color;
        ctx.fillRect(-11, -15, 22, 30);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.strokeRect(-11, -15, 22, 30);
      }
      ctx.restore();
    });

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

    const ch = currentChar();
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.rot);
    if (shields > 0) {
      ctx.strokeStyle = "#10b981"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, player.r + 10, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = ch.color;
    roundedRectPath(-16, -13, 32, 26, 7);
    ctx.fill();
    ctx.strokeStyle = ch.accent; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(6, -3, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(7.5, -3, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    particles.forEach(pt => {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life / 35);
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    });
    ctx.globalAlpha = 1;

    if (state === "countdown" || goBannerTimer > 0) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = state === "countdown" ? String(countdownVal) : "GO!";
      ctx.globalAlpha = state === "countdown" ? 1 : Math.min(1, goBannerTimer / 20);
      ctx.font = "900 96px system-ui, sans-serif";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(label, W / 2, H / 2 - 20);
      ctx.fillStyle = state === "countdown" ? "#facc15" : "#22c55e";
      ctx.fillText(label, W / 2, H / 2 - 20);
      if (state === "countdown") {
        ctx.font = "700 18px system-ui, sans-serif";
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText("Tap anywhere to flap", W / 2, H / 2 + 52);
      }
      ctx.restore();
    }
  }

  function loop() {
    try { update(); draw(); } catch (err) { console.error("Loop error:", err); }
    requestAnimationFrame(loop);
  }

  function renderBinder(filter = "all") {
    const grid = $("binder-grid");
    if (!grid) return;
    grid.innerHTML = "";
    const entries = Object.values(save.binder);
    let totalVal = 0;
    entries.forEach(e => totalVal += (e.value || 0) * (e.count || 1));
    if ($("binder-count")) $("binder-count").textContent = entries.length;
    if ($("binder-value")) $("binder-value").textContent = totalVal.toLocaleString();

    const filtered = entries.filter(e => {
      if (filter === "all") return true;
      if (filter === "Grail") return e.rarity === "Grail";
      return e.theme === filter;
    });
    if (!filtered.length) {
      grid.innerHTML = `<p style="color:#94a3b8;font-size:12px;">No cards pulled here yet. Run a chase or rip a pack!</p>`;
      return;
    }
    filtered.sort((a, b) => (b.value || 0) - (a.value || 0)).forEach(c => {
      const div = document.createElement("div");
      div.className = `tcard ${c.rarity}`;
      div.innerHTML = `<div class="rarity">${c.rarity}</div><div class="cname">${c.name}</div><div class="cmeta"><span>$${c.value}</span><span>x${c.count}</span></div>`;
      grid.appendChild(div);
    });
  }

  function renderShop() {
    if ($("shop-gems")) $("shop-gems").textContent = save.gems;
    const list = $("shop-list");
    if (!list) return;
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
        persist(); refreshMetaUI(); renderShop(); sfx("seal");
      };
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function openPack() {
    if (save.gems < 50) { showToast("Need 50 Gems to rip a pack!"); return; }
    save.gems -= 50;
    const pityMax = Math.max(5, 10 - (save.upgrades.luck || 0));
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
    if (res) {
      res.innerHTML = "";
      pulls.forEach(c => {
        const d = document.createElement("div");
        d.className = `tcard ${c.rarity}`;
        d.innerHTML = `<div class="rarity">${c.rarity}</div><div class="cname">${c.name}</div><div class="cmeta"><span>$${c.value}</span><span>NEW</span></div>`;
        res.appendChild(d);
      });
    }
    if ($("modal-pack")) $("modal-pack").classList.remove("hidden");
    sfx("pack");
  }

  document.querySelectorAll(".theme-btn").forEach(b => b.onclick = () => applyTheme(b.dataset.theme));
  on("btn-sound", () => {
    soundOn = !soundOn;
    $("btn-sound").textContent = soundOn ? "🔊" : "🔇";
    try { if (window.GrailAudio) GrailAudio.setSfxEnabled(soundOn); } catch {}
  });
  on("btn-music", () => {
    musicOn = !musicOn;
    $("btn-music").textContent = musicOn ? "🎵" : "🚫";
    try { if (window.GrailAudio) GrailAudio.setMusicEnabled(musicOn); } catch {}
  });
  on("btn-play", startRun);
  on("btn-retry", startRun);
  on("btn-menu", () => {
    state = "menu";
    try { if (window.GrailAudio) GrailAudio.stopMusic(); } catch {}
    if ($("overlay-gameover")) $("overlay-gameover").classList.add("hidden");
    if ($("overlay-start")) $("overlay-start").classList.remove("hidden");
    refreshMetaUI();
  });
  on("btn-binder", () => { renderBinder("all"); if ($("modal-binder")) $("modal-binder").classList.remove("hidden"); });
  on("btn-shop", () => { renderShop(); if ($("modal-shop")) $("modal-shop").classList.remove("hidden"); });
  on("btn-open-pack", openPack);
  on("btn-pack-again", openPack);
  document.querySelectorAll(".close-btn").forEach(b => b.onclick = () => {
    const target = $(b.dataset.close);
    if (target) target.classList.add("hidden");
  });
  document.querySelectorAll(".filter-btn").forEach(b => b.onclick = () => {
    document.querySelectorAll(".filter-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    renderBinder(b.dataset.filter);
  });

  canvas.addEventListener("pointerdown", e => { e.preventDefault(); flap(); });
  window.addEventListener("keydown", e => {
    if (e.code === "Space" || e.code === "ArrowUp") {
      e.preventDefault();
      if (state === "playing") flap();
      else if (state === "gameover") startRun();
    }
  });

  applyTheme(save.theme);
  refreshMetaUI();
  loop();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initGrailFlap);
} else {
  initGrailFlap();
}
