import test from "node:test";
import assert from "node:assert/strict";
import { bufferSize, measure, toCSV } from "../signals.mjs";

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

for (const rate of [44100, 48000, 96000]) {
  test("dominant second harmonic and out-of-range tones at " + rate, () => {
    const tone = (hz) =>
      Float32Array.from({ length: bufferSize(rate) }, (_, i) =>
        Math.sin((2 * Math.PI * hz * i) / rate),
      );
    for (const hz of [440, 500, 800, 1000]) {
      assert.equal(measure(tone(hz), rate).hz, null);
    }
    for (const hz of [110, 180, 220]) {
      const harmonic = tone(2 * hz);
      const mixed = tone(hz).map((x, i) => 0.2 * x + 0.8 * harmonic[i]);
      assert.equal(measure(mixed, rate).hz, hz);
    }
  });
}

test("CSV distinguishes missing readings from zero", () => {
  const csv = toCSV([[1.25, null, 0, 10, 0, null, "camera"]]);
  assert.equal(csv.split("\r\n")[1], "1.25,,0,10,0,,camera");
});
