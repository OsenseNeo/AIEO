import express from 'express';
import Database from 'better-sqlite3';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import seedQuestions from './seed-questions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// --- Database ---
const DB_PATH = join(__dirname, 'aieo.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// --- Schema ---
db.exec(`
  CREATE TABLE IF NOT EXISTS questions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    indicator   TEXT NOT NULL CHECK(indicator IN ('acs', 'ras', 'icb', 'aci')),
    template_zh TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS test_results (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id       INTEGER,
    brand_name        TEXT NOT NULL,
    category          TEXT NOT NULL DEFAULT '',
    prompt_text       TEXT NOT NULL,
    indicator         TEXT NOT NULL CHECK(indicator IN ('acs', 'ras', 'icb', 'aci')),
    chatgpt_response  TEXT DEFAULT '',
    chatgpt_mentioned INTEGER NOT NULL DEFAULT 0,
    gemini_response   TEXT DEFAULT '',
    gemini_mentioned  INTEGER NOT NULL DEFAULT 0,
    status            TEXT NOT NULL CHECK(status IN ('Both Cited', 'Partial', 'Not Found')),
    tested_at         TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (question_id) REFERENCES questions(id)
  );

  CREATE INDEX IF NOT EXISTS idx_results_indicator ON test_results(indicator);
  CREATE INDEX IF NOT EXISTS idx_results_brand ON test_results(brand_name);
  CREATE INDEX IF NOT EXISTS idx_results_tested_at ON test_results(tested_at);
`);

// --- Seed questions on first run ---
const count = db.prepare('SELECT COUNT(*) AS cnt FROM questions').get();
if (count.cnt === 0) {
  const insert = db.prepare('INSERT INTO questions (indicator, template_zh) VALUES (@indicator, @template_zh)');
  const insertMany = db.transaction((items) => {
    for (const item of items) insert.run(item);
  });
  insertMany(seedQuestions);
  console.log(`Seeded ${seedQuestions.length} question templates.`);
} else {
  console.log(`Questions already seeded (${count.cnt} templates).`);
}

// ═══════════════════════════════════════
// API Endpoints
// ═══════════════════════════════════════

// GET /api/questions — 取得問題模板（可依指標篩選，依品牌/類別替換）
app.get('/api/questions', (req, res) => {
  const { indicator, brand, category } = req.query;

  let sql = 'SELECT id, indicator, template_zh FROM questions';
  const params = [];
  if (indicator) {
    sql += ' WHERE indicator = ?';
    params.push(indicator);
  }
  sql += ' ORDER BY id';

  const rows = db.prepare(sql).all(...params);

  const questions = rows.map(row => {
    let resolved = row.template_zh;
    if (brand) resolved = resolved.replaceAll('{brand}', brand);
    if (category) resolved = resolved.replaceAll('{category}', category);
    return {
      id: row.id,
      indicator: row.indicator,
      template: row.template_zh,
      resolved,
    };
  });

  res.json({ questions, total: questions.length });
});

// GET /api/questions/check — 檢查問題模板狀態
app.get('/api/questions/check', (req, res) => {
  const rows = db.prepare(
    'SELECT indicator, COUNT(*) AS count FROM questions GROUP BY indicator ORDER BY indicator'
  ).all();

  const total = db.prepare('SELECT COUNT(*) AS cnt FROM questions').get().cnt;
  const byIndicator = {};
  for (const r of rows) byIndicator[r.indicator] = r.count;

  const samples = {};
  for (const ind of ['acs', 'ras', 'icb', 'aci']) {
    const row = db.prepare('SELECT template_zh FROM questions WHERE indicator = ? LIMIT 1').get(ind);
    samples[ind] = row ? row.template_zh : null;
  }

  res.json({ total, by_indicator: byIndicator, samples });
});

// POST /api/test-results — 儲存測試結果
app.post('/api/test-results', (req, res) => {
  const {
    question_id, brand_name, category, prompt_text,
    indicator, chatgpt_response, chatgpt_mentioned,
    gemini_response, gemini_mentioned, status,
  } = req.body;

  if (!brand_name || !prompt_text || !indicator || !status) {
    return res.status(400).json({ error: 'Missing required fields: brand_name, prompt_text, indicator, status' });
  }

  const stmt = db.prepare(`
    INSERT INTO test_results
      (question_id, brand_name, category, prompt_text, indicator,
       chatgpt_response, chatgpt_mentioned, gemini_response, gemini_mentioned, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    question_id || null,
    brand_name,
    category || '',
    prompt_text,
    indicator,
    chatgpt_response || '',
    chatgpt_mentioned ? 1 : 0,
    gemini_response || '',
    gemini_mentioned ? 1 : 0,
    status
  );

  const row = db.prepare('SELECT tested_at FROM test_results WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ id: info.lastInsertRowid, tested_at: row.tested_at });
});

// GET /api/test-results — 查詢歷史測試結果（分頁、篩選）
app.get('/api/test-results', (req, res) => {
  const { indicator, brand, limit = 50, offset = 0 } = req.query;

  const where = [];
  const params = [];
  if (indicator) { where.push('indicator = ?'); params.push(indicator); }
  if (brand) { where.push('brand_name = ?'); params.push(brand); }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const total = db.prepare(`SELECT COUNT(*) AS cnt FROM test_results ${whereClause}`).get(...params).cnt;

  const rows = db.prepare(
    `SELECT * FROM test_results ${whereClause} ORDER BY tested_at DESC LIMIT ? OFFSET ?`
  ).all(...params, Number(limit), Number(offset));

  const results = rows.map(r => ({
    ...r,
    chatgpt_mentioned: !!r.chatgpt_mentioned,
    gemini_mentioned: !!r.gemini_mentioned,
  }));

  res.json({ results, total, limit: Number(limit), offset: Number(offset) });
});

// GET /api/metrics — 計算品牌的四大指標
app.get('/api/metrics', (req, res) => {
  const { brand } = req.query;
  if (!brand) return res.status(400).json({ error: 'brand parameter required' });

  const metrics = {};

  for (const indicator of ['acs', 'ras', 'icb', 'aci']) {
    const rows = db.prepare(
      'SELECT * FROM test_results WHERE brand_name = ? AND indicator = ?'
    ).all(brand, indicator);

    const total = rows.length;
    const chatgptMentions = rows.filter(r => r.chatgpt_mentioned).length;
    const geminiMentions = rows.filter(r => r.gemini_mentioned).length;

    switch (indicator) {
      case 'acs': {
        metrics.acs = {
          chatgpt: { value: total > 0 ? +((chatgptMentions / total) * 100).toFixed(1) : 0, mentioned: chatgptMentions, total },
          gemini: { value: total > 0 ? +((geminiMentions / total) * 100).toFixed(1) : 0, mentioned: geminiMentions, total },
        };
        break;
      }
      case 'ras': {
        const weight = 3.5;
        metrics.ras = {
          chatgpt: { value: total > 0 ? +((chatgptMentions * weight) / total).toFixed(1) : 0, mentioned: chatgptMentions, total },
          gemini: { value: total > 0 ? +((geminiMentions * weight) / total).toFixed(1) : 0, mentioned: geminiMentions, total },
        };
        break;
      }
      case 'icb': {
        const uniquePrompts = [...new Set(rows.map(r => r.prompt_text))];
        const totalUnique = uniquePrompts.length;
        const gptCovered = [...new Set(rows.filter(r => r.chatgpt_mentioned).map(r => r.prompt_text))].length;
        const gemCovered = [...new Set(rows.filter(r => r.gemini_mentioned).map(r => r.prompt_text))].length;
        metrics.icb = {
          chatgpt: { value: totalUnique > 0 ? +((gptCovered / totalUnique) * 100).toFixed(1) : 0, covered: gptCovered, total_unique: totalUnique },
          gemini: { value: totalUnique > 0 ? +((gemCovered / totalUnique) * 100).toFixed(1) : 0, covered: gemCovered, total_unique: totalUnique },
        };
        break;
      }
      case 'aci': {
        const bothCited = rows.filter(r => r.chatgpt_mentioned && r.gemini_mentioned).length;
        metrics.aci = {
          chatgpt: { value: chatgptMentions, mentioned: chatgptMentions, total },
          gemini: { value: geminiMentions, mentioned: geminiMentions, total },
          combined: { value: chatgptMentions + geminiMentions, both_cited: bothCited },
        };
        break;
      }
    }
  }

  // 每日聚合 for chart history
  const historyRows = db.prepare(`
    SELECT DATE(tested_at) AS date, indicator,
      SUM(chatgpt_mentioned) AS chatgpt_hits,
      SUM(gemini_mentioned) AS gemini_hits,
      COUNT(*) AS cnt
    FROM test_results
    WHERE brand_name = ?
    GROUP BY DATE(tested_at), indicator
    ORDER BY date
  `).all(brand);

  const dayMap = {};
  for (const row of historyRows) {
    if (!dayMap[row.date]) dayMap[row.date] = { date: row.date };
    const p = row.indicator;
    if (p === 'acs') {
      dayMap[row.date][`${p}_chatgpt`] = +((row.chatgpt_hits / row.cnt) * 100).toFixed(1);
      dayMap[row.date][`${p}_gemini`] = +((row.gemini_hits / row.cnt) * 100).toFixed(1);
    } else if (p === 'ras') {
      dayMap[row.date][`${p}_chatgpt`] = +((row.chatgpt_hits * 3.5) / row.cnt).toFixed(1);
      dayMap[row.date][`${p}_gemini`] = +((row.gemini_hits * 3.5) / row.cnt).toFixed(1);
    } else {
      dayMap[row.date][`${p}_chatgpt`] = row.chatgpt_hits;
      dayMap[row.date][`${p}_gemini`] = row.gemini_hits;
    }
  }

  const totalTests = db.prepare('SELECT COUNT(*) AS cnt FROM test_results WHERE brand_name = ?').get(brand).cnt;

  res.json({
    brand,
    total_tests: totalTests,
    metrics,
    history: Object.values(dayMap),
  });
});

// ═══════════════════════════════════════
// Batch Test — 批量壓力測試 (SSE 即時進度)
// ═══════════════════════════════════════

// AI API call helpers (server-side)
async function callChatGPTServer(apiKey, prompt) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({ model: 'gpt-4o', messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `ChatGPT error ${res.status}`);
  }
  const data = await res.json();
  return data.choices[0].message.content;
}

async function callGeminiServer(apiKey, prompt) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Gemini error ${res.status}`);
  }
  const data = await res.json();
  return data.candidates[0].content.parts[0].text;
}

// Track running batch jobs
const batchJobs = new Map();

// POST /api/batch-test — 啟動批量測試
app.post('/api/batch-test', (req, res) => {
  const { openai_key, gemini_key, brand_name, category, indicator } = req.body;

  if (!openai_key || !gemini_key || !brand_name) {
    return res.status(400).json({ error: 'Missing required: openai_key, gemini_key, brand_name' });
  }

  // Get questions
  let sql = 'SELECT id, indicator, template_zh FROM questions';
  const params = [];
  if (indicator) { sql += ' WHERE indicator = ?'; params.push(indicator); }
  sql += ' ORDER BY id';
  const questions = db.prepare(sql).all(...params);

  const jobId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const job = {
    id: jobId,
    status: 'running',
    total: questions.length,
    completed: 0,
    succeeded: 0,
    failed: 0,
    results: [],
    events: [],
  };
  batchJobs.set(jobId, job);

  // Run tests in background (sequential to avoid rate limits)
  (async () => {
    const insertStmt = db.prepare(`
      INSERT INTO test_results
        (question_id, brand_name, category, prompt_text, indicator,
         chatgpt_response, chatgpt_mentioned, gemini_response, gemini_mentioned, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      let resolved = q.template_zh;
      resolved = resolved.replaceAll('{brand}', brand_name);
      resolved = resolved.replaceAll('{category}', category || '');

      const event = { index: i, total: questions.length, question_id: q.id, indicator: q.indicator, prompt: resolved };

      try {
        const [chatgptText, geminiText] = await Promise.all([
          callChatGPTServer(openai_key, resolved),
          callGeminiServer(gemini_key, resolved),
        ]);

        const brandLower = brand_name.toLowerCase();
        const chatgptMentioned = chatgptText.toLowerCase().includes(brandLower);
        const geminiMentioned = geminiText.toLowerCase().includes(brandLower);
        const status = chatgptMentioned && geminiMentioned ? 'Both Cited' :
                       chatgptMentioned || geminiMentioned ? 'Partial' : 'Not Found';

        const info = insertStmt.run(
          q.id, brand_name, category || '', resolved, q.indicator,
          chatgptText, chatgptMentioned ? 1 : 0,
          geminiText, geminiMentioned ? 1 : 0,
          status
        );

        event.status = 'ok';
        event.result = { id: info.lastInsertRowid, status, chatgpt_mentioned: chatgptMentioned, gemini_mentioned: geminiMentioned };
        job.succeeded++;
      } catch (err) {
        event.status = 'error';
        event.error = err.message;
        job.failed++;
      }

      job.completed++;
      job.events.push(event);
    }

    job.status = 'done';
  })();

  res.json({ job_id: jobId, total: questions.length, message: `Batch test started. Use GET /api/batch-test/${jobId}/progress for SSE progress.` });
});

// GET /api/batch-test/:jobId/progress — SSE 即時進度
app.get('/api/batch-test/:jobId/progress', (req, res) => {
  const job = batchJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let sentIndex = 0;

  const interval = setInterval(() => {
    // Send any new events
    while (sentIndex < job.events.length) {
      const evt = job.events[sentIndex];
      if (evt.status === 'error') {
        res.write(`event: error_msg\ndata: ${JSON.stringify({ error: evt.error, index: evt.index })}\n\n`);
      } else {
        res.write(`event: result\ndata: ${JSON.stringify(evt.result ? { ...evt.result, index: evt.index } : { index: evt.index })}\n\n`);
      }
      sentIndex++;
    }

    // Send done event and close
    if (job.status === 'done') {
      res.write(`event: done\ndata: ${JSON.stringify({ total: job.total, succeeded: job.succeeded, failed: job.failed })}\n\n`);
      clearInterval(interval);
      res.end();
    }
  }, 500);

  req.on('close', () => clearInterval(interval));
});

// GET /api/batch-test/:jobId — 查詢批量測試狀態
app.get('/api/batch-test/:jobId', (req, res) => {
  const job = batchJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json({
    id: job.id,
    status: job.status,
    total: job.total,
    completed: job.completed,
    succeeded: job.succeeded,
    failed: job.failed,
  });
});

// --- Start ---
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`AIEO API server running on http://localhost:${PORT}`);
});
