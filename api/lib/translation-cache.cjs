const {createHash}=require("node:crypto");
const key=text=>"tb:translation:tr-en:v1:"+createHash("sha256").update(text).digest("hex");
function configured(){return Boolean(process.env.UPSTASH_REDIS_REST_URL&&process.env.UPSTASH_REDIS_REST_TOKEN);}
async function pipeline(commands){
  if(!configured()||!commands.length)return [];
  const url=new URL(process.env.UPSTASH_REDIS_REST_URL);
  if(url.protocol!=="https:"||!url.hostname.endsWith(".upstash.io"))throw Error("Invalid cache endpoint");
  const response=await fetch(new URL("/pipeline",url),{method:"POST",headers:{Authorization:"Bearer "+process.env.UPSTASH_REDIS_REST_TOKEN,"Content-Type":"application/json"},body:JSON.stringify(commands),signal:AbortSignal.timeout(4000)});
  if(!response.ok)throw Error("Shared cache unavailable");
  const data=await response.json();
  if(!Array.isArray(data)||data.length!==commands.length||data.some(item=>item.error))throw Error("Shared cache response invalid");
  return data.map(item=>item.result);
}
async function read(texts){
  const values=await pipeline(texts.map(t=>["GET",key(t)]));
  return new Map(texts.flatMap((t,i)=>typeof values[i]==="string"&&values[i].trim()?[[t,values[i]]]:[]));
}
async function write(entries){
  await pipeline([...entries].map(([t,value])=>["SET",key(t),value,"EX",2592000]));
}
async function reserve(chars){
  const month=new Date().toISOString().slice(0,7);
  const cap=Number(process.env.TRANSLATION_MONTHLY_BUDGET||"400000");
  if(!Number.isSafeInteger(cap)||cap<0||!Number.isSafeInteger(chars)||chars<1)return false;
  const lua="local n=tonumber(redis.call('GET',KEYS[1]) or '0'); local a=tonumber(ARGV[1]); if n+a>tonumber(ARGV[2]) then return 0 end; redis.call('INCRBY',KEYS[1],a); redis.call('EXPIRE',KEYS[1],3456000); return 1";
  const [result]=await pipeline([["EVAL",lua,1,"tb:translation:budget:"+month,chars,cap]]);
  return result===1;
}
module.exports={configured,read,write,reserve};
