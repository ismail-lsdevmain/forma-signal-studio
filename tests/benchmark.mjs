import { bufferSize, measure } from "../signals.mjs";

const rate = 48000;
for (const hz of [80, 220, 440]) {
  const samples = Float32Array.from(
    { length: bufferSize(rate) },
    (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / rate),
  );
  for (let i = 0; i < 50; i++) measure(samples, rate);
  const times = Array.from({ length: 500 }, () => {
    const start = performance.now();
    const result = measure(samples, rate);
    const elapsed = performance.now() - start;
    if (result.hz !== (hz > 420 ? null : hz)) throw Error("Unexpected pitch");
    return elapsed;
  }).sort((a, b) => a - b);
  console.log(hz, "Hz median / p95 (ms)", times[249].toFixed(3), times[474].toFixed(3));
}
