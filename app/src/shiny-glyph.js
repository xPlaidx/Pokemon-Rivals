// The Shiny glyph the app uses everywhere (ShinyMark in art.jsx): three four-point sparkles, a large one at the lower left, a medium
// one at the top right and a small one at the lower right, in a 24 x 24 box. The battle HP boxes draw the same shapes.
export const SPARKLE = "M12 0C12.9 7.3 16.7 11.1 24 12C16.7 12.9 12.9 16.7 12 24C11.1 16.7 7.3 12.9 0 12C7.3 11.1 11.1 7.3 12 0Z";
export const SHINY_COLOR = "#f5c542";
// [x, y, scale] of each sparkle in the 24-unit box.
export const SHINY_SPARKLES = [
  [0, 6, 0.66],
  [14, 0, 0.42],
  [16.5, 15.5, 0.3],
];
