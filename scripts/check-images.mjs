// Fails when a catalog entry has no image file served by the site or no Commons source.
import { readFileSync, existsSync } from "node:fs";

const catalog = new URL("../src/data/paintings.json", import.meta.url);
const paintings = JSON.parse(readFileSync(catalog, "utf8"));

const problems = paintings.flatMap(({ id, title, imageUrl, source }) => {
  const errors = [];
  if (!/^\/paintings\/[^/]+\.webp$/.test(imageUrl || "")) errors.push(`imageUrl is not a local webp: ${imageUrl}`);
  else if (!existsSync(new URL(`../public${imageUrl}`, import.meta.url))) errors.push(`missing file public${imageUrl}`);
  if (!(source || "").startsWith("https://commons.wikimedia.org/wiki/File:")) errors.push("no Commons source");
  return errors.map((error) => `${id} ${title}: ${error}`);
});

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${paintings.length} paintings, all with a local image and a Commons source.`);
