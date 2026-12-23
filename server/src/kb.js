import { QueryTypes } from "sequelize";
import sequelize from "./db.js";

// Postgres drops its own English stop words; this list only keeps filler out of the term budget.
const STOP = new Set(
  "the and for with this that have from your you are was were not but can could would should please hello thanks thank about what when where which who how why been has had does did any all our out get got".split(
    " ",
  ),
);

// Turns free text into an OR-joined tsquery. Only [a-z0-9] tokens survive, so the string
// cannot inject tsquery syntax. Returns "" when nothing searchable remains.
export function toOrQuery(text, maxTerms = 20) {
  const words = String(text)
    .toLowerCase()
    .match(/[a-z0-9]{3,}/g);
  const uniq = [...new Set((words ?? []).filter((w) => !STOP.has(w)))].slice(0, maxTerms);
  return uniq.join(" | ");
}

const SELECT = `SELECT id, title, left(body, 1500) AS body,
  ts_rank(to_tsvector('english', title || ' ' || body), to_tsquery('english', :q)) AS rank,
  (SELECT count(*) FROM unnest(string_to_array(:q, ' | ')) AS term
    WHERE to_tsvector('english', title || ' ' || body) @@ to_tsquery('english', term)) AS hits
  FROM "KbArticles"
  WHERE to_tsvector('english', title || ' ' || body) @@ to_tsquery('english', :q)
  ORDER BY rank DESC, id LIMIT :limit`;

// Top-matching articles for a customer message (used to ground AI drafts).
export async function searchKb(text, limit = 3) {
  const q = toOrQuery(text);
  if (!q) return [];
  const rows = await sequelize.query(SELECT, {
    replacements: { q, limit },
    type: QueryTypes.SELECT,
  });
  return keepStrongMatches(rows);
}

// When some article matches at least two distinct query terms, articles that only share a single
// word ("order") are dropped. With no such article (short or one-topic queries) everything stays.
export function keepStrongMatches(rows) {
  const best = Math.max(0, ...rows.map((r) => Number(r.hits)));
  return best >= 2 ? rows.filter((r) => Number(r.hits) >= 2) : rows;
}
