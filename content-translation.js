(() => {
  const selector=".news-card > h3,.news-card > p,.news-card > .date-chip";
  const originals=new WeakMap(), cache=new Map();
  let running=false, timer, unavailable=false;
  const language=()=>document.querySelector('select[aria-label="Language / Dil"]')?.value;
  async function refresh(){
    if(running)return;
    const nodes=Array.from(document.querySelectorAll(selector));
    for(const node of nodes)if(!originals.has(node))originals.set(node,node.textContent);
    if(language()!=="en"){
      unavailable=false;
      for(const node of nodes){const original=originals.get(node);if(node.textContent!==original)node.textContent=original;node.removeAttribute("lang");}
      return;
    }
    if(unavailable)return;
    running=true;
    try{
      const texts=[...new Set(nodes.map(n=>originals.get(n)).filter(t=>t&&t.length<=3000&&!cache.has(t)))];
      while(texts.length&&language()==="en"){
        const batch=[];let size=0;
        while(texts.length&&batch.length<20&&size+texts[0].length<=12000){const t=texts.shift();batch.push(t);size+=t.length;}
        const response=await fetch("./api/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({texts:batch,lang:"en"})});
        if(!response.ok)throw Error("Translation unavailable");
        const data=await response.json();
        if(!Array.isArray(data.translations)||data.translations.length!==batch.length||data.translations.some(t=>typeof t!=="string"||!t.trim()))throw Error("Invalid translation");
        batch.forEach((t,i)=>cache.set(t,data.translations[i]));
      }
      if(language()==="en")for(const node of nodes){const translated=cache.get(originals.get(node));if(node.isConnected&&translated&&node.textContent!==translated){node.textContent=translated;node.lang="en";}}
    }catch{unavailable=true;}finally{running=false;}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(refresh,250);}
  document.addEventListener("change",e=>{if(e.target.matches('select[aria-label="Language / Dil"]')){unavailable=false;schedule();}});
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
  schedule();
})();