const express = require('express');
const { translateText } = require('../lib/translate');

const router = express.Router();
const memoryCache = new Map();

// POST /api/translate/batch -> Batch translate UI/DB strings with in-memory cache
router.post('/batch', async (req, res) => {
  try {
    const targetLang = String(req.body?.targetLang || '').trim();
    if (!['mr', 'hi'].includes(targetLang)) {
      return res.json({ translations: {} });
    }

    const rawTexts = Array.isArray(req.body?.texts) ? req.body.texts : [];
    const unique = Array.from(
      new Set(
        rawTexts
          .map((t) => String(t || '').trim())
          .filter((t) => t.length > 0 && t.length <= 500)
      )
    ).slice(0, 50);

    const result = {};
    const missing = [];

    for (const txt of unique) {
      const key = `${targetLang}::${txt}`;
      if (memoryCache.has(key)) {
        result[txt] = memoryCache.get(key);
      } else {
        missing.push(txt);
      }
    }

    await Promise.all(
      missing.map(async (txt) => {
        const translated = (await translateText(txt, targetLang)) || txt;
        memoryCache.set(`${targetLang}::${txt}`, translated);
        result[txt] = translated;
      })
    );

    res.json({ translations: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
