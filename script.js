const $ = id => document.getElementById(id);

// 1. Botões Sim / Não
document.addEventListener("DOMContentLoaded", () => {
  $("agree-yes")?.addEventListener("click", () => {
    $("intro-step")?.classList.add("hidden");
    $("name-step")?.classList.remove("hidden");
    $("agree-msg")?.classList.add("hidden");
    $("username")?.focus();
  });
  $("agree-no")?.addEventListener("click", () => {
    const m = $("agree-msg");
    if (m) { m.textContent = "Para jogar, concorde com a segurança no trabalho."; m.classList.remove("hidden"); }
  });
});

// 2. Áudio
let audioCtx, musicOn = true, started = false, cur = 0, score = 0, toastT;
const initAudio = () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
};
const beep = (f, d = 0.14, t = "sine", v = 0.08) => {
  if (!musicOn || !audioCtx) return;
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = t; o.frequency.value = f; g.gain.value = v;
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + d);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + d);
  } catch {}
};
const toggleMusic = () => {
  musicOn = !musicOn;
  if ($("music-toggle")) $("music-toggle").textContent = musicOn ? "♫ Música: Ligada" : "♫ Música: Desligada";
  if ($("game-music-toggle")) $("game-music-toggle").textContent = musicOn ? "♫" : "✕";
  if (musicOn) { initAudio(); beep(523.25); }
};
$("music-toggle")?.addEventListener("click", toggleMusic);
$("game-music-toggle")?.addEventListener("click", toggleMusic);

// 3. Missões
const missions = [
  ["Fale com a Isabelle", "A Isabelle está logo na entrada.", "Encontre Isabelle", 0, -6, 0xc4846e, "Isabelle: Bem-vindo(a)! Vamos conferir sua segurança!"],
  ["Pegue o Capacete", "Vá à bancada à esquerda.", "Pegar Capacete", -10, -8, 0xf1c40f, "Capacete equipado!", "helmet"],
  ["Pegue os Óculos", "Pegue os óculos na bancada ao lado.", "Pegar Óculos", -12, 2, 0x3498db, "Óculos equipados!", "glasses"],
  ["Fale com a Fabia", "Perto das prateleiras.", "Encontre Fabia", 10, -8, 0x9b59b6, "Fabia: Mantenha os corredores livres!"],
  ["Pegue as Luvas", "Estação da direita.", "Pegar Luvas", 12, 2, 0xe67e22, "Luvas equipadas!", "gloves"],
  ["Protetor Auricular", "Área de ruído.", "Pegar Protetor", -8, 12, 0x1abc9c, "Protetor auricular equipado!", "earmuffs"],
  ["Fale com o João", "Perto da faixa ao fundo.", "Encontre João", 0, 14, 0x2ecc71, "João: Respeite as faixas amarelas!"],
  ["Verifique o Extintor", "Confirme se está livre.", "Checar Extintor", 10, 12, 0xe74c3c, "Extintor verificado!"],
  ["Fale com o Pedro", "Perto da saída.", "Encontre Pedro", -6, 0, 0x34495e, "Pedro: Faça a última inspeção!"],
  ["Concluir Inspeção", "Vá ao centro finalizar.", "Finalizar Turno", 0, 0, 0x4b7f68, "Turno concluído com segurança!"]
];

const toast = txt => {
  const el = $("toast"); if (!el) return;
  el.textContent = txt; el.classList.remove("hidden");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.add("hidden"), 3000);
};

// 4. Cena 3D
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdce6e0);
scene.fog = new THREE.Fog(0xdce6e0, 28, 70);
const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 120);
const ren = new THREE.WebGLRenderer({ antialias: true });
ren.setSize(innerWidth, innerHeight); ren.setPixelRatio(Math.min(devicePixelRatio, 2));
ren.shadowMap.enabled = true; document.body.appendChild(ren.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.75));
const dl = new THREE.DirectionalLight(0xfff5e4, 0.85); dl.position.set(14, 24, 12); dl.castShadow = true; scene.add(dl);

