# Special Egg artwork

Custom Rivals pixel art generated with the built-in image tool, then revised at the user’s request to remove the large ivory star. The final design keeps the navy shell, opal highlights, gold band/diamond motifs and ivory crack progression. This is custom artwork, not an original cartridge/decomp sprite.

Preview:

![Special Egg](/Users/jaredarmstrong/Documents/Codex/CodexOS/App Dev/Pokemon Rivals - Emerald Decomp/development/outputs/pokemon-rivals/public/art/special-eggs/tall-egg.png)

Production frames are in public/art/special-eggs, with four matching transparent 48x60 canvases and SHA-256 provenance. Source sheet: work/special-eggs/art/approved-sheet.png. Final prompt: work/special-eggs/art/final-prompt.txt. scripts/prepare-special-egg-art.mjs extracts alpha bounds, aligns and sizes the four cells with nearest-neighbor sampling. It does not redraw the design. Original generated references remain preserved in Codex’s generated-images folder.

Used throughout discovery, header, waiting list, incubator and hatch animation. Ordinary egg assets remain in their existing decomp asset directory.

## Final edit prompt

Edit target: the attached transparent 2-by-2 pixel-art egg sprite sheet. Make ONE specific change: remove the LARGE ivory four-point star emblem from the front center of EVERY egg, all four cells. Fill only the removed central star areas with the matching deep midnight navy shell and its existing restrained pixel shading. Preserve everything else: exactly the same egg silhouettes, scale, positions, dark navy shell, cyan and lavender opal highlight patches, the gold equatorial band and its central gold diamond, the two small gold motifs above the band, and the exact progression of thin ivory zigzag CRACK LINES in the second, third and fourth frames. Keep the cracks; remove only the large central star symbols. Do not add a replacement emblem. Keep the 2-by-2 grid layout and the genuine transparent background. Crisp stepped pixel edges; no smooth rendering, no text, no new elements.

## Verification

Browser checks passed at 320/393/852px, including explicit custom asset paths, all crack stages, incubation, hatch reveal and saved dismissal. All four PNGs retain transparency. No gameplay mechanics changed and no build or publication was performed.
