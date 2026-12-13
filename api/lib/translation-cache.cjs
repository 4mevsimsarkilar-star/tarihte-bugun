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
module.exports={configured,read,write};
