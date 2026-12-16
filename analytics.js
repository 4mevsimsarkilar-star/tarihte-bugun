import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
(async()=>{
  // Önizleme alanları gerçek gazete trafiğine karışmasın.
  if(location.hostname!=="4mevsimsarkilar-star.github.io")return;
  try{
    let visitorId=localStorage.getItem("tb_visitor_id");
    if(!visitorId){
      visitorId=crypto.randomUUID();
      localStorage.setItem("tb_visitor_id",visitorId);
    }
    const pagePath=(location.pathname||"/").slice(0,500);
    let referrerHost=null;
    try{if(document.referrer)referrerHost=new URL(document.referrer).hostname.slice(0,255);}catch{}
    const ua=navigator.userAgent||"";
    const deviceType=/ipad|tablet/i.test(ua)?"tablet":/mobile|android|iphone/i.test(ua)?"mobile":"desktop";
    await supabase.from("site_analytics_events").insert({
      visitor_id:visitorId,
      site_host:location.hostname,
      page_path:pagePath,
      referrer_host:referrerHost,
      device_type:deviceType
    });
  }catch(error){
    // Ölçüm başarısız olsa bile gazetenin çalışması etkilenmez.
  }
})();
