// Status tiles share their pale lettering color with the surrounding HUD fill.
// Clear only edge-connected padding, keeping enclosed lettering intact.
export function clearStatusPadding(data, width, height, tileHeight = 8) {
  const isPadding = (i) => data[i + 3] === 0 ||
    (data[i] === 255 && data[i + 1] === 255 && data[i + 2] === 222) ||
    (data[i] === 222 && data[i + 1] === 214 && data[i + 2] === 181);
  for (let top = 0; top < height; top += tileHeight) {
    const bottom = Math.min(height, top + tileHeight);
    const seen = new Set();
    const stack = [];
    for (let x = 0; x < width; x++) stack.push(top * width + x, (bottom - 1) * width + x);
    for (let y = top; y < bottom; y++) stack.push(y * width, y * width + width - 1);
    while (stack.length) {
      const pixel = stack.pop();
      if (seen.has(pixel)) continue;
      seen.add(pixel);
      const i = pixel * 4;
      if (!isPadding(i)) continue;
      data[i + 3] = 0;
      const x = pixel % width, y = Math.floor(pixel / width);
      if (x > 0) stack.push(pixel - 1);
      if (x + 1 < width) stack.push(pixel + 1);
      if (y > top) stack.push(pixel - width);
      if (y + 1 < bottom) stack.push(pixel + width);
    }
  }
}
