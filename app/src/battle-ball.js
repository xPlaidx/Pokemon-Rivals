// Inventory PNGs have several different canvas sizes and transparent margins.
// Crop the battle frame, then size the painted pixels, rather than the PNG.
const BALL_FRAME = "battle-visible";
const VISIBLE_SIZE = 32;
// Smaller doubles/multi sprites can still have a readable ball on a phone.
const MIN_THROW_RATIO = .84;

function visibleBallFrame(texture) {
  if (texture.has(BALL_FRAME)) return texture.get(BALL_FRAME);
  const source = texture.getSourceImage();
  const { width, height } = source;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || !width || !height) return null;
  ctx.drawImage(source, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  const originalFrame = texture.firstFrame;
  const frame = texture.add(BALL_FRAME, 0, left, top, right - left + 1, bottom - top + 1);
  texture.firstFrame = originalFrame;
  return frame;
}

export function addBattleBall(scene, x, y, key, ratio = 1) {
  const texture = scene.textures.get(key);
  const frame = visibleBallFrame(texture);
  const ball = scene.add.image(x, y, key, frame?.name);
  const target = VISIBLE_SIZE * Math.max(MIN_THROW_RATIO, ratio);
  if (!frame) return ball.setDisplaySize(target, target);
  // Preserve the ball's shape and spin about its visible center.
  return ball.setScale(target / Math.max(frame.width, frame.height));
}