const box = (w, h, d, c, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c }));
  m.position.set(x, y, z); scene.add(m); return m;
};
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0xbfc6c2 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 36), new THREE.MeshStandardMaterial({ color: 0xf1c40f }));
stripe.rotation.x = -Math.PI / 2; stripe.position.y = 0.02; scene.add(stripe);

box(40, 10, 0.8, 0xe6e2da, 0, 5, 20); box(40, 10, 0.8, 0xe6e2da, 0, 5, -20);
box(0.8, 10, 40, 0xe6e2da, -20, 5, 0); box(0.8, 10, 40, 0xe6e2da, 20, 5, 0);
[[-14,-14],[14,-14],[-14,0],[14,0],[-14,14],[14,14]].forEach(([x,z]) => box(1.1, 10, 1.1, 0x4b7f68, x, 5, z));
box(2.2, 4, 6, 0x7f8c8d, -17.5, 2, -6); box(2.2, 4, 6, 0x7f8c8d, 17.5, 2, -6);

// 5. Jogador e EPIs
const p = new THREE.Group();
const addP = (g, c, x, y, z, v = true) => {
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c }));
  m.position.set(x, y, z); m.visible = v; p.add(m); return m;
};
addP(new THREE.BoxGeometry(0.9, 1.2, 0.55), 0x365e4c, 0, 1.2, 0);
addP(new THREE.SphereGeometry(0.38, 14, 14), 0xf1c7a5, 0, 2.15, 0);
addP(new THREE.BoxGeometry(0.32, 0.7, 0.35), 0x2c3e50, -0.22, 0.35, 0);
addP(new THREE.BoxGeometry(0.32, 0.7, 0.35), 0x2c3e50, 0.22, 0.35, 0);
const epi = {
  helmet: [addP(new THREE.SphereGeometry(0.44, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xf1c40f, 0, 2.22, 0, false)],
  glasses: [addP(new THREE.BoxGeometry(0.56, 0.16, 0.18), 0x3498db, 0, 2.16, 0.33, false)],
  gloves: [addP(new THREE.SphereGeometry(0.18, 10, 10), 0xe67e22, -0.62, 1.05, 0.12, false), addP(new THREE.SphereGeometry(0.18, 10, 10), 0xe67e22, 0.62, 1.05, 0.12, false)],
  earmuffs: [addP(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12), 0x1abc9c, -0.42, 2.12, 0, false), addP(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12), 0x1abc9c, 0.42, 2.12, 0, false)]
};
epi.earmuffs.forEach(m => m.rotation.z = Math.PI / 2);
p.position.set(0, 0, -14); scene.add(p);

const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 24), new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: 2 }));
ring.rotation.x = -Math.PI / 2; scene.add(ring);
const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshStandardMaterial({ color: 0xc4846e }));
scene.add(beacon);

const setUI = () => {
  const m = missions[cur]; if (!m) return;
  $("mission-phase").textContent = `FASE ${cur + 1} DE 10`;
  $("mission-title").textContent = m[0]; $("mission-description").textContent = m[1];
  $("mission-status").textContent = m[2]; $("mission-count").textContent = `${cur + 1}/10`;
  $("progress-fill").style.width = `${cur * 10}%`; $("score").textContent = `⭐ ${score}`;
  ring.position.set(m[3], 0.05, m[4]); beacon.position.set(m[3], 2.6, m[4]); beacon.material.color.setHex(m[5]);
};

// 6. Controles e Interação
const keys = {}; let jx = 0, jy = 0, vy = 0, ground = true;
const jump = () => { if (ground) { vy = 0.24; ground = false; beep(392, 0.1); } };
const interact = () => {
  const m = missions[cur]; if (!started || !m) return;
  if (Math.hypot(p.position.x - m[3], p.position.z - m[4]) >= 3.2) return;
  score += 100; beep(659.25, 0.18, "triangle"); toast(m[6]);
  if (m[7]) epi[m[7]].forEach(mesh => mesh.visible = true);
  if (++cur >= missions.length) {
    started = false; $("progress-fill").style.width = "100%";
    $("final-score").textContent = `Pontuação final: ⭐ ${score}`;
    $("victory-modal").classList.remove("hidden");
  } else setUI();
};

