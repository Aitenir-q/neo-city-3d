// Long work is written as a generator that yields between its pieces. It is then either done at once or spread over
// several frames, so that the picture keeps moving meanwhile.
const SLICE = 8;

export function finish(steps) {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

// `between` is awaited after every portion.
export async function spread(steps, between = () => new Promise(requestAnimationFrame)) {
  for (;;) {
    const from = performance.now();
    while (performance.now() - from < SLICE) {
      const { done, value } = steps.next();
      if (done) return value;
    }
    await between();
  }
}
