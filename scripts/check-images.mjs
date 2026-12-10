// Fails when the catalog has a problem (see catalogProblems): missing image or source,
// duplicate title, painter spelled two ways...
import { readFileSync, existsSync } from "node:fs";
import { catalogProblems } from "../src/utils/catalog.js";

const root = new URL("../", import.meta.url);
const paintings = JSON.parse(readFileSync(new URL("src/data/paintings.json", root), "utf8"));
const problems = catalogProblems(paintings, (path) => existsSync(new URL(path, root)));

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${paintings.length} paintings, catalog clean.`);
