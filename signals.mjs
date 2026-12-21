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
  for (let lag = 1; lag <= maxLag + 1; lag++) {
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
      const hz = Math.round(rate / (lag - 1 + offset));
      return hz >= 70 && hz <= 420 ? hz : null;
    }
    left = center;
    center = right;
  }
  return null;
}

export function measure(samples, rate) {
  const rms = Math.sqrt(
    samples.reduce((sum, x) => sum + x * x, 0) / samples.length,
  );
  return { rms, hz: rms > 0.008 ? pitch(samples, rate) : null };
}
