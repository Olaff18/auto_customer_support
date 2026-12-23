import { QueryTypes } from "sequelize";
import sequelize from "./db.js";

const STOP = new Set(["the", "and", "for", "with", "this", "that", "have", "from", "your", "you"]);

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
  ts_rank(to_tsvector('english', title || ' ' || body), to_tsquery('english', :q)) AS rank
  FROM "KbArticles"
  WHERE to_tsvector('english', title || ' ' || body) @@ to_tsquery('english', :q)
  ORDER BY rank DESC, id LIMIT :limit`;

// Top-matching articles for a customer message (used to ground AI drafts).
export async function searchKb(text, limit = 3) {
  const q = toOrQuery(text);
  if (!q) return [];
  return sequelize.query(SELECT, { replacements: { q, limit }, type: QueryTypes.SELECT });
}
