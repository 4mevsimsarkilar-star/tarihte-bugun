import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
(async()=>{
  // Önizleme ve yerel test trafiği gerçek gazete verilerine karışmaz.
  const allowedHosts=new Set(["4mevsimsarkilar-star.github.io","tarihtebugun.online","www.tarihtebugun.online"]);
  if(!allowedHosts.has(location.hostname))return;
  try{
    const storage=window.localStorage, sessionStorageSafe=window.sessionStorage;
    let visitorId=storage.getItem("tb_visitor_id");
    if(!visitorId){visitorId=crypto.randomUUID();storage.setItem("tb_visitor_id",visitorId);}
    let sessionId=sessionStorageSafe.getItem("tb_session_id");
    if(!sessionId){sessionId=crypto.randomUUID();sessionStorageSafe.setItem("tb_session_id",sessionId);}
    let isNew=sessionStorageSafe.getItem("tb_session_new_visitor");
    if(isNew===null){isNew=storage.getItem("tb_first_seen")?"false":"true";sessionStorageSafe.setItem("tb_session_new_visitor",isNew);}
    isNew=isNew==="true";
    if(isNew&&!storage.getItem("tb_first_seen"))storage.setItem("tb_first_seen",new Date().toISOString());
    let pagePath=location.pathname||"/";
    if(location.hostname==="4mevsimsarkilar-star.github.io"&&pagePath.startsWith("/tarihte-bugun"))pagePath=pagePath.slice("/tarihte-bugun".length)||"/";
    if(pagePath==="/index.html")pagePath="/";
    pagePath=pagePath.slice(0,500);
    let referrerHost=null;
    try{if(document.referrer){const host=new URL(document.referrer).hostname;if(host!==location.hostname)referrerHost=host.slice(0,255);}}catch{}
    const ua=navigator.userAgent||"";
    const deviceType=/ipad|tablet/i.test(ua)?"tablet":/mobile|android|iphone/i.test(ua)?"mobile":"desktop";
    let maxScroll=0, lastSent=Date.now(), lastHeartbeat=0, exitSent=false, internalNavigation=false;
    const scrollDepth=()=>{const doc=document.documentElement,body=document.body;const height=Math.max(doc.scrollHeight,body?.scrollHeight||0)-innerHeight;maxScroll=Math.max(maxScroll,height>0?Math.min(100,Math.round(scrollY/height*100)):100);};
    const eventPayload=(eventType,extra={})=>({
      visitor_id:visitorId,session_id:sessionId,site_host:location.hostname,page_path:pagePath,
      referrer_host:eventType==="pageview"?referrerHost:null,device_type:deviceType,
      event_type:eventType,is_new_visitor:isNew,language:(navigator.language||"und").slice(0,35),duration_ms:Math.max(0,Math.min(60000,extra.duration_ms||0)),
      scroll_percent:Math.max(0,Math.min(100,extra.scroll_percent??maxScroll)),
      download_label:extra.download_label||null
    });
    const send=async(eventType,extra={})=>{
      try{await supabase.from("site_analytics_events").insert(eventPayload(eventType,extra));}catch{}
    };
    const sendExit=()=>{
      if(exitSent||internalNavigation)return;
      exitSent=true;
      const payload=eventPayload("page_exit",{scroll_percent:maxScroll});
      try{
        fetch("https://milxvgtcxyfeowhfhvej.supabase.co/rest/v1/site_analytics_events",{
          method:"POST",keepalive:true,
          headers:{apikey:"sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG",Authorization:"Bearer sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG","Content-Type":"application/json",Prefer:"return=minimal"},
          body:JSON.stringify(payload)
        }).catch(()=>{});
      }catch{}
    };
    await send("pageview");
    await send("heartbeat");
    scrollDepth();
    addEventListener("scroll",scrollDepth,{passive:true});
    const timer=setInterval(async()=>{
      if(document.visibilityState!=="visible")return;
      const now=Date.now(),elapsed=Math.min(60000,now-lastSent);lastSent=now;
      await send("engagement",{duration_ms:elapsed,scroll_percent:maxScroll});
      if(now-lastHeartbeat>=20000){lastHeartbeat=now;await send("heartbeat");}
    },15000);
    document.addEventListener("visibilitychange",async()=>{
      if(document.visibilityState==="hidden"){
        const elapsed=Math.min(60000,Date.now()-lastSent);
        await send("engagement",{duration_ms:elapsed,scroll_percent:maxScroll});
      }else{lastSent=Date.now();await send("heartbeat");}
    });
    document.addEventListener("click",event=>{
      const link=event.target.closest("a[href]");
      if(!link)return;
      const href=link.getAttribute("href")||"";
      const sameTab=event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&(!link.target||link.target==="_self")&&!link.hasAttribute("download");
      if(sameTab){try{const destination=new URL(href,location.href);if(allowedHosts.has(destination.hostname))internalNavigation=true;}catch{}}
      if(/\.(pdf|zip|jpe?g|png|webp|gif)(?:[?#]|$)/i.test(href)){
        const label=(link.getAttribute("download")||link.textContent||href.split("/").pop()||"Dosya").trim().slice(0,160);
        send("download",{download_label:label});
      }
    });
    addEventListener("pagehide",()=>{clearInterval(timer);sendExit();});
  }catch(error){
    // Ölçüm hataları gazetenin görüntülenmesini veya işlevlerini etkilemez.
  }
})();