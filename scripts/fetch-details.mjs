// Adds each painting's fact sheet to the catalog, from Wikidata: its item
// (`wikidata`), year, museum and Wikipedia pages, null for what is not known.
// Usage: node scripts/fetch-details.mjs [--force]
// A painting is matched once, by its image (`source`) then by title, always
// made by its painter: --force matches every painting again. Set `wikidata` by
// hand in src/data/paintings.json to pin or fix a match; null means not found.
// The fact sheets are always read again, so a run picks up Wikidata's fixes.
import { readFileSync, writeFileSync } from "node:fs";
import { LANGUAGES } from "../src/utils/catalog.js";
import {
  COMMONS_PAGE, get, entities, surname, shortTitle, creatorNames, madeBy, findPainting, museumOf, factSheet,
} from "./wikimedia.mjs";

const CATALOG = new URL("../src/data/paintings.json", import.meta.url);
const PAINTING_PROPS = { props: "claims|sitelinks", sitefilter: LANGUAGES.map((lang) => `${lang}wiki`).join("|") };
const force = process.argv.includes("--force");

// The painting's Commons file name, null before fetch:images finds one.
const fileOf = ({ source }) =>
  source ? decodeURIComponent(source.slice(COMMONS_PAGE.length)).replace(/_/g, " ") : null;
// Wikidata percent-encodes every character but letters, digits and - _ . ~
const commonsIri = (file) =>
  `<http://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  )}>`;

// The Wikidata items showing each file as their image: file name -> item ids.
async function itemsShowing(files) {
  const query = `SELECT ?item ?file WHERE { VALUES ?file { ${files.map(commonsIri).join(" ")} } ?item wdt:P18 ?file }`;
  const json = JSON.parse(
    await get("https://query.wikidata.org/sparql", [
      "-H", "Accept: application/sparql-results+json", "--data-urlencode", `query=${query}`,
    ])
  );
  const items = new Map();
  for (const { item, file } of json.results.bindings) {
    const name = decodeURIComponent(file.value.split("Special:FilePath/")[1]);
    items.set(name, [...(items.get(name) || []), item.value.split("/").pop()]);
  }
  return items;
}

// Found by title, the full one then the short one, made by the painter.
async function searchItem({ title, author }) {
  for (const t of new Set([title, shortTitle(title)])) {
    const match = await findPainting(t, surname(author), PAINTING_PROPS);
    if (match) return match;
  }
  return null;
}

const paintings = JSON.parse(readFileSync(CATALOG, "utf8"));
const items = {};

const unmatched = paintings.filter((painting) => force || painting.wikidata === undefined);
if (unmatched.length) {
  const byFile = await itemsShowing(unmatched.map(fileOf).filter(Boolean));
  Object.assign(items, await entities([...byFile.values()].flat().filter((id) => id.startsWith("Q")), PAINTING_PROPS));
  const namesOf = await creatorNames(Object.values(items));
  for (const painting of unmatched) {
    const name = surname(painting.author);
    const shown = (byFile.get(fileOf(painting)) || []).map((id) => items[id]);
    let item = shown.find((e) => e && madeBy(e, name, namesOf));
    if (!item) {
      item = await searchItem(painting);
      if (item) console.warn(`CHECK ${painting.id} ${painting.title}: found by title, ${item.id}`);
      else console.error(`FAIL  ${painting.id} ${painting.title}: no Wikidata item`);
    }
    painting.wikidata = item?.id ?? null;
    if (item) items[item.id] = item;
  }
}

const matched = paintings.map((painting) => painting.wikidata).filter(Boolean);
Object.assign(items, await entities(matched.filter((id) => !items[id]), PAINTING_PROPS));
const found = matched.map((id) => items[id]).filter((item) => item?.claims);
// Collections, then the museums some are part of (see museumOf).
const collections = await entities(found.map((item) => museumOf(item)).filter(Boolean), {
  props: "labels|claims", languages: LANGUAGES.join("|"),
});
const museums = {
  ...collections,
  ...(await entities(found.map((item) => museumOf(item, collections)).filter((id) => id && !collections[id]), {
    props: "labels", languages: LANGUAGES.join("|"),
  })),
};

for (const painting of paintings) {
  const item = items[painting.wikidata];
  if (painting.wikidata && !item?.claims) console.error(`FAIL  ${painting.id} ${painting.title}: ${painting.wikidata} not on Wikidata`);
  Object.assign(painting, factSheet(item?.claims ? item : {}, museums));
}
writeFileSync(CATALOG, JSON.stringify(paintings, null, 2) + "\n");

const missing = (key) => paintings.filter((p) => p[key] === null).length;
console.log(
  `${paintings.length} paintings: ${missing("wikidata")} without item, ${missing("year")} without year, ` +
    `${missing("museum")} without museum.`
);
