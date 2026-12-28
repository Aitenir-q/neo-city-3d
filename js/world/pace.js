// Watches how long the pictures take while the visitor moves the view, and has them drawn smaller for good on a computer
// whose graphics card does not keep up. The size never changes back: a picture that is sharp only at rest looks broken.

// Pictures to judge by, or fewer of them once they have taken so many milliseconds.
const COUNT = 40, FEW = 12, ENOUGH = 2500;
// Milliseconds for one picture: what is too slow, and what is aimed at.
const SLOW = 42, GOOD = 32;

// `change` is given the new size of the picture next to the screen, never less than what `least` returns.
export function createPace(least, change) {
  let detail = 1, times = [], spent = 0;
  // `own` is the part of `time` that the page itself took: a smaller picture would not shorten that.
  return (time, own) => {
    if (detail <= least() || own > time / 2) return;
    times.push(time);
    spent += time;
    if (times.length < (spent > ENOUGH ? FEW : COUNT)) return;
    // The quicker ones tell what the card can do; the others may have waited for something that was being loaded.
    const able = times.sort((a, b) => a - b)[times.length >> 2];
    times = [];
    spent = 0;
    if (able < SLOW) return;
    detail = Math.max(least(), Math.floor(detail * Math.sqrt(GOOD / able) * 20) / 20);
    change(detail);
  };
}
