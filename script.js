const now = new Date();
const monthNames = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const weekdays = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
const fmt = new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric"});
document.getElementById("today-label").textContent = `${now.getDate()} ${monthNames[now.getMonth()].toLocaleUpperCase("tr-TR")} ${now.getFullYear()} • ${weekdays[now.getDay()].toLocaleUpperCase("tr-TR")}`;
document.getElementById("date-long").textContent = fmt.format(now);
document.getElementById("edition-date").textContent = `${now.getDate()} ${monthNames[now.getMonth()].toLocaleUpperCase("tr-TR")}`;
document.getElementById("year").textContent = now.getFullYear();

let shownYear = now.getFullYear(), shownMonth = now.getMonth();
const daysEl = document.getElementById("calendar-days");
const monthEl = document.getElementById("month-name");
const hint = document.getElementById("calendar-hint");
function drawCalendar(){
  monthEl.textContent = `${monthNames[shownMonth]} ${shownYear}`;
  daysEl.innerHTML = "";
  const first = new Date(shownYear,shownMonth,1);
  const offset = (first.getDay()+6)%7;
  const count = new Date(shownYear,shownMonth+1,0).getDate();
  for(let i=0;i<offset;i++){const blank=document.createElement("span");daysEl.append(blank);}
  for(let day=1;day<=count;day++){
    const b=document.createElement("button");
    b.type="button"; b.textContent=day;
    if(day===now.getDate()&&shownMonth===now.getMonth()&&shownYear===now.getFullYear()) b.classList.add("today");
    b.addEventListener("click",()=>{
      document.querySelectorAll(".days button").forEach(x=>x.classList.remove("selected"));
      b.classList.add("selected");
      hint.textContent=`${day} ${monthNames[shownMonth]} ${shownYear} tarihli sayı seçildi. Bu tarih için doğrulanmış arşiv içeriği hazırlandığında burada açılacak.`;
    });
    daysEl.append(b);
  }
}
document.getElementById("prev-month").addEventListener("click",()=>{shownMonth--;if(shownMonth<0){shownMonth=11;shownYear--;}drawCalendar();});
document.getElementById("next-month").addEventListener("click",()=>{shownMonth++;if(shownMonth>11){shownMonth=0;shownYear++;}drawCalendar();});
drawCalendar();