addEventListener("keydown", e => {
  keys[e.code] = true;
  if (!started) return;
  if (e.code === "Space") jump();
  if (e.code === "KeyE" || e.code === "Enter") interact();
});
addEventListener("keyup", e => keys[e.code] = false);
$("jump-button")?.addEventListener("click", jump);
$("interact-button")?.addEventListener("click", interact);

const joy = $("joystick"), stick = $("stick");
if (joy && stick) {
  const mv = e => {
    const r = joy.getBoundingClientRect(), t = e.touches[0];
    let dx = t.clientX - r.left - r.width / 2, dy = t.clientY - r.top - r.height / 2;
    const d = Math.hypot(dx, dy); if (d > 36) { dx = dx / d * 36; dy = dy / d * 36; }
    stick.style.transform = `translate(${dx}px,${dy}px)`; jx = dx / 36; jy = dy / 36;
  };
  joy.addEventListener("touchstart", mv);
  joy.addEventListener("touchmove", e => { e.preventDefault(); mv(e); });
  joy.addEventListener("touchend", () => { jx = jy = 0; stick.style.transform = "translate(0,0)"; });
}

$("play-button")?.addEventListener("click", () => {
  const n = $("username")?.value.trim() || "Jogador(a)";
  $("player-name").textContent = `👷 ${n}`; initAudio();
  setInterval(() => musicOn && audioCtx?.state === "running" && beep(329.63, 0.2, "triangle", 0.025), 700);
  $("login-screen").classList.add("hidden"); $("game-ui").classList.remove("hidden");
  started = true; setUI(); toast(`Bem-vindo(a), ${n}!`);
});

$("restart-button")?.addEventListener("click", () => {
  cur = score = 0; p.position.set(0, 0, -14);
  Object.values(epi).flat().forEach(m => m.visible = false);
  $("victory-modal").classList.add("hidden"); started = true; setUI();
});

// 7. Loop + Minimapa
const ctx = $("minimap")?.getContext("2d");
const loop = () => {
  requestAnimationFrame(loop);
  beacon.rotation.y += 0.04; beacon.position.y = 2.5 + Math.sin(Date.now() * 0.004) * 0.2;
  if (started) {
    let mx = jx, mz = jy;
    if (keys.ArrowUp || keys.KeyW) mz--; if (keys.ArrowDown || keys.KeyS) mz++;
    if (keys.ArrowLeft || keys.KeyA) mx--; if (keys.ArrowRight || keys.KeyD) mx++;
    const l = Math.hypot(mx, mz);
    if (l > 0.05) {
      mx /= Math.max(l, 1); mz /= Math.max(l, 1);
      p.position.x = THREE.MathUtils.clamp(p.position.x + mx * 0.16, -18, 18);
      p.position.z = THREE.MathUtils.clamp(p.position.z + mz * 0.16, -18, 18);
      p.rotation.y = Math.atan2(mx, mz);
    }
    vy -= 0.015; p.position.y += vy;
    if (p.position.y <= 0) { p.position.y = vy = 0; ground = true; }
    const m = missions[cur];
    if (m) $("interaction-prompt")?.classList.toggle("hidden", Math.hypot(p.position.x - m[3], p.position.z - m[4]) >= 3.2);
    if (ctx) {
      const w = 122; ctx.fillStyle = "#eae6de"; ctx.fillRect(0, 0, w, w);
      ctx.fillStyle = "#f1c40f"; ctx.fillRect(w / 2 - 4, 6, 8, w - 12);
      if (m) { ctx.fillStyle = "#c4846e"; ctx.beginPath(); ctx.arc((m[3] + 20) / 40 * w, (m[4] + 20) / 40 * w, 6, 0, 7); ctx.fill(); }
      ctx.fillStyle = "#365e4c"; ctx.beginPath(); ctx.arc((p.position.x + 20) / 40 * w, (p.position.z + 20) / 40 * w, 5, 0, 7); ctx.fill();
    }
  }
  cam.position.lerp(new THREE.Vector3(p.position.x, p.position.y + 6.5, p.position.z + 9.5), 0.1);
  cam.lookAt(p.position.x, p.position.y + 1.4, p.position.z);
  ren.render(scene, cam);
};
addEventListener("resize", () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); ren.setSize(innerWidth, innerHeight); });
loop();
