const cache = new Map();
module.exports = async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if(req.method !== "POST") return res.status(405).json({error:"Method not allowed"});
  const {texts,lang} = req.body || {};
  if(lang !== "en" || !Array.isArray(texts) || texts.length<1 || texts.length>20 || texts.some(t=>typeof t!=="string" || t.length>3000) || texts.join("").length>12000) return res.status(400).json({error:"Invalid translation request"});
  if(!process.env.TRANSLATION_API_KEY) return res.status(503).json({error:"Translation provider not configured"});
  const key=JSON.stringify([lang,texts]);
  if(cache.has(key)) return res.status(200).json({translations:cache.get(key)});
  try {
    const response=await fetch(process.env.TRANSLATION_PLAN === "pro" ? "https://api.deepl.com/v2/translate" : "https://api-free.deepl.com/v2/translate",{
      method:"POST",headers:{"Authorization":"DeepL-Auth-Key "+process.env.TRANSLATION_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({text:texts,source_lang:"TR",target_lang:"EN-US",preserve_formatting:true}),
      signal:AbortSignal.timeout(15000)
    });
    if(!response.ok) return res.status(502).json({error:"Translation unavailable"});
    const data=await response.json();
    const result=data.translations?.map(t=>t.text);
    if(!Array.isArray(result)||result.length!==texts.length||result.some(t=>typeof t!=="string")) return res.status(502).json({error:"Invalid provider response"});
    if(cache.size>=100) cache.delete(cache.keys().next().value);
    cache.set(key,result);
    return res.status(200).json({translations:result});
  } catch { return res.status(502).json({error:"Translation unavailable"}); }
};
