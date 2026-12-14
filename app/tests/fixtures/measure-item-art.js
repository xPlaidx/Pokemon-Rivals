// Browser-side: map source PNG alpha bounds into actual rendered CSS pixels.
export async function inspectPaintedIcon(image) {
  await image.decode();
  const { naturalWidth: w, naturalHeight: h } = image;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  let left = w, right = 0, top = h, bottom = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3]) {
        left = Math.min(left, x); right = Math.max(right, x + 1);
        top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
      }
  const rect = image.getBoundingClientRect();
  const slot = image.parentElement.getBoundingClientRect();
  const x = rect.x + (left + right) * rect.width / w / 2;
  const y = rect.y + (top + bottom) * rect.height / h / 2;
  return {
    src: image.currentSrc, y, dx: x - (slot.x + slot.width / 2), dy: y - (slot.y + slot.height / 2),
    longSide: Math.max((right - left) * rect.width / w, (bottom - top) * rect.height / h),
  };
}
