// Fit the visible pixels of a square RGBA thumbnail into the same square.
export function artworkFrame(pixels, size) {
  let left = size, top = size, right = -1, bottom = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (pixels[(y * size + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return null;
  const width = right - left + 1;
  const height = bottom - top + 1;
  const scale = size / Math.max(width, height);
  return {
    scale,
    x: (size - width * scale) / 2 - left * scale,
    y: (size - height * scale) / 2 - top * scale,
  };
}
