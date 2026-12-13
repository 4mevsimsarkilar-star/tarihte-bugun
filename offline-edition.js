(() => {
  const key="tb-offline-public-edition-v1";
  let timer;
  const language=()=>document.querySelector('select[aria-label="Language / Dil"]')?.value||localStorage.getItem("tb-language")||(navigator.language.startsWith("tr")?"tr":"en");
  function save(){
    if(!navigator.onLine)return;
    const sections=[];
    for(const id of ["turkiye","dunya"]){
      const root=document.getElementById(id);
      const cards=[...(root?.querySelectorAll(".news-card:not([aria-hidden=true])")||[])].slice(0,150);
      if(cards.length)sections.push({id,items:cards.map(card=>({title:card.querySelector("h3")?.textContent||"",body:card.querySelector("p")?.textContent||""}))});
    }
    if(sections.length!==2)return;
    const culture=[...document.querySelectorAll(".culture-card-inner")].map(card=>({
      title:card.querySelector("h2")?.textContent||"",
      body:[...card.querySelectorAll("h3,p:not(.culture-kicker),blockquote,figcaption")].filter(el=>!el.hidden).map(el=>el.textContent.trim()).filter(Boolean).join("\n")
    })).filter(item=>item.title&&item.body);
    if(culture.length)sections.push({id:"culture",items:culture});
    try{localStorage.setItem(key+"-"+language(),JSON.stringify({saved:new Date().toISOString(),date:document.getElementById("edition-date")?.textContent||"",lang:document.querySelector('select[aria-label="Language / Dil"]')?.value||"tr",sections}));}catch{}
  }
  function display(){
    if(navigator.onLine){document.getElementById("offline-edition")?.remove();return;}
    if(document.getElementById("offline-edition"))return;
    let data;try{data=JSON.parse(localStorage.getItem(key+"-"+language())||"null");}catch{return;}
    if(!Array.isArray(data?.sections))return;
    const en=data.lang==="en",panel=document.createElement("section");
    panel.id="offline-edition";panel.style.cssText="margin:16px;padding:20px;border:1px solid #a99570;background:#f5ecd9;color:#342719";
    const heading=document.createElement("h2");heading.textContent=en?"Saved edition — offline":"Kayıtlı gazete — çevrimdışı";panel.append(heading);
    const note=document.createElement("p");note.textContent=(en?"Previously saved content: ":"Daha önce kaydedilen içerik: ")+data.date;panel.append(note);
    for(const section of data.sections){
      const h=document.createElement("h3");h.textContent=section.id==="turkiye"?(en?"Türkiye":"Türkiye"):section.id==="culture"?(en?"Culture and arts":"Kültür ve sanat"):(en?"World":"Dünya");panel.append(h);
      for(const item of section.items||[]){const title=document.createElement("h4"),body=document.createElement("p");title.textContent=item.title;body.textContent=item.body;body.style.whiteSpace="pre-line";panel.append(title,body);}
    }
    document.querySelector(".main-nav")?.after(panel);
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(save,1800);}
  for(const id of ["turkiye","dunya"]){const root=document.getElementById(id);if(root)new MutationObserver(schedule).observe(root,{subtree:true,childList:true,characterData:true});}
  for(const root of document.querySelectorAll(".daily-culture"))new MutationObserver(schedule).observe(root,{subtree:true,childList:true,characterData:true});
  window.addEventListener("offline",display);window.addEventListener("online",()=>{display();schedule();});
  document.addEventListener("change",event=>{if(event.target.matches('select[aria-label="Language / Dil"]')){document.getElementById("offline-edition")?.remove();display();schedule();}});
  display();schedule();
})();