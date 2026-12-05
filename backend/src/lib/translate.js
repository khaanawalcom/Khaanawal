async function translateText(text, targetLang) {
  const input = String(text || '').trim();
  if (!input) return '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(input)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: controller.signal,
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json) && Array.isArray(json[0])) {
        const textOut = json[0]
          .map((seg) => (Array.isArray(seg) ? seg[0] || '' : ''))
          .join('')
          .trim();
        if (textOut) return textOut;
      }
    }

    const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(input)}&langpair=en|${encodeURIComponent(targetLang)}`;
    const mmRes = await fetch(mmUrl, { signal: controller.signal });
    if (mmRes.ok) {
      const mmJson = await mmRes.json();
      const mmText = String(mmJson?.responseData?.translatedText || '').trim();
      if (mmText) return mmText;
    }
    return '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function translateSlideFields(source, targetLang, existingLangObj = {}) {
  const fields = ['badge', 'headline', 'line2', 'subtext', 'ctaLabel'];
  const out = {};
  await Promise.all(
    fields.map(async (key) => {
      const manual = String(existingLangObj?.[key] || '').trim();
      if (manual) {
        out[key] = manual;
        return;
      }
      const enVal = String(source[key] || '').trim();
      if (!enVal) {
        out[key] = '';
        return;
      }
      const translated = await translateText(enVal, targetLang);
      out[key] = translated || enVal;
    })
  );
  return out;
}

async function buildSlideTranslations(source, manualTranslations = {}) {
  const [mr, hi] = await Promise.all([
    translateSlideFields(source, 'mr', manualTranslations?.mr),
    translateSlideFields(source, 'hi', manualTranslations?.hi),
  ]);
  return JSON.stringify({ mr, hi });
}

module.exports = {
  translateText,
  buildSlideTranslations,
};
