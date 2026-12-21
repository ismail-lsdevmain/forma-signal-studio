import { stopMicrophone } from "./microphone.js";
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
const video = $("video");
let session = null;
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
  const k = Math.min(w / video.videoWidth, h / video.videoHeight);
  const coords = session?.live
    ? session.points?.map(({ x, y }) => [
        w / 2 + (x - 0.5) * video.videoWidth * k,
        h / 2 + (y - 0.5) * video.videoHeight * k,
      ])
    : vertices.map(([x, y, z]) => [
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
  c.shadowBlur = session?.live ? 0 : 8;
  for (const p of coords) {
    c.beginPath();
    c.arc(...p, 1.45, 0, 7);
    c.fill();
  }
}
function charts() {
  const recent = rows.slice(-150);
  for (let i = 0; i < (session?.live ? 4 : 5); i++) {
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
  if (session?.live) {
    $("status").textContent = session.points
      ? "Face detected · Movement scores"
      : "No face detected";
    return;
  }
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
$("reset").onclick = () => {
  stopMicrophone();
  stopCamera();
};
$("pause").onclick = () => {
  paused = !paused;
  render();
};
window.addEventListener("resize", render);
new ResizeObserver(render).observe($("scene"));
restart();
setInterval(() => {
  if (document.hidden) return;
  if (session?.live) {
    try {
      readFace(session);
    } catch {
      stopCamera("Tracking failed. Please restart the camera.");
    }
    return;
  }
  if (paused || document.body.classList.contains("listening")) return;
  t = Math.round(t * 10 + 1) / 10;
  rows.shift();
  rows.push([t, ...sample(t)]);
  render();
}, 100);

function readFace(current) {
  if (video.readyState < 2) return;
  const now = performance.now();
  const result = current.tracker.detectForVideo(video, now);
  current.points = result.faceLandmarks[0];
  const scores = Object.fromEntries(
    (result.faceBlendshapes[0]?.categories ?? []).map((c) => [
      c.categoryName,
      c.score,
    ]),
  );
  t = (now - current.start) / 1000;
  const face = current.points
    ? [
        scores.browInnerUp * 100,
        (scores.eyeBlinkLeft + scores.eyeBlinkRight) * 50,
        scores.jawOpen * 100,
      ]
    : [null, null, null];
  rows.push([t, null, ...face, null]);
  while (rows[0][0] < t - 10) rows.shift();
  render();
}

function stopCamera(message = "") {
  const previous = session;
  session = null;
  previous?.stream?.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
  video.hidden = true;
  previous?.tracker?.close();
  document.body.classList.remove("live");
  $("pause").hidden = false;
  $("reset").textContent = document.body.classList.contains("listening")
    ? "Back to demo"
    : "↻　Restart demo";
  $("camera").textContent = "Start camera";
  $("mode").textContent = "Simulated demo";
  $("error").textContent = message;
  restart();
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    stopCamera(
      "Camera access requires a supported browser on HTTPS or localhost.",
    );
    return;
  }
  const current = {};
  session = current;
  $("error").textContent = "";
  $("camera").textContent = "Cancel camera";
  $("mode").textContent = "Demo · Connecting";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false,
    });
    // A permission prompt can outlive the session that opened it.
    if (session !== current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    current.stream = stream;
    stream.getVideoTracks()[0].onended = () => {
      if (session === current) stopCamera("Camera disconnected.");
    };
    video.srcObject = stream;
    await video.play();
    if (session !== current) return;
    const { FaceLandmarker, FilesetResolver } =
      await import("./vision_bundle.mjs");
    const tracker = await FaceLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks("./wasm"),
      {
        baseOptions: { modelAssetPath: "./face.task" },
        runningMode: "VIDEO",
        outputFaceBlendshapes: true,
        numFaces: 1,
      },
    );
    if (session !== current) {
      tracker.close();
      return;
    }
    Object.assign(current, { tracker, live: true, start: performance.now() });
    rows.length = 0;
    rows.push([0, null, null, null, null, null]);
    t = 0;
    video.hidden = false;
    document.body.classList.add("live");
    $("pause").hidden = true;
    $("mode").textContent = "Live camera";
    $("camera").textContent = "Stop camera";
    $("reset").textContent = "Back to demo";
    render();
  } catch (error) {
    if (session !== current) return;
    const messages = {
      NotAllowedError:
        "Camera permission denied. Allow camera access in site settings to try again.",
      NotFoundError: "No camera found. Connect a camera and try again.",
      NotReadableError:
        "Camera unavailable. Close other apps using it and try again.",
    };
    stopCamera(
      messages[error.name] ??
        "Could not start face tracking. Check the model and camera, then retry.",
    );
  }
}
$("camera").onclick = () => (session ? stopCamera() : startCamera());
window.addEventListener("pagehide", () => {
  if (session) stopCamera();
});
