// What the catalog scripts share: polite requests to Wikimedia, finding a
// painting on Wikidata by title and painter, reading its fact sheet.
import { spawnSync } from "node:child_process";
import { normalizeString } from "../src/utils/stringHelpers.js";
import { LANGUAGES } from "../src/utils/catalog.js";

export const COMMONS_PAGE = "https://commons.wikimedia.org/wiki/File:";
const UA = "facettes-catalog/1.0 (node)";
const STOPWORDS = new Set(["le", "la", "l", "de", "du", "d", "van", "der", "von", "vieux", "aine", "jeune"]);
// Creator qualifiers meaning the painter did not paint it: after, workshop of, school of.
const NOT_BY = ["P1877", "P1774", "P1780"];
const BATCH = 50; // most ids wbgetentities takes at once

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// The game's normalizeString, plus punctuation stripped for title matching.
export const normalize = (text) => normalizeString(text).replace(/[^a-z0-9]+/g, " ").trim();

// curl rather than fetch: it honours HTTP(S)_PROXY. Wikimedia answers bursts
// with 429, so wait and retry. `curlArgs` adds headers or a POST body.
export async function get(url, curlArgs = []) {
  for (let attempt = 1; ; attempt++) {
    const curl = spawnSync("curl", ["-sSL", "-A", UA, "-w", "%{stderr}%{http_code}", ...curlArgs, url], {
      maxBuffer: 1 << 28,
    });
    if (curl.error) throw new Error(`curl: ${curl.error.message}`);
    const status = Number(curl.stderr.toString().slice(-3));
    if (status === 200) return curl.stdout;
    if (attempt === 6 || (status !== 0 && status !== 429 && status < 500)) throw new Error(`HTTP ${status} ${url}`);
    await sleep(attempt * 30000);
  }
}

export async function api(host, params) {
  const query = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  for (let attempt = 1; ; attempt++) {
    await sleep(2000); // stay under Wikimedia rate limits
    const json = JSON.parse(await get(`https://${host}/w/api.php?${query}`));
    if (!json.error) return json;
    if (attempt === 6 || !/busy|ratelimit/.test(json.error.code)) throw new Error(`${host}: ${json.error.info}`);
    await sleep(attempt * 30000);
  }
}

// Wikidata entities by id, fetched 50 at a time. Ids may repeat.
export async function entities(ids, params) {
  const unique = [...new Set(ids)];
  const found = {};
  for (let at = 0; at < unique.length; at += BATCH) {
    const batch = unique.slice(at, at + BATCH).join("|");
    Object.assign(found, (await api("www.wikidata.org", { action: "wbgetentities", ids: batch, ...params })).entities);
  }
  return found;
}

// Last meaningful word of the painter's name, usually the surname.
export const surname = (author) =>
  normalize(author).split(" ").filter((w) => !STOPWORDS.has(w)).pop() || normalize(author);

