const cache = new Map();
const limits = new Map();
const WINDOW=60000, MAX_CHARS=60000, MAX_REQUESTS=30;
function allow(ip,chars){
  const now=Date.now();
  for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
  if(!limits.has(ip)&&limits.size>=2000)return false;
  const v=limits.get(ip)||{until:now+WINDOW,chars:0,requests:0};
  if(v.chars+chars>MAX_CHARS||v.requests>=MAX_REQUESTS)return false;
  v.chars+=chars;v.requests++;limits.set(ip,v);return true;
}
module.exports = async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  if(req.method !== "POST") return res.status(405).json({error:"Method not allowed"});
  if(req.headers["sec-fetch-site"]==="cross-site")return res.status(403).json({error:"Cross-site request denied"});
  const {texts,lang} = req.body || {};
  if(lang !== "en" || !Array.isArray(texts) || texts.length<1 || texts.length>20 || texts.some(t=>typeof t!=="string" || !t.trim() || t.length>3000) || texts.join("").length>12000) return res.status(400).json({error:"Invalid translation request"});
  if(!process.env.TRANSLATION_API_KEY) return res.status(503).json({error:"Translation provider not configured"});
  const missing=[...new Set(texts.filter(t=>!cache.has(t)))];
  const resultMap=new Map(texts.filter(t=>cache.has(t)).map(t=>[t,cache.get(t)]));
  if(!missing.length)return res.status(200).json({translations:texts.map(t=>resultMap.get(t))});
  const ip=String(req.headers["x-vercel-forwarded-for"]||req.socket?.remoteAddress||"unknown").split(",")[0].trim();
  if(!allow(ip,missing.join("").length)){res.setHeader("Retry-After","60");return res.status(429).json({error:"Translation rate limit"});}
  try {
    const response=await fetch("https://api-free.deepl.com/v2/translate",{
      method:"POST",headers:{"Authorization":"DeepL-Auth-Key "+process.env.TRANSLATION_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({text:missing,source_lang:"TR",target_lang:"EN-US",preserve_formatting:true}),
      signal:AbortSignal.timeout(15000)
    });
    if(response.status===456)return res.status(503).json({error:"Translation quota exhausted"});
    if(response.status===429){res.setHeader("Retry-After","60");return res.status(429).json({error:"Translation provider rate limit"});}
    if(!response.ok) return res.status(502).json({error:"Translation unavailable"});
    const data=await response.json();
    const result=data.translations?.map(t=>t.text);
    if(!Array.isArray(result)||result.length!==missing.length||result.some(t=>typeof t!=="string"||!t.trim())) return res.status(502).json({error:"Invalid provider response"});
    missing.forEach((t,i)=>{if(cache.size>=1500)cache.delete(cache.keys().next().value);cache.set(t,result[i]);resultMap.set(t,result[i]);});
    return res.status(200).json({translations:texts.map(t=>resultMap.get(t))});
  } catch { return res.status(502).json({error:"Translation unavailable"}); }
};
