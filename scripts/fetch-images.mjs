// Downloads every painting of the catalog from Wikimedia Commons into
// public/paintings/<id>.webp and records its Commons page in `source`.
// Usage: node scripts/fetch-images.mjs [--force]   (needs `cwebp` on PATH)
// An entry without `source` is looked up by title and painter on Wikidata, then Commons.
// Set `source` by hand in src/data/paintings.json to pin or fix a match.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  COMMONS_PAGE, sleep, normalize, get, api, surname, shortTitle, preferred, findPainting,
} from "./wikimedia.mjs";

const CATALOG = new URL("../src/data/paintings.json", import.meta.url);
const OUT_DIR = new URL("../public/paintings/", import.meta.url);
const WIDTH = 960; // a standard Wikimedia thumbnail width (800 is refused)
const force = process.argv.includes("--force");

// File name from an upload.wikimedia.org URL, thumbnail or original.
function fileFromWikimediaUrl(url) {
  const match = url.match(/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/);
  return match && decodeURIComponent(match[1]);
}

async function fileFromWikidata(title, name) {
  const match = await findPainting(title, name, { props: "claims" }, (e) => e.claims.P18);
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
