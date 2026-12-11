import { test } from "vitest";
import assert from "node:assert/strict";
import { museumOf, factSheet } from "./wikimedia.mjs";

// Statements as Wikidata's wbgetentities returns them.
const statement = (value, { rank = "normal", qualifiers } = {}) => ({
  rank,
  mainsnak: { datavalue: { value } },
  ...(qualifiers && { qualifiers }),
});
const inception = (time, precision, rank) => statement({ time, precision }, { rank });
const collection = (id, options) => statement({ id }, options);
const labels = (fr, en) => ({ labels: { ...(fr && { fr: { value: fr } }), ...(en && { en: { value: en } }) } });

const pearl = {
  claims: {
    P571: [inception("+1665-01-01T00:00:00Z", 9)],
    P195: [collection("Q221092")],
  },
  sitelinks: {
    frwiki: { title: "La Jeune Fille à la perle" },
    enwiki: { title: "Girl with a Pearl Earring" },
  },
};

test("a painting's year, museum and Wikipedia pages, per language", () => {
  assert.deepEqual(factSheet(pearl, { Q221092: labels("Mauritshuis", "Mauritshuis") }), {
    year: 1665,
    museum: { fr: "Mauritshuis", en: "Mauritshuis" },
    wikipedia: {
      fr: "https://fr.wikipedia.org/wiki/La_Jeune_Fille_%C3%A0_la_perle",
      en: "https://en.wikipedia.org/wiki/Girl_with_a_Pearl_Earring",
    },
  });
});

test("what Wikidata does not know is null", () => {
  assert.deepEqual(factSheet({ claims: {}, sitelinks: { enwiki: { title: "Olympia (Manet)" } } }, {}), {
    year: null,
    museum: null,
    wikipedia: { fr: null, en: "https://en.wikipedia.org/wiki/Olympia_(Manet)" },
  });
});

test("a date known only to the decade or century gives no year", () => {
  const decade = { claims: { P571: [inception("+1660-01-01T00:00:00Z", 8)] } };
  assert.equal(factSheet(decade, {}).year, null);
});

test("the preferred date wins over the others", () => {
  const dated = {
    claims: { P571: [inception("+1503-01-01T00:00:00Z", 9), inception("+1506-01-01T00:00:00Z", 9, "preferred")] },
  };
  assert.equal(factSheet(dated, {}).year, 1506);
});

test("a date known to the year wins over a vaguer preferred one", () => {
  const dated = {
    claims: { P571: [inception("+1850-00-00T00:00:00Z", 8, "preferred"), inception("+1855-01-01T00:00:00Z", 9)] },
  };
  assert.equal(factSheet(dated, {}).year, 1855);
});

test("a painting dated by a range of years gets the year it was begun", () => {
  const range = (time) => [{ datavalue: { value: { time, precision: 9 } } }];
  const monaLisa = {
    claims: {
      P571: [
        statement(
          { time: "+1503-00-00T00:00:00Z", precision: 8 },
          { qualifiers: { P1319: range("+1503-00-00T00:00:00Z"), P1326: range("+1519-00-00T00:00:00Z") } }
        ),
      ],
    },
  };
  assert.equal(factSheet(monaLisa, {}).year, 1503);
});

test("a museum's department or collection gives way to the museum", () => {
  const louvrePainting = { claims: { P195: [collection("Q3044768")] } };
  const museums = {
    // "département des peintures du musée du Louvre": a department, part of the Louvre
    Q3044768: { ...labels("département des peintures", "Department of Paintings"), claims: { P31: [statement({ id: "Q11681271" })], P361: [statement({ id: "Q19675" })] } },
    Q19675: labels("musée du Louvre", "Louvre Museum"),
  };
  assert.equal(museumOf(louvrePainting, museums), "Q19675");
  assert.deepEqual(factSheet(louvrePainting, museums).museum, { fr: "musée du Louvre", en: "Louvre Museum" });

  // A museum that is also a collection, part of nothing: itself.
  const hamburg = { claims: { P31: [statement({ id: "Q207694" }), statement({ id: "Q2668072" })] } };
  assert.equal(museumOf({ claims: { P195: [collection("Q169542")] } }, { Q169542: hamburg }), "Q169542");
  // A museum part of a larger body (musée d'Orsay, part of a public body): itself.
  const orsay = { claims: { P31: [statement({ id: "Q207694" })], P361: [statement({ id: "Q13380294" })] } };
  assert.equal(museumOf({ claims: { P195: [collection("Q23402")] } }, { Q23402: orsay }), "Q23402");
});

test("a museum name missing in one language takes the other's", () => {
  assert.deepEqual(factSheet(pearl, { Q221092: labels(null, "Mauritshuis") }).museum, {
    fr: "Mauritshuis",
    en: "Mauritshuis",
  });
});

test("the museum is the collection that still holds the painting, the preferred one first", () => {
  const moved = {
    claims: {
      P195: [
        collection("Q1", { qualifiers: { P582: [{}] } }), // a former owner
        collection("Q2"),
        collection("Q3", { rank: "preferred" }),
        collection("Q4", { rank: "deprecated" }),
      ],
    },
  };
  assert.equal(museumOf(moved), "Q3");
  moved.claims.P195[2].rank = "deprecated";
  assert.equal(museumOf(moved), "Q2");
  assert.equal(museumOf({ claims: {} }), null);
});
