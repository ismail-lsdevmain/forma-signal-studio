const $ = (id) => document.getElementById(id);
const lines = (await (await fetch("face.obj")).text()).split("\n");
const vertices = lines
  .filter((l) => l.startsWith("v "))
  .map((l) => l.split(" ").slice(1).map(Number));
const triangles = lines
  .filter((l) => l.startsWith("f "))
  .map((l) =>
    l
      .split(" ")
      .slice(1)
      .map((v) => parseInt(v) - 1),
  );
const colors = ["#ac8aff", "#5cdac9", "#ffaf83", "#80baff"];
const labels = ["Voice pitch", "Brow raise", "Eye closure", "Jaw opening"];
$("metrics").innerHTML = labels
  .map(
    (name, i) =>
      "<div class=row><span>" +
      name +
      "<strong></strong></span><canvas class=spark id=s" +
      i +
      "></canvas></div>",
  )
  .join("");
const rows = [];
let t = 0,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sin = Math.sin;
function sample(t) {
  const pulse = Math.abs(sin(t * 4) + sin(t * 8.1) * 0.45);
  return [
    174 + 28 * sin(t * 3) + 14 * sin(t * 9),
    32 + 23 * sin(t * 2) + 8 * sin(t * 6),
    4 + 85 * Math.pow(Math.abs(sin(t)), 50),
    pulse * 44,
    pulse * 0.07 * (1 + 0.3 * sin(t * 31)),
  ];
}
function surface(id) {
  const el = $(id),
    w = el.clientWidth,
    h = el.clientHeight;
  if (el.width !== 2 * w || el.height !== 2 * h) {
    el.width = w * 2;
    el.height = h * 2;
  }
  const c = el.getContext("2d");
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, w, h);
  return [c, w, h];
}
function draw() {
  const [c, w, h] = surface("mesh");
  const angle = 0.38 * sin(t * 0.65 + 0.8),
    scale = Math.min(h / 21, w / 19);
  const coords = vertices.map(([x, y, z]) => [
    w / 2 + scale * (x * Math.cos(angle) + (z - 3) * sin(angle)),
    h / 2 - scale * (y + 0.5),
  ]);
  $("count").textContent = (coords?.length || 0) + " LANDMARKS";
  if (!coords) return;
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#8f6aff");
  grad.addColorStop(0.5, "#ceacff");
  grad.addColorStop(1, "#60e7ef");
  c.strokeStyle = c.fillStyle = grad;
  c.globalAlpha = 0.52;
  c.lineWidth = 0.65;
  c.beginPath();
  for (const [a, b, d] of triangles) {
    c.moveTo(...coords[a]);
    c.lineTo(...coords[b]);
    c.lineTo(...coords[d]);
    c.closePath();
  }
  c.stroke();
  c.globalAlpha = 1;
  c.shadowColor = "#a38aff";
  c.shadowBlur = 8;
  for (const p of coords) {
    c.beginPath();
    c.arc(...p, 1.45, 0, 7);
    c.fill();
  }
}
function charts() {
  const recent = rows.slice(-150);
  for (let i = 0; i < 5; i++) {
    const bars = i === 4,
      [c, w, h] = surface(bars ? "wave" : "s" + i);
    c.strokeStyle = colors[i] || "#ad94ff";
    c.lineWidth = bars ? Math.max(1, w / 220) : 1.7;
    c.lineCap = "round";
    if (!bars) {
      const n = rows.at(-1)[i + 1];
      document.querySelectorAll("#metrics strong")[i].textContent =
        n == null ? "—" : Math.round(n) + (i ? "%" : " Hz");
    }
    c.beginPath();
    let gap = true;
    recent.forEach((r, j) => {
      const v = r[i + 1],
        x = w * (1 - (t - r[0]) / 10);
      if (v == null) {
        gap = true;
        return;
      }
      if (bars) {
        const a = Math.max(1, Math.min(h / 2, v * h * 4));
        c.moveTo(x, h / 2 - a);
        c.lineTo(x, h / 2 + a);
      } else {
        const y = h - 2 - (h - 4) * (i ? v / 100 : Math.min(1, v / 420));
        if (gap) c.moveTo(x, y);
        else c.lineTo(x, y);
        gap = false;
      }
    });
    c.stroke();
  }
  $("time").textContent = new Date(t * 1000).toISOString().slice(11, 19);
}

function render() {
  draw();
  charts();
  $("pause").textContent = paused ? "▶　Resume" : "Ⅱ　Pause";
  $("status").textContent = paused ? "Demo paused" : "Simulated signals";
}
function restart() {
  rows.length = 0;
  for (let i = 0; i <= 100; i++) {
    t = i / 10;
    rows.push([t, ...sample(t)]);
  }
  render();
}
$("reset").onclick = restart;
$("pause").onclick = () => {
  paused = !paused;
  render();
};
window.addEventListener("resize", render);
restart();
setInterval(() => {
  if (paused || document.hidden) return;
  t = Math.round(t * 10 + 1) / 10;
  rows.shift();
  rows.push([t, ...sample(t)]);
  render();
}, 100);