// Title without its alternative names or subtitle: "Atala au tombeau dit aussi ..." -> "Atala au tombeau".
export const shortTitle = (title) => title.split(/\s(?:dit|dite|ou)\s|[:;,(]/)[0].trim();

// Statements not deprecated, the preferred ones first.
const byRank = (claims = []) =>
  claims.filter((c) => c.rank !== "deprecated").sort((a, b) => (b.rank === "preferred") - (a.rank === "preferred"));
// The value of the statement Wikidata ranks first.
export const preferred = (claims) => byRank(claims)[0]?.mainsnak.datavalue?.value;

// The item ids a property's statements point to.
const ids = (claims = []) => claims.map((c) => c.mainsnak.datavalue?.value.id).filter(Boolean);

// Creators fetched so far in this run, by id: a painter is fetched once.
const creators = {};

// Every name of each creator of `paintings`, normalized: id -> "claude monet monet ...".
export async function creatorNames(paintings) {
  const missing = paintings.flatMap((e) => ids(e.claims?.P170)).filter((id) => !(id in creators));
  Object.assign(creators, await entities(missing, { props: "labels|aliases", languages: LANGUAGES.join("|") }));
  return (id) => {
    const c = creators[id];
    if (!c) return "";
    return normalize([...Object.values(c.labels || {}), ...Object.values(c.aliases || {}).flat()].map((l) => l.value).join(" "));
  };
}

// Painted by the painter whose surname is `name`, not after them nor by their workshop.
export const madeBy = (painting, name, namesOf) =>
  (painting.claims?.P170 || []).some(
    (c) => !NOT_BY.some((q) => c.qualifiers?.[q]) && ` ${namesOf(c.mainsnak.datavalue?.value.id)} `.includes(` ${name} `)
  );

// Wikidata paintings matching a title and a painter's surname, best match first.
export async function searchPaintings(title, name) {
  const { query } = await api("www.wikidata.org", {
    action: "query", list: "search", srsearch: `${title} ${name} haswbstatement:P31=Q3305213`, srlimit: "10",
  });
  return query.search.map((hit) => hit.title);
}

// The Wikidata painting found by title, made by the painter whose surname is
// `name`; `params` adds props to fetch, `keep` filters the candidates.
export async function findPainting(title, name, params, keep = () => true) {
  const hits = await searchPaintings(title, name);
  const found = await entities(hits, params);
  const candidates = hits.map((id) => found[id]).filter((e) => e?.claims && keep(e));
  const namesOf = await creatorNames(candidates);
  return candidates.find((e) => madeBy(e, name, namesOf)) ?? null;
}

// Instance of a collection or a museum department (collection, art collection,
// museum collection, Louvre department): a part of a museum, not one.
const PART_OF_MUSEUM = ["Q2668072", "Q7328910", "Q27699276", "Q11681271"];

/**
 * The museum that holds the painting today: its collection with no end date,
 * preferred first; a museum's department or collection gives way to the
 * museum it is part of ("département des peintures" -> "musée du Louvre").
 * @param {Object} painting - Its Wikidata entity
 * @param {Object} [collections] - Collection entities with claims, by id
 * @returns {?string} - The museum's item id
 */
export function museumOf(painting, collections = {}) {
  const held = byRank((painting.claims?.P195 || []).filter((c) => !c.qualifiers?.P582))[0];
  const id = held?.mainsnak.datavalue?.value.id ?? null;
  const claims = collections[id]?.claims;
  const isPart = ids(claims?.P31).some((type) => PART_OF_MUSEUM.includes(type));
  return (isPart && preferred(claims.P361)?.id) || id;
}

// The year it was painted: a date known to the year at least, else the
// earliest date of a range ("1503-1519" gives 1503); null when only the
// decade or century is known.
const yearOf = (painting) => {
  const statements = byRank(painting.claims?.P571);
  const dates = [
    ...statements.map((c) => c.mainsnak.datavalue?.value),
    ...statements.map((c) => c.qualifiers?.P1319?.[0]?.datavalue?.value),
  ];
  const date = dates.find((d) => d?.precision >= 9);
  return date ? Number(date.time.match(/^([+-]\d+)-/)[1]) : null;
};

const label = (entity, lang) => entity?.labels?.[lang]?.value ?? null;

/**
 * A painting's fact sheet, null for what Wikidata does not know.
 * @param {Object} painting - Its Wikidata entity, with claims and sitelinks
 * @param {Object} museums - Collection entities with claims and labels, and
 *   the museums they are part of with labels, by id
 * @returns {{year: ?number, museum: ?Object, wikipedia: Object}} - museum and
 *   wikipedia per language; a museum name missing in a language takes another's
 */
export function factSheet(painting, museums) {
  const museum = museums[museumOf(painting, museums)];
  const anyName = LANGUAGES.map((lang) => label(museum, lang)).find(Boolean);
  const pageOf = (lang) => {
    const page = painting.sitelinks?.[`${lang}wiki`]?.title;
    return page ? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}` : null;
  };
  return {
    year: yearOf(painting),
    museum: anyName ? Object.fromEntries(LANGUAGES.map((lang) => [lang, label(museum, lang) ?? anyName])) : null,
    wikipedia: Object.fromEntries(LANGUAGES.map((lang) => [lang, pageOf(lang)])),
  };
}
