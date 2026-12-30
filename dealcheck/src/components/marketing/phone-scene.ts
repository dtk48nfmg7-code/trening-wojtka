import {
  ACESFilmicToneMapping, BoxGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, type Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Shape, ShapeGeometry, SRGBColorSpace, WebGLRenderer,
} from "three";

/** Telefon w 3D. Renderuje tylko wtedy, gdy zmieni się pozycja przewijania, więc w spoczynku nie zużywa GPU. */
export interface PhonePose {
  x: number; y: number; z: number;
  rx: number; ry: number; rz: number;
  /** Postęp analizy na ekranie telefonu, 0–1. */
  scan: number;
}

const W = 1.44, H = 2.96, D = 0.15, R = 0.23;

function rounded(w: number, h: number, r: number) {
  const s = new Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

function screenGeometry(w: number, h: number, r: number) {
  const g = new ShapeGeometry(rounded(w, h, r), 24);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

/** Studio: kilka dużych, miękkich lamp, które dają długie refleksy na metalu i szkle. */
function studio(renderer: WebGLRenderer) {
  const s = new Scene();
  const lamp = (w: number, h: number, power: number, x: number, y: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial());
    m.material.color.setScalar(power);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  lamp(3, 9, 7, -7, 1, 3);
  lamp(1.2, 9, 11, 7, 2, 1);
  lamp(10, 2.5, 3.2, 0, 8, 2);
  lamp(2, 7, 5, 4, 0, -8);
  lamp(12, 12, 0.12, 0, 0, 10);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  return env;
}

export function createPhone(canvas: HTMLCanvasElement, font: string) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new Scene();
  const env = studio(renderer);
  scene.environment = env;
  const camera = new PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.z = 8.4;
  const key = new DirectionalLight(0xffffff, 0.8);
  key.position.set(-3, 4, 5);
  scene.add(key);

  const phone = new Group();
  const add = (m: Object3D, parent: Object3D = phone) => { parent.add(m); return m; };
  const metal = new MeshStandardMaterial({ color: 0x6b6e73, metalness: 1, roughness: 0.3 });
  const bevel = 0.028;
  const frame = new ExtrudeGeometry(rounded(W - bevel * 2, H - bevel * 2, R - bevel), { depth: D - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 28 });
  frame.translate(0, 0, -(D - bevel * 2) / 2);
  add(new Mesh(frame, metal));

  const back = new Mesh(new ShapeGeometry(rounded(W - 0.05, H - 0.05, R - 0.025), 24), new MeshPhysicalMaterial({ color: 0x1f2123, roughness: 0.5, metalness: 0.1, clearcoat: 0.35, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.5 }));
  back.rotation.y = Math.PI;
  back.position.z = -D / 2 - 0.0015;
  add(back);
  const glass = new Mesh(new ShapeGeometry(rounded(W - 0.04, H - 0.04, R - 0.02), 24), new MeshPhysicalMaterial({ color: 0x030303, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 }));
  glass.position.z = D / 2 + 0.0015;
  add(glass);

  const tex = document.createElement("canvas");
  tex.width = 720;
  tex.height = Math.round((720 * (H - 0.13)) / (W - 0.13));
  const map = new CanvasTexture(tex);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const screen = new Mesh(screenGeometry(W - 0.13, H - 0.13, R - 0.065), new MeshBasicMaterial({ map, toneMapped: false }));
  screen.position.z = D / 2 + 0.003;
  add(screen);

  // Wyspa aparatów i przyciski.
  const island = new Group();
  const plate = new ExtrudeGeometry(rounded(0.62, 0.66, 0.17), { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 20 });
  add(new Mesh(plate, new MeshPhysicalMaterial({ color: 0x26282a, roughness: 0.3, metalness: 0.3, clearcoat: 0.5, envMap: env, envMapIntensity: 0.5 })), island);
  const lensGlass = new MeshPhysicalMaterial({ color: 0x050608, roughness: 0.12, clearcoat: 0.4, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 0.22 });
  for (const [x, y] of [[-0.14, 0.15], [-0.14, -0.15], [0.15, 0]] as const) {
    const ring = new Mesh(new CylinderGeometry(0.125, 0.13, 0.05, 48), metal);
    const lens = new Mesh(new CylinderGeometry(0.102, 0.102, 0.054, 48), lensGlass);
    for (const m of [ring, lens]) { m.rotation.x = Math.PI / 2; m.position.set(x, y, 0.045); add(m, island); }
  }
  island.rotation.y = Math.PI;
  island.position.set(W / 2 - 0.42, H / 2 - 0.45, -D / 2 - 0.006);
  add(island);
  const button = (x: number, y: number, h: number) => { const b = new Mesh(new BoxGeometry(0.02, h, 0.05), metal); b.position.set(x, y, 0); add(b); };
  button(W / 2 + 0.004, 0.45, 0.4);
  button(-W / 2 - 0.004, 0.72, 0.22);
  button(-W / 2 - 0.004, 0.42, 0.22);
  scene.add(phone);

  let lastStep = -1;
  let pose: PhonePose | null = null;
  const render = () => {
    if (!pose) return;
    const step = Math.round(pose.scan * 48);
    if (step !== lastStep) { drawScreen(tex, step / 48, font); map.needsUpdate = true; lastStep = step; }
    phone.position.set(pose.x, pose.y, pose.z);
    phone.rotation.set(pose.rx, pose.ry, pose.rz);
    renderer.render(scene, camera);
  };
  return {
    pose(p: PhonePose) { pose = p; render(); },
    resize(w: number, h: number) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 2 : 1.6));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w / h < 0.8 ? 34 : 26;
      camera.updateProjectionMatrix();
      render();
    },
    dispose() {
      scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
      map.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}

