const express = require("express");
const cors = require("cors");
require("dotenv").config();
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

function buildCommentTree(rows) {
  const map = new Map();
  const roots = [];

  for (const row of rows) {
    map.set(row.id, {
      id: row.id,
      postId: row.postId,
      parentCommentId: row.parentCommentId,
      authorHandle: row.authorHandle,
      authorName: row.authorName,
      content: row.content,
      createdAt: row.createdAt,
      replies: [],
    });
  }

  for (const comment of map.values()) {
    if (comment.parentCommentId && map.has(comment.parentCommentId)) {
      map.get(comment.parentCommentId).replies.push(comment);
    } else {
      roots.push(comment);
    }
  }

  return roots;
}

async function getCommentsForPost(postId) {
  const result = await pool.query(
    `
    SELECT
      c.id,
      c.post_id AS "postId",
      c.parent_comment_id AS "parentCommentId",
      c.author_handle AS "authorHandle",
      u.name AS "authorName",
      c.content,
      c.created_at AS "createdAt"
    FROM comments c
    JOIN users u ON u.handle = c.author_handle
    WHERE c.post_id = $1
    ORDER BY c.created_at ASC, c.id ASC
    `,
    [postId]
  );

  return buildCommentTree(result.rows);
}

app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", service: "diatinf-x-api", database: "connected" });
  } catch (err) {
    res.status(500).json({ status: "error", database: "disconnected", error: err.message });
  }
});

app.get("/api/posts", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id,
        p.author_handle AS "authorHandle",
        u.name AS "authorName",
        p.content,
        p.created_at AS "createdAt",
        COALESCE(ROUND(AVG(r.stars)::numeric, 1), 0)::float AS "ratingAvg",
        COUNT(r.id)::int AS "ratingsCount"
      FROM posts p
      JOIN users u ON u.handle = p.author_handle
      LEFT JOIN ratings r ON r.post_id = p.id
      GROUP BY p.id, p.author_handle, u.name, p.content, p.created_at
      ORDER BY p.created_at DESC, p.id DESC
    `);

    const postsWithComments = await Promise.all(
      result.rows.map(async (post) => ({
        ...post,
        comments: await getCommentsForPost(post.id),
      }))
    );

    res.json(postsWithComments);
  } catch (err) {
    res.status(500).json({ error: "Erro ao buscar publicações.", details: err.message });
  }
});

app.post("/api/posts", async (req, res) => {
  const { authorHandle, content } = req.body;
  const handle = (authorHandle || "@joaosouza").trim().toLowerCase();
  const text = (content || "").trim();

  if (!text) {
    return res.status(400).json({ error: "O texto da publicação é obrigatório." });
  }
  if (text.length > 280) {
    return res.status(400).json({ error: "A publicação deve ter no máximo 280 caracteres." });
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO posts (author_handle, content)
      VALUES ($1, $2)
      RETURNING id, author_handle AS "authorHandle", content, created_at AS "createdAt"
      `,
      [handle, text]
    );

    const userRes = await pool.query(
      "SELECT name FROM users WHERE handle = $1",
      [handle]
    );

    return res.status(201).json({
      ...result.rows[0],
      authorName: userRes.rows[0]?.name || handle,
      ratingAvg: 0,
      ratingsCount: 0,
      comments: [],
    });
  } catch (err) {
    res.status(500).json({ error: "Erro ao criar publicação.", details: err.message });
  }
});

