import test from "node:test";
import assert from "node:assert/strict";
import { bufferSize, measure } from "../signals.mjs";

for (const rate of [44100, 48000, 96000]) {
  test("pitch and RMS at " + rate + " Hz", () => {
    const samples = Float32Array.from(
      { length: bufferSize(rate) },
      (_, i) => 0.5 * Math.sin((2 * Math.PI * 220 * i) / rate),
    );
    const { hz, rms } = measure(samples, rate);
    assert.equal(hz, 220);
    assert.ok(Math.abs(rms - 0.5 / Math.sqrt(2)) < 0.005);
    assert.equal(
      measure(
        samples.map((x) => x / 100),
        rate,
      ).hz,
      null,
    );
    assert.deepEqual(measure(samples.fill(0), rate), { hz: null, rms: 0 });
  });
}
