import { toCSV, bufferSize, measure } from "./signals.mjs";
import { stopMicrophone, reading } from "./microphone.js";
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
      "<strong></strong></span><canvas aria-hidden=true class=spark id=s" +
      i +
      "></canvas></div>",
  )
  .join("");
let video = $("video");
let session = null;
const rows = [];
$("export").onclick = () => {
  const link = document.createElement("a");
  link.download = "forma-signals.csv";
  link.href = URL.createObjectURL(
    new Blob([toCSV(rows)], { type: "text/csv;charset=utf-8" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};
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
    rows.push([t, ...sample(t), "demo"]);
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
    if (session.url && (video.paused || video.seeking)) return;
    try {
      readFace(session);
    } catch {
      stopCamera(
        "Tracking failed. Please reopen the video or restart the camera.",
      );
    }
    return;
  }
  if (reading) {
    t = (performance.now() - micStart) / 1000;
    append([null, null, null], reading);
    return;
  }
  if (paused || session?.url) return;
  t = Math.round(t * 10 + 1) / 10;
  rows.shift();
  rows.push([t, ...sample(t), "demo"]);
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
  t = current.url ? video.currentTime : (now - current.start) / 1000;
  const face = current.points
    ? [
        scores.browInnerUp * 100,
        (scores.eyeBlinkLeft + scores.eyeBlinkRight) * 50,
        scores.jawOpen * 100,
      ]
    : [null, null, null];
  let audio = reading;
  if (current.url) {
    $("seek").value = t;
    if (!video.paused) {
      current.analyser.getFloatTimeDomainData(current.samples);
      audio = measure(current.samples, current.context.sampleRate);
    }
  }
  append(face, audio);
}

function append(face, audio) {
  const source = session?.url
    ? "video"
    : !session?.live
      ? "microphone"
      : audio
        ? "camera+mic"
        : "camera";
  rows.push([t, audio?.hz ?? null, ...face, audio?.rms ?? null, source]);
  while (rows[0][0] < t - 10) rows.shift();
  render();
}

let micStart = 0;
$("mic").addEventListener("inputchange", () => {
  if (session?.live) return;
  if (!reading) {
    restart();
    return;
  }
  micStart = performance.now();
  rows.length = 0;
  t = 0;
  append([null, null, null], reading);
});

function stopCamera(message = "") {
  const previous = session;
  session = null;
  previous?.stream?.getTracks().forEach((track) => track.stop());
  if (previous?.url) {
    video.onerror =
      video.onseeked =
      video.onplay =
      video.onpause =
      video.onended =
        null;
    video.pause();
    previous.context?.close();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(previous.url);
    // A MediaElementAudioSourceNode stays bound to its element.
    const fresh = video.cloneNode(false);
    video.replaceWith(fresh);
    video = fresh;
    video.muted = true;
    $("transport").hidden = true;
    $("mic").disabled = false;
    document.body.classList.remove("file");
  }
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
  if (reading) $("mic").dispatchEvent(new Event("inputchange"));
  else restart();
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
    const tracker = await createTracker();
    if (session !== current) {
      tracker.close();
      return;
    }
    Object.assign(current, { tracker, live: true, start: performance.now() });
    rows.length = 0;
    t = 0;
    append([null, null, null], reading);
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

async function createTracker() {
  const { FaceLandmarker, FilesetResolver } =
    await import("./vision_bundle.mjs");
  return FaceLandmarker.createFromOptions(
    await FilesetResolver.forVisionTasks("./wasm"),
    {
      baseOptions: { modelAssetPath: "./face.task" },
      runningMode: "VIDEO",
      outputFaceBlendshapes: true,
      numFaces: 1,
    },
  );
}

$("open").onclick = () => $("file").click();
$("file").onchange = (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (file) openVideo(file);
};

async function openVideo(file) {
  stopMicrophone();
  stopCamera();
  const current = (session = { url: URL.createObjectURL(file) });
  $("mic").disabled = true;
  $("camera").textContent = "Close video";
  $("mode").textContent = "Loading video…";
  $("reset").textContent = "Back to demo";
  $("pause").hidden = true;
  const fail = () => {
    if (session === current)
      stopCamera(
        "Cannot play this file. Try a browser-supported video such as WebM.",
      );
  };
  try {
    const context = (current.context = new AudioContext());
    const analyser = (current.analyser = context.createAnalyser());
    analyser.fftSize = bufferSize(context.sampleRate);
    current.samples = new Float32Array(analyser.fftSize);
    context.createMediaElementSource(video).connect(analyser);
    current.output = context.createGain();
    analyser.connect(current.output).connect(context.destination);
    video.onerror = fail;
    video.muted = false;
    video.src = current.url;
    video.preload = "auto";
    await context.resume();
    if (session !== current) return;
    const tracker = await createTracker();
    if (session !== current) {
      tracker.close();
      return;
    }
    current.tracker = tracker;
    await video.play();
    if (session !== current) return;
    if (!video.videoWidth) {
      fail();
      return;
    }
    current.live = true;
    document.body.classList.add("live", "file");
    video.hidden = false;
    $("mode").textContent = "Local video";
    $("transport").hidden = false;
    $("mute").textContent = "Mute";
    $("seek").disabled = !Number.isFinite(video.duration);
    $("seek").max = video.duration;
    const update = () => {
      $("play").textContent = video.ended
        ? "Replay"
        : video.paused
          ? "Play"
          : "Pause";
    };
    video.onplay = video.onpause = video.onended = update;
    update();
    video.onseeked = () => {
      if (session !== current || video.readyState < 2) return;
      rows.length = 0;
      try {
        readFace(current);
      } catch {
        fail();
      }
    };
    rows.length = 0;
    readFace(current);
  } catch {
    fail();
  }
}
$("seek").oninput = () => {
  video.currentTime = Number($("seek").value);
};
$("play").onclick = () => {
  if (!video.paused) {
    video.pause();
    return;
  }
  const current = session;
  if (video.ended) video.currentTime = 0;
  video.play().catch(() => {
    if (session === current) stopCamera("Playback failed.");
  });
};
$("mute").onclick = () => {
  const gain = session.output.gain;
  gain.value = gain.value ? 0 : 1;
  $("mute").textContent = gain.value ? "Mute" : "Unmute";
};
