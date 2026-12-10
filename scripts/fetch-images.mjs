// Downloads every painting of the catalog from Wikimedia Commons into
// public/paintings/<id>.webp and records its Commons page in `source`.
// Usage: node scripts/fetch-images.mjs [--force]   (needs `cwebp` on PATH)
// An entry without `source` is looked up by title and painter on Wikidata, then Commons.
// Set `source` by hand in src/data/paintings.json to pin or fix a match.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CATALOG = new URL("../src/data/paintings.json", import.meta.url);
const OUT_DIR = new URL("../public/paintings/", import.meta.url);
const COMMONS_PAGE = "https://commons.wikimedia.org/wiki/File:";
const WIDTH = 960; // a standard Wikimedia thumbnail width (800 is refused)
const UA = "painting-image-fetcher/1.0 (node)";
const STOPWORDS = new Set(["le", "la", "l", "de", "du", "d", "van", "der", "von", "vieux", "aine", "jeune"]);
// Creator qualifiers meaning the painter did not paint it: after, workshop of, school of.
const NOT_BY = ["P1877", "P1774", "P1780"];
const force = process.argv.includes("--force");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Same as normalizeString in src/utils/stringHelpers.js (not imported: Node would warn on that bundler-only module).
const normalize = (text) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// curl rather than fetch: it honours HTTP(S)_PROXY. Wikimedia answers bursts
// with 429, so wait and retry.
async function get(url) {
  for (let attempt = 1; ; attempt++) {
    const curl = spawnSync("curl", ["-sSL", "-A", UA, "-w", "%{stderr}%{http_code}", url], { maxBuffer: 1 << 28 });
    if (curl.error) throw new Error(`curl: ${curl.error.message}`);
    const status = Number(curl.stderr.toString().slice(-3));
    if (status === 200) return curl.stdout;
    if (attempt === 6 || (status !== 0 && status !== 429 && status < 500)) throw new Error(`HTTP ${status} ${url}`);
    await sleep(attempt * 30000);
  }
}

async function api(host, params) {
  const query = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  for (let attempt = 1; ; attempt++) {
    await sleep(2000); // stay under Wikimedia rate limits
    const json = JSON.parse(await get(`https://${host}/w/api.php?${query}`));
    if (!json.error) return json;
    if (attempt === 6 || !/busy|ratelimit/.test(json.error.code)) throw new Error(`${host}: ${json.error.info}`);
    await sleep(attempt * 30000);
  }
}

// Last meaningful word of the painter's name, usually the surname.
const surname = (author) => normalize(author).split(" ").filter((w) => !STOPWORDS.has(w)).pop() || normalize(author);

// File name from an upload.wikimedia.org URL, thumbnail or original.
function fileFromWikimediaUrl(url) {
  const match = url.match(/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/);
  return match && decodeURIComponent(match[1]);
}

const preferred = (claims = []) => (claims.find((c) => c.rank === "preferred") || claims[0])?.mainsnak.datavalue?.value;

// Title without its alternative names or subtitle: "Atala au tombeau dit aussi ..." -> "Atala au tombeau".
const shortTitle = (title) => title.split(/\s(?:dit|dite|ou)\s|[:;,(]/)[0].trim();

async function fileFromWikidata(title, name) {
  const { query } = await api("www.wikidata.org", {
    action: "query", list: "search", srsearch: `${title} ${name} haswbstatement:P31=Q3305213`, srlimit: "10",
  });
  const ids = query.search.map((hit) => hit.title);
  if (!ids.length) return null;
  const { entities } = await api("www.wikidata.org", { action: "wbgetentities", ids: ids.join("|"), props: "claims" });
  const candidates = ids.map((id) => entities[id]).filter((e) => e.claims?.P18 && e.claims?.P170);
  const creatorIds = [
    ...new Set(candidates.flatMap((e) => e.claims.P170.map((c) => c.mainsnak.datavalue?.value.id)).filter(Boolean)),
  ];
  if (!creatorIds.length) return null;
  const creators = await api("www.wikidata.org", {
    action: "wbgetentities", ids: creatorIds.slice(0, 50).join("|"), props: "labels|aliases", languages: "fr|en",
  });
  const names = (id) => {
    const c = creators.entities[id];
    if (!c) return "";
    return normalize([...Object.values(c.labels || {}), ...Object.values(c.aliases || {}).flat()].map((l) => l.value).join(" "));
  };
  const match = candidates.find((e) =>
    e.claims.P170.some(
      (c) => !NOT_BY.some((q) => c.qualifiers?.[q]) && ` ${names(c.mainsnak.datavalue?.value.id)} `.includes(` ${name} `)
    )
  );
  return match ? preferred(match.claims.P18) : null;
}

// Fallback: Commons file search, keeping the first file whose name carries the painter's name.
// Less reliable than Wikidata, so its matches are flagged for a manual check.
async function fileFromCommons(title, name) {
  const { query } = await api("commons.wikimedia.org", {
    action: "query", list: "search", srnamespace: "6", srsearch: `${title} ${name} filetype:bitmap`, srlimit: "10",
  });
  const hit = query.search.find((h) => ` ${normalize(h.title)} `.includes(` ${name} `));
  if (hit) console.warn(`CHECK ${title}: Commons search picked ${hit.title}`);
  return hit ? hit.title.replace(/^File:/, "") : null;
}

async function findFile({ title, author }) {
  const name = surname(author);
  const titles = [...new Set([title, shortTitle(title)])];
  for (const t of titles) {
    const file = await fileFromWikidata(t, name);
    if (file) return file;
  }
  for (const t of titles) {
    const file = await fileFromCommons(t, name);
    if (file) return file;
  }
  return null;
}

async function download(file, dest) {
  const { query } = await api("commons.wikimedia.org", {
    action: "query", titles: `File:${file}`, prop: "imageinfo", iiprop: "url", iiurlwidth: String(WIDTH),
  });
  const info = query.pages[0].imageinfo?.[0];
  if (!info) throw new Error(`no image info for ${file}`);
  const tmp = join(tmpdir(), `painting-${process.pid}`);
  writeFileSync(tmp, await get(info.thumburl || info.url));
  try {
    execFileSync("cwebp", ["-quiet", "-q", "75", tmp, "-o", fileURLToPath(dest)]);
  } finally {
    rmSync(tmp);
  }
}

const paintings = JSON.parse(readFileSync(CATALOG, "utf8"));
mkdirSync(OUT_DIR, { recursive: true });
const failed = [];

for (const painting of paintings) {
  const label = `${painting.id} ${painting.title} (${painting.author})`;
  try {
    if (!painting.source) {
      const file = fileFromWikimediaUrl(painting.imageUrl || "") || (await findFile(painting));
      if (!file) throw new Error("not found on Wikidata nor Commons");
      painting.source = COMMONS_PAGE + file.replace(/ /g, "_");
    }
    const dest = new URL(`${painting.id}.webp`, OUT_DIR);
    if (force || !existsSync(dest)) {
      await download(painting.source.slice(COMMONS_PAGE.length), dest);
      await sleep(2000);
    }
    painting.imageUrl = `/paintings/${painting.id}.webp`;
    console.log(`ok   ${label} <- ${painting.source}`);
  } catch (error) {
    failed.push(label);
    console.error(`FAIL ${label}: ${error.message}`);
  }
  writeFileSync(CATALOG, JSON.stringify(paintings, null, 2) + "\n");
}

if (failed.length) {
  console.error(`\n${failed.length} painting(s) without image:\n${failed.join("\n")}`);
  process.exitCode = 1;
}
