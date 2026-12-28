import { readFileSync } from "node:fs";

const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH9sAAAAASUVORK5CYII=";

export function giftArt() {
  const local = process.env.RIVALS_TEST_GIFT_JPEG;
  return local ? {
    data: "data:image/jpeg;base64," + readFileSync(local).toString("base64"),
    alt: "Eevee with its ears perked up",
  } : {
    data: "data:image/png;base64," + pixel,
    alt: "Gift test artwork",
  };
}
