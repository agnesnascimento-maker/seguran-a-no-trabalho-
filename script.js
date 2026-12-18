(function () {
  var $ = function (id) { return document.getElementById(id); };
  var scene, camera, renderer, clock, player, arrow, beacon, gear, light, oilCone;
  var started = false, mission = 0, score = 0, vy = 0, onGround = true, stopped = false;
  var yaw = 0, pitch = 0.36, drag = false, lx = 0, ly = 0;
  var keys = {}, joy = { x: 0, y: 0, on: false, id: null }, items = [], dots = [];

  var M = (g, c, p, r) => {
    var m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    if (p) m.position.set(p[0], p[1], p[2]);
    if (r) m.rotation.set(r[0], r[1], r[2]);
    return m;
  };
  var box = (w, h, d, c, p, r) => M(new THREE.BoxGeometry(w, h, d), c, p, r);
  var cyl = (rt, rb, h, c, p, r) => M(new THREE.CylinderGeometry(rt, rb, h, 14), c, p, r);

  var missions = [
    ["Fale com a Isabelle", "Ela está logo à frente.", "isabelle", "Isabelle: Bem-vinda(o)! Pegue os 4 EPIs!"],
    ["Capacete", "Mesa à esquerda.", "helmet", "Capacete equipado!"],
    ["Óculos", "Mesa à direita.", "glasses", "Óculos equipados!"],
    ["Luvas", "Segunda mesa à esquerda.", "gloves", "Luvas equipadas!"],
    ["Abafador", "Segunda mesa à direita.", "earmuff", "Abafador equipado!"],
    ["Parar Máquina", "Fale com o João à esquerda.", "machine", "João: Máquina parada!"],
    ["Extintor", "Fale com a Fabia à direita.", "ext", "Fabia: Extintor válido!"],
    ["1º Socorros", "Maleta no centro.", "aid", "Maleta conferida!"],
    ["Lava-Olhos", "Fale com o Pedro.", "eye", "Pedro: Lava-olhos OK!"],
    ["Sinalizar Óleo", "Poça de óleo no fundo.", "oil", "Risco sinalizado! Parabéns!"]
  ];

  // Música suave
  var ac = null, timer = null, musicOn = true, step = 0;
  var notes = [392, 493.88, 587.33, 493.88, 440, 523.25, 659.25, 587.33];
  function play(f, d) {
    if (!musicOn) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      var o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; g.gain.value = 0.03;
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + d);
    } catch (e) {}
  }
  function startMusic() {
    clearInterval(timer);
    if (musicOn) timer = setInterval(function () { play(notes[step++ % 8], 0.2); }, 300);
  }
  function toggleMusic() {
    musicOn = !musicOn;
    $("music-toggle").textContent = musicOn ? "♫ Música: Ligada" : "♫ Música: Desligada";
    $("game-music-toggle").textContent = musicOn ? "♫" : "✕";
    if (musicOn && started) startMusic(); else clearInterval(timer);
  }

  function toast(m) {
    var t = $("toast"); t.textContent = m; t.classList.remove("hidden");
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.add("hidden"); }, 2400);
  }
  function ui() {
    var m = missions[Math.min(mission, 9)];
    $("mission-phase").textContent = "FASE " + Math.min(mission + 1, 10) + " DE 10";
    $("mission-title").textContent = m[0];
    $("mission-description").textContent = m[1];
    $("mission-status").textContent = m[0];
    $("mission-count").textContent = Math.min(mission + 1, 10) + "/10";
    $("score").textContent = "⭐ " + score;
    $("progress-fill").style.width = (mission * 10) + "%";
  }

  function label(txt, bg, fg, sprite, w, h) {
    var c = document.createElement("canvas"); c.width = 256; c.height = 64;
    var x = c.getContext("2d");
    x.fillStyle = bg || "#fff"; x.fillRect(4, 4, 248, 56);
    x.strokeStyle = fg || "#365e4c"; x.lineWidth = 6; x.strokeRect(4, 4, 248, 56);
    x.fillStyle = fg || "#26332e"; x.font = "bold 26px sans-serif";
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 128, 34);
    var map = new THREE.CanvasTexture(c);
    if (sprite) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: map }));
      s.scale.set(2.3, 0.58, 1); return s;
    }
    return new THREE.Mesh(new THREE.PlaneGeometry(w || 4, h || 1.2), new THREE.MeshBasicMaterial({ map: map }));
  }

  function helmet() {
    var g = new THREE.Group();
    g.add(M(new THREE.SphereGeometry(0.43, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xf4c430));
    g.add(box(0.14, 0.14, 0.7, 0xf4c430, [0, 0.35, 0]), cyl(0.48, 0.48, 0.05, 0xf4c430, [0, 0, 0]), box(0.54, 0.05, 0.24, 0xf4c430, [0, 0, 0.4]));
    return g;
  }
  function glasses() {
    var g = new THREE.Group(), l = new THREE.MeshStandardMaterial({ color: 0x56ccf2, transparent: true, opacity: 0.7 });
    var lL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.04), l); lL.position.set(-0.16, 0, 0.04);
    var lR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.04), l); lR.position.set(0.16, 0, 0.04);
    g.add(lL, lR, box(0.68, 0.04, 0.06, 0x222a30, [0, 0.09, 0.04]), box(0.04, 0.04, 0.4, 0x222a30, [-0.32, 0.04, -0.17]), box(0.04, 0.04, 0.4, 0x222a30, [0.32, 0.04, -0.17]));
    return g;
  }
  function gloves() {
    var g = new THREE.Group();
    [-0.28, 0.28].forEach(function (ox) {
      g.add(box(0.3, 0.1, 0.34, 0xe67e22, [ox, 0, 0]), box(0.28, 0.09, 0.2, 0xe67e22, [ox, 0, 0.22]), box(0.32, 0.11, 0.14, 0x2c3e50, [ox, 0, -0.2]));
    });
    return g;
  }
  function earmuff() {
    var g = new THREE.Group();
    g.add(M(new THREE.TorusGeometry(0.42, 0.045, 8, 16, Math.PI), 0x1e272e));
    g.add(cyl(0.16, 0.16, 0.14, 0xd63031, [-0.44, 0, 0], [0, 0, Math.PI / 2]), cyl(0.16, 0.16, 0.14, 0xd63031, [0.44, 0, 0], [0, 0, Math.PI / 2]));
    return g;
  }

  function roblox(shirt, skin, name, isP) {
    var g = new THREE.Group();
    g.add(box(1.15, 1.2, 0.55, shirt, [0, 1.6, 0]), box(1.17, 0.12, 0.57, 0xd9f99d, [0, 1.35, 0]), cyl(0.38, 0.38, 0.66, skin, [0, 2.53, 0]));
    g.add(box(0.07, 0.11, 0.05, 0x111111, [-0.14, 2.56, 0.37]), box(0.07, 0.11, 0.05, 0x111111, [0.14, 2.56, 0.37]), box(0.22, 0.04, 0.04, 0x111111, [0, 2.38, 0.37]));
    var aL = box(0.42, 1.05, 0.44, skin, [-0.8, 1.62, 0]), aR = box(0.42, 1.05, 0.44, skin, [0.8, 1.62, 0]);
    var lL = box(0.5, 1.05, 0.5, 0x2c3e50, [-0.29, 0.52, 0]), lR = box(0.5, 1.05, 0.5, 0x2c3e50, [0.29, 0.52, 0]);
    g.add(aL, aR, lL, lR);

    var wH = helmet(); wH.position.y = 2.74; wH.visible = !isP; g.add(wH);
    var wG = glasses(); wG.position.set(0, 2.56, 0.35); wG.visible = false; g.add(wG);
    var wE = earmuff(); wE.position.set(0, 2.58, 0); wE.visible = false; g.add(wE);
    var gL = box(0.46, 0.34, 0.48, 0xe67e22, [0, -0.4, 0]), gR = box(0.46, 0.34, 0.48, 0xe67e22, [0, -0.4, 0]);
    gL.visible = gR.visible = false; aL.add(gL); aR.add(gR);

    if (name) { var t = label(name, "#fff", "#365e4c", true); t.position.y = 3.75; g.add(t); }
    g.userData = { aL: aL, aR: aR, lL: lL, lR: lR, wH: wH, wG: wG, wE: wE, gL: gL, gR: gR };
    return g;
  }

  function addItem(id, mesh, x, y, z, txt, r, rem, cor) {
    mesh.position.set(x, y, z);
    if (txt) { var t = label(txt, "#fff", cor || "#c4846e", true); t.position.y = 1.65; mesh.add(t); }
    scene.add(mesh); items.push({ id: id, mesh: mesh, r: r || 3.4, rem: rem });
  }

  function init() {
    if (typeof THREE === "undefined") { toast("Sem internet para o 3D!"); return false; }
    scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfd6dc);
    camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 140);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
    clock = new THREE.Clock();

    scene.add(new THREE.HemisphereLight(0xffffff, 0xc8cfd4, 0.95));
    var dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(12, 18, 12); scene.add(dl);

    // Fábrica (chão, passarela, paredes, teto, placas, janelas e estantes)
    scene.add(box(46, 0.2, 46, 0xdfe3e6, [0, -0.1, 0]), new THREE.GridHelper(46, 23, 0xbcc4ca, 0xd0d6da));
    scene.add(box(4.6, 0.04, 44, 0x99ccb4, [0, 0.02, 0]), box(0.18, 0.05, 44, 0xf4c430, [-2.4, 0.03, 0]), box(0.18, 0.05, 44, 0xf4c430, [2.4, 0.03, 0]));
    scene.add(box(46, 9, 0.8, 0xcfd6dc, [0, 4.5, -22.5]), box(46, 9, 0.8, 0xcfd6dc, [0, 4.5, 22.5]), box(0.8, 9, 46, 0xcfd6dc, [-22.5, 4.5, 0]), box(0.8, 9, 46, 0xcfd6dc, [22.5, 4.5, 0]));
    scene.add(box(46, 0.4, 0.85, 0xf4c430, [0, 1.4, -22.5]), box(46, 0.4, 0.85, 0xf4c430, [0, 1.4, 22.5]), box(0.85, 0.4, 46, 0xf4c430, [-22.5, 1.4, 0]), box(0.85, 0.4, 46, 0xf4c430, [22.5, 1.4, 0]));
    scene.add(box(46, 0.3, 46, 0x9aa5ad, [0, 9.1, 0]));
    [-12, -4, 4, 12].forEach(function (x) { scene.add(box(4.5, 2.4, 0.2, 0xd8f3ff, [x, 6.2, -22])); });
    [[-8, "USE EPI", "#1e6bd6", "#fff"], [0, "SAÍDA ➜", "#1f8a4c", "#fff"], [8, "ATENÇÃO", "#f4c430", "#222"]].forEach(function (s) {
      var m = label(s[1], s[2], s[3], false, 4.2, 1.3); m.position.set(s[0], 3.6, -22); scene.add(m);
    });
    [-12, 0, 12].forEach(function (z) {
      scene.add(box(46, 0.45, 0.55, 0x5c6b73, [0, 8.7, z]), box(3.2, 0.14, 0.6, 0xfffce8, [-9, 8.45, z]), box(3.2, 0.14, 0.6, 0xfffce8, [9, 8.45, z]));
    });
    [-19.5, 19.5].forEach(function (x) {
      [-14, -6, 4].forEach(function (z) {
        scene.add(box(1.2, 4, 3.2, 0x455a64, [x, 2, z]), box(1.3, 1.1, 1.2, 0xc29a6c, [x, 1.6, z - 0.8]), box(1.3, 0.9, 1.1, 0xd4a373, [x, 3, z + 0.7]));
      });
    });

    player = roblox(0xc4846e, 0xf1c27d, "", true); player.position.set(0, 0, 11); scene.add(player);
    arrow = M(new THREE.ConeGeometry(0.32, 0.7, 8), 0xe74c3c, [0, 4.1, 0], [Math.PI / 2, 0, 0]); player.add(arrow);
    beacon = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 24), new THREE.MeshBasicMaterial({ color: 0xe74c3c, side: THREE.DoubleSide }));
    beacon.rotation.x = -Math.PI / 2; beacon.position.y = 0.08; scene.add(beacon);
    for (var i = 0; i < 8; i++) { var d = M(new THREE.SphereGeometry(0.18, 6, 6), 0xc4846e); scene.add(d); dots.push(d); }

    // NPCs
    addItem("isabelle", roblox(0x4b7f68, 0xf1c27d, "Isabelle"), 0, 0, 4.8, "", 3.5);
    var fabia = roblox(0xc4846e, 0xd49b76, "Fabia"); fabia.position.set(12.5, 0, -5); scene.add(fabia);
    var joao = roblox(0x3f6a82, 0xd9a07c, "João"); joao.position.set(-8.5, 0, -5); scene.add(joao);
    var pedro = roblox(0x7c6a94, 0xc88d68, "Pedro"); pedro.position.set(11, 0, -14); scene.add(pedro);

    // Mesas + EPIs
    [[-4.5, 2], [4.5, 2], [-4.5, -3], [4.5, -3]].forEach(function (p) {
      scene.add(box(2.3, 0.16, 1.4, 0xc29f7d, [p[0], 0.9, p[1]]), box(0.14, 0.9, 0.14, 0x3b474f, [p[0] - 1, 0.45, p[1] - 0.5]), box(0.14, 0.9, 0.14, 0x3b474f, [p[0] + 1, 0.45, p[1] + 0.5]));
    });
    addItem("helmet", helmet(), -4.5, 1.15, 2, "Capacete", 3.2, true);
    addItem("glasses", glasses(), 4.5, 1.28, 2, "Óculos", 3.2, true);
    addItem("gloves", gloves(), -4.5, 1.15, -3, "Luvas", 3.2, true);
    addItem("earmuff", earmuff(), 4.5, 1.38, -3, "Abafador", 3.2, true);

    // Estações
    var mg = new THREE.Group();
    light = M(new THREE.SphereGeometry(0.28, 10, 10), 0x2ecc71, [1, 2.75, 0.8]);
    gear = cyl(0.75, 0.75, 0.28, 0xd9a05b, [-0.5, 1.4, 1.28], [Math.PI / 2, 0, 0]);
    mg.add(box(3.4, 2.5, 2.3, 0x4f616b, [0, 1.25, 0]), box(0.9, 1.1, 0.2, 0x263238, [1, 1.3, 1.2]), light, gear);
    addItem("machine", mg, -11, 0, -7, "Máquina", 4.2, false, "#3f6a82");

    var ext = new THREE.Group();
    ext.add(cyl(0.32, 0.32, 1.35, 0xc0392b, [0, 0.68, 0]), box(0.18, 0.22, 0.18, 0x222222, [0, 1.5, 0]), cyl(0.05, 0.05, 0.85, 0x111111, [0.35, 1.1, 0], [0, 0, -0.3]));
    addItem("ext", ext, 10.5, 0, -5, "Extintor", 3.5, false, "#c0392b");

    var aid = new THREE.Group();
    aid.add(box(1.2, 0.85, 0.55, 0xffffff), box(0.55, 0.16, 0.06, 0xd63031, [0, 0, 0.28]), box(0.16, 0.55, 0.06, 0xd63031, [0, 0, 0.28]));
    addItem("aid", aid, 0, 1.15, -12, "1º Socorros", 3.4, false, "#27ae60");

    var eye = new THREE.Group();
    eye.add(cyl(0.12, 0.12, 1.35, 0x27ae60, [0, 0.68, 0]), cyl(0.55, 0.35, 0.28, 0xf4c430, [0, 1.35, 0]));
    addItem("eye", eye, 8.5, 0, -14, "Lava-Olhos", 3.5, false, "#2ecc71");

    var oil = new THREE.Group();
    oilCone = M(new THREE.ConeGeometry(0.45, 1.15, 12), 0xf39c12, [0, 0.58, 0]); oilCone.visible = false;
    oil.add(cyl(1.7, 1.7, 0.06, 0x1e1e1e, [0, 0.03, 0]), oilCone);
    addItem("oil", oil, -7, 0, -15, "Óleo", 3.8, false, "#d35400");

    renderer.domElement.addEventListener("pointerdown", function (e) { drag = true; lx = e.clientX; ly = e.clientY; });
    addEventListener("pointerup", function () { drag = false; });
    addEventListener("pointermove", function (e) {
      if (!drag || !started) return;
      yaw -= (e.clientX - lx) * 0.006; pitch = Math.max(0.18, Math.min(0.85, pitch + (e.clientY - ly) * 0.005));
      lx = e.clientX; ly = e.clientY;
    });
    addEventListener("resize", function () { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
    return true;
  }

  function targetItem() {
    if (mission >= missions.length) return null;
    for (var i = 0; i < items.length; i++) if (items[i].id === missions[mission][2]) return items[i];
  }
  function jump() { if (onGround && started) { vy = 9.5; onGround = false; } }

  function interact() {
    var t = targetItem(); if (!started || !t) return;
    if (player.position.distanceTo(t.mesh.position) <= t.r) {
      score += 100; play(880, 0.16); toast(missions[mission][3]);
      if (t.rem) t.mesh.visible = false;
      var u = player.userData;
      if (t.id === "helmet") u.wH.visible = true;
      if (t.id === "glasses") u.wG.visible = true;
      if (t.id === "gloves") u.gL.visible = u.gR.visible = true;
      if (t.id === "earmuff") u.wE.visible = true;
      if (t.id === "machine") { stopped = true; light.material.color.setHex(0xe74c3c); }
      if (t.id === "oil") oilCone.visible = true;
      mission++; ui();
      if (mission >= missions.length) {
        $("final-score").textContent = "Pontuação final: ⭐ " + score;
        $("victory-modal").classList.remove("hidden");
      }
    } else toast("Chegue mais perto do círculo vermelho!");
  }

  function loop() {
    requestAnimationFrame(loop);
    var dt = Math.min(clock.getDelta(), 0.05);
    if (started) {
      var mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + (joy.on ? joy.x : 0);
      var mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + (joy.on ? joy.y : 0);
      var l = Math.hypot(mx, mz), p = player.userData;
      if (l > 0.05) {
        if (l > 1) { mx /= l; mz /= l; }
        var dx = mx * Math.cos(yaw) + mz * Math.sin(yaw), dz = -mx * Math.sin(yaw) + mz * Math.cos(yaw);
        player.position.x = Math.max(-20.2, Math.min(20.2, player.position.x + dx * 9.5 * dt));
        player.position.z = Math.max(-20.2, Math.min(20.2, player.position.z + dz * 9.5 * dt));
        player.rotation.y = Math.atan2(dx, dz);
        var w = clock.elapsedTime * 11;
        p.aL.rotation.x = Math.sin(w) * 0.6; p.aR.rotation.x = -Math.sin(w) * 0.6;
        p.lL.rotation.x = -Math.sin(w) * 0.6; p.lR.rotation.x = Math.sin(w) * 0.6;
      } else p.aL.rotation.x = p.aR.rotation.x = p.lL.rotation.x = p.lR.rotation.x = 0;

      vy -= 24 * dt; player.position.y += vy * dt;
      if (player.position.y <= 0) { player.position.y = 0; vy = 0; onGround = true; }
      if (!stopped && gear) gear.rotation.z += dt * 3;

      var t = targetItem();
      if (t) {
        arrow.visible = beacon.visible = true;
        arrow.lookAt(t.mesh.position.x, player.position.y + 4.1, t.mesh.position.z);
        beacon.position.set(t.mesh.position.x, 0.08, t.mesh.position.z);
        var s = 1 + Math.sin(clock.elapsedTime * 5) * 0.14; beacon.scale.set(s, s, 1);
        dots.forEach(function (d, i) {
          var f = (i + 1) / 9; d.visible = true;
          d.position.set(player.position.x + (t.mesh.position.x - player.position.x) * f, 0.36, player.position.z + (t.mesh.position.z - player.position.z) * f);
        });
        $("interaction-prompt").classList.toggle("hidden", player.position.distanceTo(t.mesh.position) > t.r);
      } else { arrow.visible = beacon.visible = false; dots.forEach(function (d) { d.visible = false; }); $("interaction-prompt").classList.add("hidden"); }

      camera.position.set(player.position.x + Math.sin(yaw) * Math.cos(pitch) * 9.5, Math.min(7.8, player.position.y + Math.sin(pitch) * 9.5 + 2.3), player.position.z + Math.cos(yaw) * Math.cos(pitch) * 9.5);
      camera.lookAt(player.position.x, player.position.y + 1.8, player.position.z);

      var mc = $("minimap").getContext("2d"); mc.fillStyle = "#eae6de"; mc.fillRect(0, 0, 122, 122);
      if (t) { mc.fillStyle = "#e74c3c"; mc.beginPath(); mc.arc(61 + t.mesh.position.x * 2.4, 61 + t.mesh.position.z * 2.4, 5, 0, 7); mc.fill(); }
      mc.fillStyle = "#365e4c"; mc.beginPath(); mc.arc(61 + player.position.x * 2.4, 61 + player.position.z * 2.4, 4.5, 0, 7); mc.fill();
    }
    renderer.render(scene, camera);
  }

  addEventListener("keydown", function (e) { keys[e.code] = true; if (e.code === "Space") jump(); if (e.code === "KeyE" || e.code === "Enter") interact(); });
  addEventListener("keyup", function (e) { keys[e.code] = false; });

  var je = $("joystick"), se = $("stick");
  function moveJoy(cx, cy) {
    var r = je.getBoundingClientRect(), dx = cx - r.left - r.width / 2, dy = cy - r.top - r.height / 2, d = Math.hypot(dx, dy);
    if (d > 34) { dx = dx / d * 34; dy = dy / d * 34; }
    se.style.transform = "translate(" + dx + "px," + dy + "px)"; joy.x = dx / 34; joy.y = dy / 34;
  }
  je.addEventListener("pointerdown", function (e) { e.stopPropagation(); joy.on = true; joy.id = e.pointerId; moveJoy(e.clientX, e.clientY); });
  addEventListener("pointermove", function (e) { if (joy.on && e.pointerId === joy.id) moveJoy(e.clientX, e.clientY); });
  addEventListener("pointerup", function (e) { if (joy.on && e.pointerId === joy.id) { joy.on = false; joy.x = joy.y = 0; se.style.transform = "translate(0,0)"; } });

  $("agree-yes").onclick = function () { $("intro-step").classList.add("hidden"); $("name-step").classList.remove("hidden"); };
  $("agree-no").onclick = function () { var m = $("agree-msg"); m.textContent = "A segurança no trabalho é muito importante! Clique em Sim para entrar."; m.classList.remove("hidden"); };
  $("music-toggle").onclick = toggleMusic; $("game-music-toggle").onclick = toggleMusic;
  $("jump-button").onclick = jump; $("interact-button").onclick = interact;
  $("restart-button").onclick = function () { location.reload(); };
  $("play-button").onclick = function () {
    var n = ($("username").value || "").trim() || "Jogadora(or)";
    $("player-name").textContent = n; $("login-screen").classList.add("hidden"); $("game-ui").classList.remove("hidden");
    started = true; ui(); startMusic(); toast("Bem-vinda(o), " + n + "! Siga o círculo vermelho!");
  };

  if (init()) loop();
})();

 
