// Compare the same length of audio at every lag, including at 96 kHz.
export function bufferSize(rate) {
  return 2 ** Math.ceil(Math.log2(rate * 0.04));
}

export function pitch(samples, rate) {
  const maxLag = Math.ceil(rate / 70);
  const width = samples.length - maxLag - 1;
  if (width < 1) return null;

  // Find the first strong local maximum of normalized autocorrelation.
  // Check short periods too. Skipping the first peak of a 440 Hz tone
  // would make its second peak look like a 220 Hz fundamental.
  let left = Infinity,
    center = Infinity;
  let first;
  for (let lag = 1; lag <= maxLag + 1; lag++) {
    if (first && lag > first.period * 2.05 + 2) break;
    let cross = 0,
      energy = 0;
    for (let j = 0; j < width; j++) {
      const x = samples[j],
        y = samples[j + lag];
      cross += 2 * x * y;
      energy += x * x + y * y;
    }
    const right = energy ? cross / energy : 0;
    if (center > 0.8 && center > left && center >= right) {
      // Fit a parabola through the peak to estimate a fractional period.
      const offset = (left - right) / (2 * (left - 2 * center + right));
      const period = lag - 1 + offset;
      const hz = Math.round(rate / period);
      const value = hz >= 70 && hz <= 420 ? hz : null;
      // A loud second harmonic can create a peak at half the period.
      // Only switch if the full cycle matches substantially better.
      if (!first) {
        if (center >= 0.93) return value;
        first = { period, value, score: center };
      } else if (
        Math.abs(period / first.period - 2) < 0.05 &&
        center > first.score + 0.07
      ) {
        return value;
      }
    }
    left = center;
    center = right;
  }
  return first?.value ?? null;
}

export function measure(samples, rate) {
  const rms = Math.sqrt(
    samples.reduce((sum, x) => sum + x * x, 0) / samples.length,
  );
  return { rms, hz: rms > 0.008 ? pitch(samples, rate) : null };
}

export function toCSV(rows) {
  const header = "seconds,pitch_hz,brow_pct,eye_closure_pct,jaw_pct,rms,source";
  const lines = rows.map((row) =>
    row
      .map((value, i) =>
        i === 6
          ? value
          : Number.isFinite(value)
            ? Number(value.toFixed(5))
            : "",
      )
      .join(","),
  );
  return [header, ...lines, ""].join("\r\n");
}
