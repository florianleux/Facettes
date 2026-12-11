import { normalizeString } from "./stringHelpers.js";
import { checkAnswer } from "./rules.js";

// The names a player can type for a painting; broken entries are reported elsewhere.
export const acceptedTitles = ({ title, alternativeTitles }) =>
  [title, ...(Array.isArray(alternativeTitles) ? alternativeTitles : [])].filter(
    (name) => typeof name === "string" && name.trim()
  );

// The other painting whose title, official or alternative, `name` would accept.
const paintingAcceptedBy = (name, id, paintings) =>
  paintings.find(
    (painting) =>
      painting.id !== id &&
      acceptedTitles(painting).some((other) => checkAnswer(other, name) === "SUCCESS")
  );

// Case, accents, spaces and punctuation aside: "Jan Van Eyck" and "Jan van Eyck" are one painter.
const key = (text) => normalizeString(text).replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Checks every catalog entry: local image, Commons source, popularity (difficulty
 * pools are the most popular paintings), unique title, one spelling per painter,
 * alternative titles (optional) as a list of titles, none accepting another
 * painting's title or alternative title.
 * @param {Array<Object>} paintings - The catalog
 * @param {function} imageExists - Tells whether a public/ path exists
 * @returns {Array<string>} - One line per problem, empty for a clean catalog
 */
export function catalogProblems(paintings, imageExists) {
  const titles = new Map();
  const authors = new Map();

  return paintings.flatMap(({ id, title, alternativeTitles = [], author, popularity, imageUrl, source }) => {
    const errors = [];
    if (!/^\/paintings\/[^/]+\.webp$/.test(imageUrl || "")) errors.push(`imageUrl is not a local webp: ${imageUrl}`);
    else if (!imageExists(`public${imageUrl}`)) errors.push(`missing file public${imageUrl}`);
    if (!(source || "").startsWith("https://commons.wikimedia.org/wiki/File:")) errors.push("no Commons source");
    if (!Number.isFinite(popularity)) errors.push("no popularity");
    if (!Array.isArray(alternativeTitles) || alternativeTitles.some((name) => typeof name !== "string" || !name.trim())) {
      errors.push("alternative titles are not a list of titles");
    } else {
      for (const name of alternativeTitles) {
        const other = paintingAcceptedBy(name, id, paintings);
        if (other) errors.push(`alternative title ${name} accepts ${other.id} ${other.title}`);
      }
    }

    if (!title) errors.push("no title");
    else {
      const twin = titles.get(key(title));
      if (twin) errors.push(`same title as ${twin.id} ${twin.title}`);
      else titles.set(key(title), { id, title });
    }

    if (!author) errors.push("no painter");
    else {
      const spelling = authors.get(key(author));
      if (spelling === undefined) authors.set(key(author), author);
      else if (spelling !== author) errors.push(`painter spelled ${author}, elsewhere ${spelling}`);
    }

    return errors.map((error) => `${id} ${title}: ${error}`);
  });
}