/** Przykładowe ogłoszenie na ekranie telefonu. `t` odsłania kolejne oznaczenia DealCheck. */
function drawScreen(c: HTMLCanvasElement, t: number, font: string) {
  const g = c.getContext("2d")!;
  const w = c.width, h = c.height, m = 48;
  const text = (s: string, x: number, y: number, size: number, color: string, weight = 450) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.fillText(s, x, y); };
  const box = (x: number, y: number, bw: number, bh: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill(); };
  g.fillStyle = "#f3f3f1"; g.fillRect(0, 0, w, h);
  text("9:41", 64, 74, 30, "#1b1c1d", 600);
  box(w / 2 - 74, 40, 148, 42, 21, "#0a0a0a");

  // Zdjęcie produktu w ogłoszeniu
  const photo = g.createLinearGradient(0, 120, w, 780);
  photo.addColorStop(0, "#c9cbc9"); photo.addColorStop(1, "#8f9391");
  g.fillStyle = photo; g.fillRect(0, 118, w, 640);
  g.save(); g.translate(w / 2, 448); g.rotate(-0.13);
  g.shadowColor = "rgba(0,0,0,.42)"; g.shadowBlur = 50; g.shadowOffsetY = 26;
  box(-128, -262, 256, 524, 44, "#1f2124");
  g.shadowColor = "transparent";
  box(-112, -246, 118, 124, 32, "#2d3034");
  for (const [x, y] of [[-80, -212], [-80, -158], [-28, -185]]) { g.fillStyle = "#0b0c0d"; g.beginPath(); g.arc(x, y, 23, 0, 7); g.fill(); g.strokeStyle = "#5b5f64"; g.lineWidth = 3; g.stroke(); }
  g.restore();
  box(w - 128, 690, 80, 44, 22, "rgba(0,0,0,.55)"); text("1/8", w - 108, 721, 26, "#fff", 500);

  text("1 490 zł", m, 852, 64, "#16181a", 680);
  text("iPhone 13 128 GB, czarny", m, 916, 37, "#2a2d30", 560);
  text("Używany · odbiór osobisty", m, 966, 29, "#6b7074");
  g.fillStyle = "#dcdcd9"; g.fillRect(m, 1002, w - m * 2, 2);
  ["Stan bardzo dobry, na ramce jedna", "drobna rysa. Bateria 89%. Bez blokady", "iCloud. Mam paragon i pudełko."].forEach((s, i) => text(s, m, 1060 + i * 46, 31, "#3a3e41"));
  box(m, 1218, w - m * 2, 92, 46, "#1b1d1f"); g.textAlign = "center"; text("Napisz do sprzedawcy", w / 2, 1276, 32, "#fff", 560); g.textAlign = "left";

  // Oznaczenia DealCheck pojawiają się, gdy linia skanu minie dany element.
  if (t <= 0) return;
  const y = 118 + (h - 118) * t;
  const width = (s: string, size: number, weight = 450) => { g.font = `${weight} ${size}px ${font}`; return g.measureText(s).width; };
  const marks: [number, number, number, number][] = [
    [m - 14, 794, width("1 490 zł", 64, 680) + 28, 78],
    [m - 14, 880, width("iPhone 13 128 GB, czarny", 37, 560) + 28, 52],
    [m + width("drobna rysa. ", 31) - 8, 1075, width("Bateria 89%.", 31) + 14, 43],
    [m + width("iCloud. ", 31) - 8, 1121, width("Mam paragon i pudełko.", 31) + 16, 43],
  ];
  for (const [bx, by, bw, bh] of marks) {
    const a = Math.min(1, Math.max(0, (y - by) / 90));
    if (!a) continue;
    g.globalAlpha = a; g.strokeStyle = "#2f7d59"; g.lineWidth = 5; g.beginPath(); g.roundRect(bx, by, bw, bh, 16); g.stroke(); g.globalAlpha = 1;
  }
  if (t < 0.98) {
    const s = g.createLinearGradient(0, y - 170, 0, y);
    s.addColorStop(0, "rgba(20,22,24,0)"); s.addColorStop(1, "rgba(20,22,24,.2)");
    g.fillStyle = s; g.fillRect(0, y - 170, w, 170);
    g.fillStyle = "#17191b"; g.fillRect(0, y, w, 4);
  }
}
