// The three-way field's backdrop. Every battle backdrop (Emerald's, and the Johto and Sinnoh ones) is a 240 x 112 picture of the
// field with its own foe platform baked in at the upper right and yours half out of frame at the lower left. A three-way battle
// needs three platforms, so this takes the two baked ones out and returns the foe platform's own art, cut out with transparent
// corners, to draw under each Pokémon.
//  - The foe platform's box is repainted from the column just left of it (its backdrop's stripes and gradients run sideways).
//  - Yours is mostly out of frame at the bottom, so everything under the foe platform's box is repainted from the rows above it.

export const SOURCE = { width: 240, height: 112 };
// The part of the picture the field shows (the field is wider than it is tall, so the sides are trimmed a little).
export const CROP = { x: 20, width: 200 };
// Where the foe platform is baked in. Emerald's backdrops hold it at y 48-79; the Johto and Sinnoh ones sit two rows lower.
const FOE = { x: 113, width: 126 };
export const platformBox = (gen4) => ({ ...FOE, y: gen4 ? 50 : 48, height: gen4 ? 34 : 32 });
const PATCH = { x0: 108, x1: 240, y0: 40, y1: 82, from: 104 }; // repainted, with room to spare around the platform
const BOTTOM = 82; // from here down the picture is repainted (it holds your baked platform)
const TILE = 20; // Emerald's backdrop has one-pixel stripes four rows apart: copy a multiple of four rows so they stay in step

const at = (w, x, y) => (y * w + x) * 4;

// `rgba` is the 240 x 112 picture's pixels, `gen4` says it is a Johto or Sinnoh one. Returns the repainted picture and the
// platform cut-out (an ellipse of the box, transparent outside it).
export function analyzeBackdrop(rgba, gen4 = false, width = SOURCE.width, height = SOURCE.height) {
  const clean = new Uint8ClampedArray(rgba);
  const copy = (fromX, fromY, toX, toY) => {
    const a = at(width, fromX, fromY),
      b = at(width, toX, toY);
    for (let c = 0; c < 4; c++) clean[b + c] = clean[a + c];
  };
  for (let y = PATCH.y0; y < PATCH.y1; y++) for (let x = PATCH.x0; x < Math.min(PATCH.x1, width); x++) copy(PATCH.from, y, x, y);
  for (let y = BOTTOM; y < height; y++) {
    const source = gen4 ? BOTTOM - 1 : BOTTOM - TILE + ((y - BOTTOM) % TILE);
    for (let x = 0; x < width; x++) copy(x, source, x, y);
  }
  const box = platformBox(gen4),
    data = new Uint8ClampedArray(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++)
    for (let x = 0; x < box.width; x++) {
      const nx = (x + 0.5 - box.width / 2) / (box.width / 2),
        ny = (y + 0.5 - box.height / 2) / (box.height / 2);
      if (nx * nx + ny * ny > 1.03) continue;
      const from = at(width, box.x + x, box.y + y),
        to = (y * box.width + x) * 4;
      for (let c = 0; c < 3; c++) data[to + c] = rgba[from + c];
      data[to + 3] = 255;
    }
  return { clean, platform: { width: box.width, height: box.height, data } };
}

// In the browser: `image` is the backdrop picture, and the result is two canvases for Phaser to use as textures.
export function buildBackdrop(image, gen4 = false) {
  const full = document.createElement("canvas");
  full.width = SOURCE.width;
  full.height = SOURCE.height;
  const ctx = full.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, SOURCE.width, SOURCE.height, 0, 0, SOURCE.width, SOURCE.height);
  const { clean, platform } = analyzeBackdrop(ctx.getImageData(0, 0, SOURCE.width, SOURCE.height).data, gen4);
  ctx.putImageData(new ImageData(clean, SOURCE.width, SOURCE.height), 0, 0);
  const backdrop = document.createElement("canvas");
  backdrop.width = CROP.width;
  backdrop.height = SOURCE.height;
  backdrop.getContext("2d").drawImage(full, CROP.x, 0, CROP.width, SOURCE.height, 0, 0, CROP.width, SOURCE.height);
  const stage = document.createElement("canvas");
  stage.width = platform.width;
  stage.height = platform.height;
  stage.getContext("2d").putImageData(new ImageData(platform.data, platform.width, platform.height), 0, 0);
  return { backdrop, platform: stage };
}