app.post("/api/posts/:id/ratings", async (req, res) => {
  const postId = Number(req.params.id);
  const stars = Number(req.body.stars);
  const userHandle = (req.body.userHandle || "@joaosouza").trim().toLowerCase();

  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: "ID de publicação inválido." });
  }
  if (!Number.isInteger(stars) || stars < 1 || stars > 3) {
    return res.status(400).json({ error: "A avaliação deve ser um inteiro entre 1 e 3 estrelas." });
  }

  try {
    const postCheck = await pool.query("SELECT id FROM posts WHERE id = $1", [postId]);
    if (postCheck.rowCount === 0) {
      return res.status(404).json({ error: "Publicação não encontrada." });
    }

    await pool.query(
      `
      INSERT INTO ratings (post_id, user_handle, stars)
      VALUES ($1, $2, $3)
      ON CONFLICT (post_id, user_handle)
      DO UPDATE SET stars = EXCLUDED.stars
      `,
      [postId, userHandle, stars]
    );

    const statsRes = await pool.query(
      `
      SELECT
        COALESCE(ROUND(AVG(stars)::numeric, 1), 0)::float AS "ratingAvg",
        COUNT(*)::int AS "ratingsCount"
      FROM ratings
      WHERE post_id = $1
      `,
      [postId]
    );

    return res.status(201).json({
      postId,
      userHandle,
      stars,
      ...statsRes.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: "Erro ao registrar avaliação.", details: err.message });
  }
});

app.get("/api/posts/:id/comments", async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: "ID de publicação inválido." });
  }

  try {
    const postCheck = await pool.query("SELECT id FROM posts WHERE id = $1", [postId]);
    if (postCheck.rowCount === 0) {
      return res.status(404).json({ error: "Publicação não encontrada." });
    }

    const comments = await getCommentsForPost(postId);
    return res.json(comments);
  } catch (err) {
    res.status(500).json({ error: "Erro ao buscar comentários.", details: err.message });
  }
});

app.post("/api/posts/:id/comments", async (req, res) => {
  const postId = Number(req.params.id);
  const authorHandle = (req.body.authorHandle || "@joaosouza").trim().toLowerCase();
  const content = (req.body.content || "").trim();
  const rawParentId = req.body.parentCommentId;
  const parentCommentId =
    rawParentId === undefined || rawParentId === null || rawParentId === ""
      ? null
      : Number(rawParentId);

  if (!Number.isInteger(postId) || postId <= 0) {
    return res.status(400).json({ error: "ID de publicação inválido." });
  }
  if (!content) {
    return res.status(400).json({ error: "O texto do comentário é obrigatório." });
  }
  if (content.length > 280) {
    return res.status(400).json({ error: "O comentário deve ter no máximo 280 caracteres." });
  }
  if (parentCommentId !== null && (!Number.isInteger(parentCommentId) || parentCommentId <= 0)) {
    return res.status(400).json({ error: "parentCommentId inválido." });
  }

  try {
    const postCheck = await pool.query("SELECT id FROM posts WHERE id = $1", [postId]);
    if (postCheck.rowCount === 0) {
      return res.status(404).json({ error: "Publicação não encontrada." });
    }

    if (parentCommentId !== null) {
      const parentCheck = await pool.query(
        "SELECT id FROM comments WHERE id = $1 AND post_id = $2",
        [parentCommentId, postId]
      );
      if (parentCheck.rowCount === 0) {
        return res.status(404).json({ error: "Comentário pai não encontrado nesta publicação." });
      }
    }

    const insertRes = await pool.query(
      `
      INSERT INTO comments (post_id, parent_comment_id, author_handle, content)
      VALUES ($1, $2, $3, $4)
      RETURNING
        id,
        post_id AS "postId",
        parent_comment_id AS "parentCommentId",
        author_handle AS "authorHandle",
        content,
        created_at AS "createdAt"
      `,
      [postId, parentCommentId, authorHandle, content]
    );

    const userRes = await pool.query("SELECT name FROM users WHERE handle = $1", [authorHandle]);

    return res.status(201).json({
      ...insertRes.rows[0],
      authorName: userRes.rows[0]?.name || authorHandle,
      replies: [],
    });
  } catch (err) {
    res.status(500).json({ error: "Erro ao criar comentário.", details: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`DIATINF X API rodando na porta ${PORT}`);
});
