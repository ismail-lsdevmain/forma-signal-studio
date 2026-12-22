import { bufferSize, measure } from "./signals.mjs";

const button = document.getElementById("mic");
const error = document.getElementById("mic-error");
const panel = document.getElementById("audio-panel");
const pitch = document.getElementById("pitch");
const level = document.getElementById("level");
const meter = document.getElementById("meter");
let session;
export let reading = null;

export function stopMicrophone(message = "") {
  const previous = session;
  session = null;
  reading = null;
  if (previous) {
    clearInterval(previous.timer);
    previous.stream?.getTracks().forEach((track) => track.stop());
    previous.source?.disconnect();
    previous.analyser?.disconnect();
    previous.context?.close();
  }
  document.body.classList.remove("listening");
  if (!document.body.classList.contains("live")) {
    document.getElementById("reset").textContent = "↻　Restart demo";
  }
  panel.hidden = true;
  pitch.textContent = level.textContent = "—";
  meter.value = 0;
  button.textContent = "Start microphone";
  error.textContent = message;
  if (previous?.analyser) button.dispatchEvent(new Event("inputchange"));
}

async function start() {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    stopMicrophone(
      "Microphone access needs a supported browser on HTTPS or localhost.",
    );
    return;
  }
  const current = {};
  session = current;
  button.textContent = "Cancel microphone";
  error.textContent = "";
  try {
    const context = (current.context = new AudioContext());
    await context.resume();
    if (session !== current) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
      },
      video: false,
    });
    if (session !== current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    current.stream = stream;
    stream.getAudioTracks()[0].onended = () => {
      if (session === current) stopMicrophone("Microphone disconnected.");
    };
    const analyser = (current.analyser = context.createAnalyser());
    analyser.fftSize = bufferSize(context.sampleRate);
    const samples = new Float32Array(analyser.fftSize);
    current.source = context.createMediaStreamSource(stream);
    // Leave the speaker output disconnected to avoid feedback.
    current.source.connect(analyser);
    current.timer = setInterval(() => {
      if (context.state !== "running") samples.fill(0);
      else analyser.getFloatTimeDomainData(samples);
      const { hz, rms } = measure(samples, context.sampleRate);
      reading = { hz, rms };
      pitch.textContent = hz === null ? "—" : hz + " Hz";
      level.textContent = rms.toFixed(3);
      meter.value = rms;
    }, 100);
    button.textContent = "Stop microphone";
    document.body.classList.add("listening");
    document.getElementById("reset").textContent = "Back to demo";
    panel.hidden = false;
    reading = { hz: null, rms: null };
    button.dispatchEvent(new Event("inputchange"));
  } catch (e) {
    if (session !== current) return;
    stopMicrophone(
      e.name === "NotAllowedError"
        ? "Microphone permission denied. Check site permissions and retry."
        : "Microphone unavailable. Check your input device and retry.",
    );
  }
}
button.onclick = () => (session ? stopMicrophone() : start());
window.addEventListener("pagehide", () => stopMicrophone());
