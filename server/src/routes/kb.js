import express from "express";
import { Op, literal } from "sequelize";
import KbArticle from "../models/KbArticle.js";
import { audit } from "../audit.js";
import { requireAuth } from "../middleware/auth.js";
import { validate, idParam, kbBody, kbQuery } from "../middleware/validate.js";
import { toOrQuery } from "../kb.js";

const router = express.Router();
router.use(requireAuth);

router.get("/", validate({ query: kbQuery }), async (req, res) => {
  const { q, page, limit } = req.query;
  const tsq = q ? toOrQuery(q) : "";
  const where = tsq
    ? {
        [Op.and]: literal(
          `to_tsvector('english', "title" || ' ' || "body") @@ to_tsquery('english', ${KbArticle.sequelize.escape(tsq)})`,
        ),
      }
    : q
      ? { id: -1 } // query had no searchable words: match nothing
      : {};
  const { rows, count } = await KbArticle.findAndCountAll({
    where,
    order: [["updatedAt", "DESC"]],
    limit,
    offset: (page - 1) * limit,
  });
  res.json({ data: rows, page, limit, total: count });
});

router.get("/:id", validate({ params: idParam }), async (req, res) => {
  const article = await KbArticle.findByPk(req.params.id);
  if (!article) return res.status(404).json({ error: "Article not found" });
  res.json(article);
});

router.post("/", validate({ body: kbBody }), async (req, res) => {
  const article = await KbArticle.create(req.body);
  await audit(req, "kb_create", null, { articleId: article.id });
  res.status(201).json(article);
});

router.put("/:id", validate({ params: idParam, body: kbBody }), async (req, res) => {
  const article = await KbArticle.findByPk(req.params.id);
  if (!article) return res.status(404).json({ error: "Article not found" });
  await article.update(req.body);
  await audit(req, "kb_update", null, { articleId: article.id });
  res.json(article);
});

router.delete("/:id", validate({ params: idParam }), async (req, res) => {
  const article = await KbArticle.findByPk(req.params.id);
  if (!article) return res.status(404).json({ error: "Article not found" });
  await article.destroy();
  await audit(req, "kb_delete", null, { articleId: article.id });
  res.status(204).end();
});

export default router;
