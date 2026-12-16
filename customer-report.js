(()=>{const $=id=>document.getElementById(id),fmt=n=>new Intl.NumberFormat("tr-TR").format(Number(n||0));function fail(msg){document.querySelector(".report").innerHTML='<h1>Rapor açılamadı</h1><p>'+msg+'</p><p>Raporu yönetim panelindeki Ziyaretçi Analizleri bölümünden yeniden oluşturun.</p>';}
try{let data;
if(!location.hash||location.hash.length<5){
 data={generatedAt:new Date().toISOString(),days:30,site:"Tarihte Bugün",metrics:{pageviews:0,visitors:0,currentVisitors:0,returningVisitors:0,avgReadingSeconds:0,avgScrollPercent:0,growthVisitors:null,growthPageviews:null,topPages:[],devices:[],sources:[],daily:[]}};
 $("period").textContent="TASARIM ÖNİZLEMESİ · Gerçek ziyaretçi verisi henüz yüklenmedi";
}else{
 const raw=location.hash.slice(1).replace(/-/g,"+").replace(/_/g,"/");
 data=JSON.parse(decodeURIComponent(escape(atob(raw))));
}const m=data.metrics||{};const date=new Date(data.generatedAt);$("period").textContent="Rapor dönemi: Son "+data.days+" gün · Hazırlanma: "+date.toLocaleString("tr-TR");$("generated").textContent=date.toLocaleDateString("tr-TR");$("pageviews").textContent=fmt(m.pageviews);$("visitors").textContent=fmt(m.visitors);$("current").textContent=fmt(m.currentVisitors);$("returning").textContent=fmt(m.returningVisitors);
const list=(id,items,key,val)=>{const el=$(id);if(!items?.length){el.innerHTML='<div class="report-empty">Bu dönem için yeterli ölçüm verisi henüz yok.</div>';return;}const ul=document.createElement("ol");items.forEach(x=>{const li=document.createElement("li");li.textContent=x[key]+" — "+fmt(x[val]);ul.append(li);});ul.className="report-list";el.replaceChildren(ul);};
list("top-pages",m.topPages,"page","views");list("devices",m.devices,"name","visits");list("sources",m.sources,"name","visits");
const items=[["Ortalama okuma süresi",fmt(m.avgReadingSeconds)+" saniye"],["Ortalama okuma derinliği",fmt(m.avgScrollPercent)+"%"],["Ziyaretçi değişimi",m.growthVisitors===null?"Karşılaştırma verisi yok":(m.growthVisitors>0?"+":"")+m.growthVisitors+"%"],["Görüntülenme değişimi",m.growthPageviews===null?"Karşılaştırma verisi yok":(m.growthPageviews>0?"+":"")+m.growthPageviews+"%"]];const ul=$("engagement");items.forEach(([a,b])=>{const li=document.createElement("li");li.textContent=a+": "+b;ul.append(li);});
}catch(e){fail(e.message);}
$("download").addEventListener("click",()=>window.print());$("share").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(location.href);$("share").textContent="Bağlantı kopyalandı";}catch(e){$("share").textContent="Bağlantıyı adres çubuğundan kopyalayın";}});
})();