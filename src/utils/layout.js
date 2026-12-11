/**
 * Display size of a painting in a space: as large as fits both the width and
 * the height, in proportion, and never larger than the painting itself.
 * @param {number} width - The painting's own width
 * @param {number} height - The painting's own height
 * @param {number} maxWidth - Width of the space
 * @param {number} maxHeight - Height of the space
 * @returns {{width: number, height: number}} - Whole pixels, at least 1
 */
export function fitSize(width, height, maxWidth, maxHeight) {
  const scale = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  };
}
