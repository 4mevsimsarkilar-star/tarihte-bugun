(() => {
  const selector=".news-card > h3,.news-card > p,.news-card > .date-chip,.person-description,#editorial-headline > h2,#editorial-headline > p:not(.kicker),#editorial-slice > h2,#editorial-slice > p:not(.kicker),#daily-word-meaning,#daily-quote,#daily-poem-title,#daily-poem-text,#daily-recipe-title,#daily-recipe-text,#daily-joke,#daily-riddle,#daily-riddle-solution,#daily-fact-title,#daily-fact-text,#daily-proverb,#daily-proverb-meaning,#daily-proverb-example,#daily-discover-title,#daily-discover-text,#daily-music-details,#daily-music-story,#daily-photo-caption";
  const originals=new WeakMap(), applied=new WeakMap(), cache=new Map();
  const storageKey="tb-public-translations-en-v1";
  try {
    const entries=JSON.parse(localStorage.getItem(storageKey)||"[]");
    if(Array.isArray(entries))for(const entry of entries.slice(-500)){
      if(Array.isArray(entry)&&typeof entry[0]==="string"&&typeof entry[1]==="string")cache.set(entry[0],entry[1]);
    }
  }catch{}
  function persist(){
    try{localStorage.setItem(storageKey,JSON.stringify([...cache].slice(-500)));}catch{}
  }
  let running=false, timer, unavailable=false;
  const language=()=>document.querySelector('select[aria-label="Language / Dil"]')?.value;
  function showFallback(show){
    let note=document.getElementById("translation-fallback");
    if(!note&&show){
      note=document.createElement("p");
      note.id="translation-fallback";
      note.setAttribute("role","status");
      note.style.cssText="font-size:13px;text-align:center;padding:8px";
      note.textContent="Some English translations are temporarily unavailable. Original Turkish content remains accessible.";
      document.querySelector(".main-nav")?.after(note);
    }
    if(note&&note.hidden===show)note.hidden=!show;
  }
  async function refresh(){
    if(running)return;
    const nodes=Array.from(document.querySelectorAll(selector));
    for(const node of nodes)if(!originals.has(node)||(node.textContent!==originals.get(node)&&node.textContent!==applied.get(node)))originals.set(node,node.textContent);
    if(language()!=="en"){
      unavailable=false;showFallback(false);
      for(const node of nodes){const original=originals.get(node);if(node.textContent!==original)node.textContent=original;node.removeAttribute("lang");}
      return;
    }
    if(unavailable)return;
    if(nodes.every(n=>!originals.get(n)||originals.get(n).length>3000||cache.has(originals.get(n))&&n.textContent===cache.get(originals.get(n))))return;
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
        batch.forEach((t,i)=>{if(cache.size>=1500)cache.delete(cache.keys().next().value);cache.set(t,data.translations[i]);});persist();
      }
      if(language()==="en")for(const node of nodes){const translated=cache.get(originals.get(node));if(node.isConnected&&translated&&(node.textContent===originals.get(node)||node.textContent===applied.get(node))&&node.textContent!==translated){applied.set(node,translated);node.textContent=translated;node.lang="en";}}
    }catch{unavailable=true;showFallback(language()==="en");}finally{running=false;if(!unavailable)schedule();}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(refresh,250);}
  document.addEventListener("change",e=>{if(e.target.matches('select[aria-label="Language / Dil"]')){unavailable=false;showFallback(false);schedule();}});
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
  schedule();
})();