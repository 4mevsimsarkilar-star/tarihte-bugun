import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const client=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
(async()=>{
  try{
    let visitorId=localStorage.getItem("tb_visitor_id");
    if(!visitorId){visitorId=crypto.randomUUID();localStorage.setItem("tb_visitor_id",visitorId);}
    const path=location.pathname.slice(0,500)||"/";
    const referrerHost=(()=>{try{return document.referrer?new URL(document.referrer).hostname.slice(0,255):null;}catch{return null;}})();
    const ua=navigator.userAgent||"";
    const deviceType=/tablet|ipad/i.test(ua)?"tablet":/mobile|android|iphone/i.test(ua)?"mobile":"desktop";
    const {error}=await client.from("site_analytics_events").insert({visitor_id:visitorId,page_path:path,referrer_host:referrerHost,device_type:deviceType});
    if(error)throw error;
  }catch(_error){
    // Analytics is non-blocking; a missing table or network issue must never affect the newspaper.
  }
})();
