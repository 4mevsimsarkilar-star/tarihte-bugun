const shared = require("./lib/translation-cache.cjs");
const cache = new Map();
const limits = new Map();
const pending = new Map();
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
  let missing=[...new Set(texts.filter(t=>!cache.has(t)))];
  const resultMap=new Map(texts.filter(t=>cache.has(t)).map(t=>[t,cache.get(t)]));
  if(missing.length&&shared.configured()){
    try{
      const hits=await shared.read(missing);
      for(const [t,value] of hits){if(cache.size>=1500&&!cache.has(t))cache.delete(cache.keys().next().value);cache.set(t,value);resultMap.set(t,value);}
      missing=missing.filter(t=>!hits.has(t));
    }catch{return res.status(503).json({error:"Shared translation cache unavailable"});}
  }
  if(!missing.length)return res.status(200).json({translations:texts.map(t=>resultMap.get(t))});
  const ip=String(req.headers["x-vercel-forwarded-for"]||req.socket?.remoteAddress||"unknown").split(",")[0].trim();
  if(!allow(ip,missing.join("").length)){res.setHeader("Retry-After","60");return res.status(429).json({error:"Translation rate limit"});}
  const batchKey=JSON.stringify([...missing].sort());
  let job=pending.get(batchKey);
  if(!job){
    job=(async()=>{
    if(shared.configured()&&!(await shared.reserve(missing.reduce((n,t)=>n+Array.from(t).length,0))))throw Object.assign(new Error("Monthly translation budget exhausted"),{status:503});
    const response=await fetch("https://api-free.deepl.com/v2/translate",{
      method:"POST",headers:{"Authorization":"DeepL-Auth-Key "+process.env.TRANSLATION_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({text:missing,source_lang:"TR",target_lang:"EN-US",preserve_formatting:true}),
      signal:AbortSignal.timeout(15000)
    });
    if(response.status===456)throw Object.assign(new Error("Translation quota exhausted"),{status:503});
    if(response.status===429)throw Object.assign(new Error("Translation provider rate limit"),{status:429});
    if(!response.ok)throw new Error("Translation unavailable");
    const data=await response.json();
    const result=data.translations?.map(t=>t.text);
    if(!Array.isArray(result)||result.length!==missing.length||result.some(t=>typeof t!=="string"||!t.trim())) throw new Error("Invalid provider response");
    const entries=new Map(missing.map((t,i)=>[t,result[i]]));
    if(shared.configured())await shared.write(entries);
    return entries;
    })();
    pending.set(batchKey,job);
    job.then(()=>pending.delete(batchKey),()=>pending.delete(batchKey));
  }
  try {
    const translated=await job;
    for(const [t,value] of translated){if(cache.size>=1500&&!cache.has(t))cache.delete(cache.keys().next().value);cache.set(t,value);resultMap.set(t,value);}
    return res.status(200).json({translations:texts.map(t=>resultMap.get(t))});
  } catch(error) { if(error.status===429)res.setHeader("Retry-After","60");return res.status(error.status===429?429:error.status===503?503:502).json({error:"Translation unavailable"}); }
};
