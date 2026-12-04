// Store small raster attachments once per campaign. Never accept markup or external URLs.
const MAX_BYTES = 192 * 1024;
const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function rasterSize(bytes, type) {
  if (type === "png") {
    if (bytes.length < 45 || !bytes.subarray(0, 8).equals(PNG) ||
        bytes.readUInt32BE(8) !== 13 || bytes.toString("ascii", 12, 16) !== "IHDR" ||
        bytes.toString("ascii", bytes.length - 8, bytes.length - 4) !== "IEND") return [];
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (bytes.length < 12 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return [];
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset++] !== 0xff) return [];
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length) return [];
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return [];
    if (SOF.has(marker)) return length >= 8 ? [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)] : [];
    offset += length;
  }
  return [];
}

export function parseGiftImage(input) {
  if (input === undefined || input === null) return null;
  if (typeof input?.data !== "string" || input.data.length > Math.ceil(MAX_BYTES / 3) * 4 + 32) {
    throw Error("Choose a JPEG or PNG under 192 KB.");
  }
  const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(input.data);
  const bytes = match && Buffer.from(match[2], "base64");
  if (!bytes || bytes.length > MAX_BYTES || bytes.toString("base64") !== match[2]) throw Error("Choose a valid JPEG or PNG under 192 KB.");
  const [width, height] = rasterSize(bytes, match[1]);
  if (!width || !height || width > 1600 || height > 1600) throw Error("Choose a valid image with each side at most 1,600 pixels.");
  const alt = typeof input.alt === "string" ? input.alt.trim() : "";
  if (alt.length > 120) throw Error("Use at most 120 characters to describe the image.");
  return { data: input.data, alt: alt || "Gift artwork" };
}
