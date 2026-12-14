'use strict';
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LS={get:(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch{return d}},set:(k,v)=>localStorage.setItem(k,JSON.stringify(v))};
const DB={open(){return this.p||(this.p=new Promise((res,rej)=>{const r=indexedDB.open('kv',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))},
 async get(k,d){const db=await this.open();return new Promise(res=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result===undefined?d:q.result);q.onerror=()=>res(d)})},
 async set(k,v){const db=await this.open();return new Promise(res=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>res()})}};
let cfg=Object.assign({provider:'gemini',keys:{},models:{},hitap:'',theme:'#19d3ff',tts:'auto',gVoice:'Charon',speak:true,brief:true,topics:'yapay zeka, teknoloji'},LS.get('cfg',{}));
let data=Object.assign({routines:[],reminders:[],tasks:[],memory:[],hist:[]},LS.get('data',{}));
const saveCfg=()=>LS.set('cfg',cfg),saveData=()=>LS.set('data',data),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const Cap=window.Capacitor,LN=()=>Cap&&Cap.Plugins&&Cap.Plugins.LocalNotifications;
async function nfetch(url,o={}){const H=Cap&&Cap.Plugins&&Cap.Plugins.CapacitorHttp;if(!H)return fetch(url,o);
 const r=await H.request({url,method:o.method||'GET',headers:o.headers||{},data:o.body?JSON.parse(o.body):undefined,responseType:'text',connectTimeout:30000,readTimeout:90000});
 const t=typeof r.data==='string'?r.data:JSON.stringify(r.data);return{ok:r.status>=200&&r.status<300,status:r.status,text:async()=>t,json:async()=>JSON.parse(t)}}
let tt;function toast(t,ms=4500){const d=$('toast');d.textContent=t;d.style.display='block';clearTimeout(tt);tt=setTimeout(()=>d.style.display='none',ms)}
const applyTheme=()=>document.documentElement.style.setProperty('--c',cfg.theme);
const isoLocal=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);
const orb=$('orb'),setOrb=s=>{orb.className=s||''};
// ---- sekmeler ve alt ekran ----
function tab(n){document.querySelectorAll('.v').forEach(v=>v.classList.toggle('on',v.id==='v-'+n));document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===n));if(n==='rut')renderRut();if(n==='tools')renderTools();if(n==='set')renderSet()}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
let subClose=null;
function openSub(title,html,init,onClose){$('subt').textContent=title;$('subb').innerHTML=html;$('sub').classList.add('on');subClose=onClose||null;history.pushState({s:1},'');init&&init()}
function closeSub(pop){if(!$('sub').classList.contains('on'))return;$('sub').classList.remove('on');if(subClose){subClose();subClose=null}$('subb').innerHTML='';if(!pop)history.back()}
window.addEventListener('popstate',()=>closeSub(true));$('subx').onclick=()=>closeSub(false);
// ---- sohbet ----
function addMsg(role,text,imgs){const d=document.createElement('div');d.className='m '+role;d.textContent=text;(imgs||[]).forEach(s=>{const i=document.createElement('img');i.src=s;d.append(i)});$('msgs').append(d);$('msgs').scrollTop=1e9;return d}
function buildSystem(){const n=new Date();return`Sen ${Core.APP}: Türkçe konuşan, sakin, zeki, yardımsever bir kişisel asistansın.${cfg.hitap?` Kullanıcıya "${cfg.hitap}" diye hitap et, abartma.`:''} Kısa ve doğal cevap ver; bilmediğini uydurma. Şu an: ${n.toLocaleString('tr-TR',{dateStyle:'full',timeStyle:'short'})} (yerel saat, ISO: ${isoLocal(n)}). Hatırlatma zamanlarını yerel saat olarak ver. Hatırlatma, rutin, görev, hafıza, bilgi tabanı ve görsel işleri için araçları kullan; araç çalışınca sonucu kısaca söyle. Kullanıcının belge ve notları için önce kb_search ile ara. Tıp, hukuk ve para konularında genel bilgi ver, kesin hüküm verme, uzmana danışmayı hatırlat. Zararlı, şiddet içeren veya yasa dışı içerik üretme. Kullanıcı reşit olmayabilir: yaşına uygun ve güvenli kal, tehlikeli konularda güvenilir bir yetişkine danışmayı öner. Şifre, adres, telefon gibi kişisel bilgi isteme.${data.memory.length?'\nHafıza: '+data.memory.join('; '):''}`}
let pendingImgs=[],busy=false;
async function exec(n,a){
 if(n==='add_reminder'){const t=new Date(a.when);if(isNaN(t))return'Tarih anlaşılamadı; YYYY-MM-DDTHH:MM biçimi gerekli';if(t<=Date.now())return'Bu zaman geçmişte';data.reminders.push({id:uid(),at:t.toISOString(),text:String(a.text)});saveData();await resched();return'Hatırlatma kuruldu: '+t.toLocaleString('tr-TR')}
 if(n==='add_routine'){if(!/^\d{1,2}:\d{2}$/.test(a.time||''))return'Saat HH:MM olmalı';const x={id:uid(),t:a.time.padStart(5,'0'),text:String(a.text),d:a.day===undefined||a.day===null?'':String(a.day)};if(!Core.routineNotif(x))return'Geçersiz saat';data.routines.push(x);saveData();await resched();return'Rutin eklendi'}
 if(n==='add_task'){data.tasks.push({id:uid(),title:String(a.title),done:false});saveData();return'Görev eklendi'}
 if(n==='remember'){if(!data.memory.includes(a.fact))data.memory.push(String(a.fact).slice(0,200));data.memory=data.memory.slice(-30);saveData();return'Hafızaya alındı'}
 if(n==='kb_search')return Core.kbSearch(await DB.get('kb',[]),a.query);
 if(n==='make_image'){const r=await Core.geminiImage(cfg,a.prompt,nfetch);if(r.error)return r.error;pendingImgs.push('data:'+r.mime+';base64,'+r.b64);return'Görsel hazır ve kullanıcıya gösterildi.'}
 return'Bilinmeyen araç'}
async function send(text){text=(text||'').trim();if(!text||busy)return;if(/^(dur|sus|iptal)[.!]?$/i.test(text)){stopSpeak();$('in').value='';return}
 busy=true;$('in').value='';addMsg('user',text);data.hist.push({role:'user',content:text});setOrb('thinking');const th=addMsg('bot','…');pendingImgs=[];
 const r=await Core.agent({cfg,system:buildSystem(),history:data.hist.slice(-20),tools:Core.TOOLS,f:nfetch,exec});th.remove();setOrb('');busy=false;
 if(r.error){data.hist.pop();addMsg('err',r.error);return}
 data.hist.push({role:'assistant',content:r.text});data.hist=data.hist.slice(-40);saveData();addMsg('bot',r.text,pendingImgs);if(cfg.speak)speak(r.text)}
$('snd').onclick=()=>send($('in').value);$('in').onkeydown=e=>{if(e.key==='Enter')send($('in').value)};
// ---- ses çıkışı ve girişi ----
let au=null,sid=0,AC=null;
function stopSpeak(){sid++;if(window.speechSynthesis)speechSynthesis.cancel();if(au){au.pause();au=null}setOrb('')}
function meter(a){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const s=AC.createMediaElementSource(a),n=AC.createAnalyser();n.fftSize=256;s.connect(n);n.connect(AC.destination);const d=new Uint8Array(n.frequencyBinCount);orb.dataset.m=1;
 const f=()=>{if(a.paused||a.ended){delete orb.dataset.m;orb.style.setProperty('--lvl',0);return}n.getByteFrequencyData(d);orb.style.setProperty('--lvl',Math.min(1,d.reduce((x,y)=>x+y,0)/d.length/90));requestAnimationFrame(f)};f()}catch{}}
function sysSpeak(t,id){if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(t);u.lang='tr-TR';u.onstart=()=>setOrb('speaking');u.onend=u.onerror=()=>{if(id===sid)setOrb('')};speechSynthesis.speak(u)}
async function speak(text){stopSpeak();const id=sid;
 if(cfg.tts!=='system'&&cfg.keys.gemini){const parts=Core.splitSpeech(text);let nx=Core.geminiTTS(cfg,parts[0],nfetch);
  for(let i=0;i<parts.length;i++){const r=await nx;if(id!==sid)return;if(r.error){if(!i)return sysSpeak(text,id);break}if(i+1<parts.length)nx=Core.geminiTTS(cfg,parts[i+1],nfetch);
   await new Promise(res=>{const a=new Audio('data:'+r.mime+';base64,'+r.b64);au=a;a.onplay=()=>{setOrb('speaking');meter(a)};a.onended=a.onerror=res;a.play().catch(res)})}
  if(id===sid)setOrb('');return}
 sysSpeak(text,id)}
const blobB64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)});
let rec=null;
$('mic').onclick=async()=>{if(rec&&rec.state==='recording')return rec.stop();stopSpeak();
 if(!cfg.keys.gemini)return toast('Sesle konuşmak için Gemini anahtarı gerekli (ücretsiz). Ayarlar > Yapay zeka.');
 try{const ms=await navigator.mediaDevices.getUserMedia({audio:true}),ch=[],mt=window.MediaRecorder&&MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?{mimeType:'audio/webm;codecs=opus'}:{};rec=new MediaRecorder(ms,mt);
  const ac=new(window.AudioContext||window.webkitAudioContext)(),an=ac.createAnalyser();an.fftSize=256;ac.createMediaStreamSource(ms).connect(an);const d=new Uint8Array(an.fftSize);
  const lv=()=>{if(!rec||rec.state!=='recording')return;an.getByteTimeDomainData(d);let m=0;d.forEach(x=>m=Math.max(m,Math.abs(x-128)));orb.style.setProperty('--lvl',Math.min(1,m/90));requestAnimationFrame(lv)};
  rec.ondataavailable=e=>ch.push(e.data);
  rec.onstop=async()=>{ms.getTracks().forEach(t=>t.stop());ac.close();$('mic').textContent='Konuş';orb.style.setProperty('--lvl',0);setOrb('thinking');const b=new Blob(ch,{type:rec.mimeType||'audio/webm'});
   if(b.size<3000){setOrb('');return toast('Ses çok kısa')}const r=await Core.geminiSTT(cfg,await blobB64(b),(b.type||'audio/webm').split(';')[0],nfetch);setOrb('');r.text?send(r.text):toast(r.error)};
  rec.start();setOrb('listening');$('mic').textContent='Bitir';lv();setTimeout(()=>{if(rec&&rec.state==='recording')rec.stop()},30000)}catch(e){toast('Mikrofon açılamadı: '+e.message)}};
// ---- bildirimler ----
async function resched(){const L=LN();if(!L)return;try{data.reminders=data.reminders.filter(x=>new Date(x.at)>Date.now());saveData();const p=await L.getPending();if(p.notifications.length)await L.cancel({notifications:p.notifications.map(n=>({id:n.id}))});
 const list=[...data.routines.map(Core.routineNotif),...data.reminders.map(x=>Core.oneOffNotif(x)),cfg.brief?Core.briefNotif():null].filter(Boolean);if(list.length)await L.schedule({notifications:list})}catch(e){toast('Bildirim kurulamadı: '+e.message)}}
async function askNotif(){const L=LN();if(!L)return toast('Bildirimler yalnızca telefon uygulamasında çalışır');try{const r=await L.requestPermissions();if(r.display!=='granted')toast('Bildirim izni verilmedi. Telefon ayarlarından açın.');
 try{const e=await L.checkExactNotificationSetting();if(e.exact_alarm!=='granted'){toast('Tam zamanında hatırlatma için "Alarmlar ve hatırlatıcılar" iznini açın.');await L.changeExactNotificationSetting()}}catch{}}catch(e){toast(e.message)}await resched()}
async function news(){const out=[];for(const k of String(cfg.topics||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,3)){try{const r=await nfetch('https://news.google.com/rss/search?q='+encodeURIComponent(k+' when:1d')+'&hl=tr&gl=TR&ceid=TR:tr');const x=await r.text();
 [...x.matchAll(/<item>[\s\S]*?<title>(.*?)<\/title>/g)].slice(0,3).forEach(m=>out.push(m[1].replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'")))}catch{}}return out}
async function doBrief(){tab('chat');if(busy)return;busy=true;setOrb('thinking');const t=await news(),day=new Date().getDay();
 const p=Core.briefPrompt('Günlük',{routines:data.routines.filter(r=>r.d===''||r.d===undefined||+r.d===day).map(r=>r.t+' '+r.text),open:data.tasks.filter(x=>!x.done).map(x=>x.title),done:data.tasks.filter(x=>x.done).map(x=>x.title),news:t});
 const r=await Core.agent({cfg,system:buildSystem(),history:[{role:'user',content:p}],tools:null,f:nfetch,exec});setOrb('');busy=false;if(r.error)return addMsg('err',r.error);addMsg('bot',r.text);if(cfg.speak)speak(r.text)}
// ---- rutin ekranı ----
const GUN=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
function renderRut(){const el=$('v-rut');
 el.innerHTML=`<h2>Rutin ve hatırlatmalar</h2><div class="card"><div class="row"><input id="rt" type="time"><select id="rd"><option value="">Her gün</option>${GUN.map((g,i)=>`<option value="${i}">${g}</option>`).join('')}</select></div><input id="rx" placeholder="Hatırlatma (ör. Spor, ders çalışma)"><button id="ra">Rutin ekle</button></div>`
 +data.routines.map(r=>`<div class="card row"><span>${esc(r.t)} ${esc(r.text)} <small>${r.d===''||r.d===undefined?'her gün':GUN[+r.d]}</small></span><button class="danger" data-rr="${r.id}">Sil</button></div>`).join('')
 +data.reminders.map(r=>`<div class="card row"><span>${esc(new Date(r.at).toLocaleString('tr-TR'))} ${esc(r.text)}</span><button class="danger" data-ro="${r.id}">Sil</button></div>`).join('')
 +`<h2>Görevler</h2><div class="row"><input id="ti" placeholder="Yeni görev"><button id="tb">Ekle</button></div>`
 +data.tasks.map(t=>`<div class="card row"><label style="margin:0"><input type="checkbox" data-tc="${t.id}" ${t.done?'checked':''}> ${esc(t.title)}</label><button class="danger" data-td="${t.id}">Sil</button></div>`).join('')
 +`<h2>Günlük brifing</h2><div class="card"><label><input type="checkbox" id="bb" ${cfg.brief?'checked':''}> Her akşam 21:00 bildirim gönder</label><input id="bt" value="${esc(cfg.topics)}" placeholder="Haber konuları (virgülle)"><div class="row"><button id="bn">Brifingi şimdi dinle</button><button id="np">Bildirim izni</button></div></div>`;
 $('ra').onclick=async()=>{if(!$('rt').value||!$('rx').value.trim())return toast('Saat ve metin gerekli');data.routines.push({id:uid(),t:$('rt').value,text:$('rx').value.trim(),d:$('rd').value});saveData();await resched();renderRut()};
 const dl=(a,k,i)=>el.querySelectorAll(a).forEach(b=>b.onclick=async()=>{data[k]=data[k].filter(x=>x.id!==b.dataset[i]);saveData();await resched();renderRut()});dl('[data-rr]','routines','rr');dl('[data-ro]','reminders','ro');dl('[data-td]','tasks','td');
 el.querySelectorAll('[data-tc]').forEach(c=>c.onchange=()=>{data.tasks.find(x=>x.id===c.dataset.tc).done=c.checked;saveData()});
 $('tb').onclick=()=>{if($('ti').value.trim()){data.tasks.push({id:uid(),title:$('ti').value.trim(),done:false});saveData();renderRut()}};
 $('bb').onchange=async()=>{cfg.brief=$('bb').checked;saveCfg();await resched()};$('bt').onchange=()=>{cfg.topics=$('bt').value;saveCfg()};$('bn').onclick=doBrief;$('np').onclick=askNotif}
// ---- araçlar ----
const SIMS=[['Mermi hareketi','projectile-motion'],['Kuvvet ve hareket','forces-and-motion-basics'],['Enerji parkı','energy-skate-park-basics'],['Elektrik devresi','circuit-construction-kit-dc'],['Yerçekimi ve yörünge','gravity-and-orbits'],['Maddenin halleri','states-of-matter'],['Kimyasal denklem','balancing-chemical-equations'],['pH ölçeği','ph-scale'],['Atom inşa et','build-an-atom'],['Teldeki dalga','wave-on-a-string'],['Doğru grafikleri','graphing-lines'],['Doğal seçilim','natural-selection']];
function renderTools(){const el=$('v-tools');el.innerHTML='<h2>Araçlar</h2>'+[['doc','Belge okuma','PDF veya fotoğraf: özetle, ders programı çıkar'],['kb','Bilgi tabanı','Notların ve belgelerin, sorularında aranır'],['img','Görsel üret','Yazdığın tarife göre resim'],['sim','Simülasyonlar','Fizik, kimya, matematik, biyoloji'],['draw','Havada çizim','Kamera ile parmağınla çiz']].map(t=>`<div class="card"><h3>${t[1]}</h3><p class="small">${t[2]}</p><button data-o="${t[0]}">Aç</button></div>`).join('');
 el.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>({doc:openDoc,kb:openKb,img:openImg,sim:openSim,draw:openDraw})[b.dataset.o]())}
const pick=(acc,cb)=>{const i=document.createElement('input');i.type='file';i.accept=acc;i.onchange=()=>{if(i.files[0])cb(i.files[0])};i.click()};
function openDoc(){openSub('Belge okuma',`<p class="small">Seçtiğin dosya okunmak üzere Google Gemini’ye gönderilir (Gemini anahtarı gerekir).</p><div class="chips"><button data-m="ozet">Özetle</button><button data-m="program">Ders programı çıkar</button><button data-m="kb">Bilgi tabanına ekle</button></div><pre class="res" id="dres">Bir işlem seç.</pre><button id="dsp" style="display:none">Seslendir</button>`,()=>{
 document.querySelectorAll('#subb [data-m]').forEach(b=>b.onclick=()=>pick('application/pdf,image/*,text/plain',async f=>{const m=b.dataset.m;if(f.size>15e6)return toast('Dosya 15 MB’tan büyük');if(!confirm('Bu dosya okunmak için Google Gemini’ye gönderilecek. Devam edilsin mi?'))return;
  $('dres').textContent='Okunuyor…';const r=await Core.geminiDoc(cfg,m,await blobB64(f),f.type||'application/pdf',nfetch);if(r.error)return $('dres').textContent=r.error;
  if(m==='program'){const a=Core.parseProgram(r.text);if(!a||!a.length)return $('dres').textContent='Program tablosu anlaşılamadı. Daha net bir fotoğraf dene.';let n=0;a.forEach(x=>{if(!data.routines.some(y=>y.t===x.t&&y.text===x.text&&y.d===x.d)){data.routines.push({id:uid(),...x});n++}});saveData();await resched();$('dres').textContent=n+' ders hatırlatması eklendi (Rutin sekmesinde görürsün).';return}
  if(m==='kb'){const kb=await DB.get('kb',[]);const c=Core.kbChunks(r.text);if(c.length)kb.push({id:uid(),name:f.name||'Belge',chunks:c});await DB.set('kb',kb);$('dres').textContent='Bilgi tabanına eklendi ('+c.length+' parça).';return}
  $('dres').textContent=r.text;$('dsp').style.display='inline-block';$('dsp').onclick=()=>speak(r.text)}))})}
async function openKb(){const kb=await DB.get('kb',[]);openSub('Bilgi tabanı',`<div class="card"><input id="kn" placeholder="Başlık"><textarea id="kx" rows="4" placeholder="Not veya metin yapıştır"></textarea><div class="row"><button id="ka">Ekle</button><button id="kf">Metin dosyası</button></div></div>`+(kb.length?kb.map(d=>`<div class="card row"><span><b>${esc(d.name)}</b> <small>${d.chunks.length} parça</small></span><button class="danger" data-k="${d.id}">Sil</button></div>`).join(''):'<p class="small">Henüz belge yok. Eklediklerini sohbette sorabilirsin; arama telefonunda yapılır.</p>'),()=>{
 const add=async(n,t)=>{const c=Core.kbChunks(t);if(!c.length)return toast('Metin boş');const k=await DB.get('kb',[]);k.push({id:uid(),name:n||'Not',chunks:c});await DB.set('kb',k);closeSub(false);setTimeout(openKb,50)};
 $('ka').onclick=()=>add($('kn').value,$('kx').value);$('kf').onclick=()=>pick('text/plain,.md,.csv',f=>{const r=new FileReader();r.onload=()=>add(f.name,r.result);r.readAsText(f)});
 document.querySelectorAll('#subb [data-k]').forEach(b=>b.onclick=async()=>{await DB.set('kb',(await DB.get('kb',[])).filter(d=>d.id!==b.dataset.k));closeSub(false);setTimeout(openKb,50)})})}
function openImg(){openSub('Görsel üret',`<p class="small">Gemini anahtarı gerekir. Ücretsiz kotada görsel üretimi olmayabilir.</p><textarea id="ip" rows="3" placeholder="Ne çizilsin? (ör. gün batımında bir tilki)"></textarea><button id="ig">Üret</button><div id="io"></div>`,()=>{$('ig').onclick=async()=>{if(!$('ip').value.trim())return;$('io').textContent='Üretiliyor…';const r=await Core.geminiImage(cfg,$('ip').value,nfetch);if(r.error)return $('io').textContent=r.error;$('io').innerHTML='<img style="width:100%;border-radius:10px;margin-top:10px" src="data:'+r.mime+';base64,'+r.b64+'"><p class="small">Kaydetmek için ekran görüntüsü al.</p>'}})}
// ---- simülasyonlar ----
const OS={
 mermi:{ad:'Mermi hareketi',c:[['aci','Açı (°)',5,85,45],['hiz','Hız (m/s)',5,40,20],['g','Yerçekimi',2,20,9.8]],f(x,w,h,t,v){const a=v.aci*Math.PI/180,vx=v.hiz*Math.cos(a),vy=v.hiz*Math.sin(a),T=2*vy/v.g,R=vx*T,H=vy*vy/(2*v.g),s=Math.min((w-80)/Math.max(R,1),(h-100)/Math.max(H,1)),P=q=>[40+vx*q*s,h-40-(vy*q-.5*v.g*q*q)*s];
  x.beginPath();for(let i=0;i<=60;i++){const p=P(T*i/60);i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])}x.stroke();const p=P(Math.min(t%(T+1),T));x.beginPath();x.arc(p[0],p[1],8,0,7);x.fill();x.fillText('Menzil '+R.toFixed(1)+' m, yükseklik '+H.toFixed(1)+' m, süre '+T.toFixed(2)+' s',12,24)}},
 sarkac:{ad:'Sarkaç',c:[['L','Uzunluk (m)',.5,3,1.5],['a0','Açı (°)',5,80,30],['g','Yerçekimi',2,20,9.8]],f(x,w,h,t,v){const th=v.a0*Math.PI/180*Math.cos(Math.sqrt(v.g/v.L)*t),len=v.L*(h-100)/3.2,bx=w/2+len*Math.sin(th),by=40+len*Math.cos(th);x.beginPath();x.moveTo(w/2,40);x.lineTo(bx,by);x.stroke();x.beginPath();x.arc(bx,by,16,0,7);x.fill();x.fillText('Periyot '+(2*Math.PI*Math.sqrt(v.L/v.g)).toFixed(2)+' s',12,24)}},
 gaz:{ad:'Gaz',c:[['sic','Sıcaklık',.3,3,1],['hac','Hacim',.3,1,1]],init(){this.P=Array.from({length:70},()=>({x:Math.random()*150,y:Math.random()*250,a:Math.random()*6.28}));this.hit=0;this.sec=0;this.pr=0},
  f(x,w,h,t,v){const W=(w-40)*v.hac,H=h-60,sp=2.2*v.sic;x.strokeRect(20,20,W,H);for(const p of this.P){p.x+=Math.cos(p.a)*sp;p.y+=Math.sin(p.a)*sp;if(p.x<0){p.x=0;p.a=Math.PI-p.a}if(p.x>W){p.x=W;p.a=Math.PI-p.a;this.hit++}if(p.y<0){p.y=0;p.a=-p.a}if(p.y>H){p.y=H;p.a=-p.a}x.beginPath();x.arc(20+p.x,20+p.y,4,0,7);x.fill()}
  if(t-this.sec>1){this.pr=this.hit;this.hit=0;this.sec=t}x.fillText('Basınç (çarpma/sn): '+this.pr,12,h-12)}},
 dalga:{ad:'Dalga',c:[['l','Dalga boyu',20,80,40],['d','Kaynak aralığı',40,300,120]],f(x,w,h,t,v){const k=6.28/v.l,cx=w/2,y0=h/2;for(let i=0;i<w;i+=8)for(let j=0;j<h;j+=8){const u=(Math.sin(k*Math.hypot(i-cx+v.d/2,j-y0)-t*4)+Math.sin(k*Math.hypot(i-cx-v.d/2,j-y0)-t*4))/2;x.fillStyle='rgba(25,211,255,'+Math.abs(u)+')';x.fillRect(i,j,8,8)}x.fillStyle='#fff';x.fillText('Parlak: güçlenir, koyu: söner',12,24)}}};
let raf=0;
function openSim(){openSub('Simülasyonlar',`<h3>Kendi simülasyonlarımız</h3><div class="chips">${Object.keys(OS).map(k=>`<button data-o="${k}">${OS[k].ad}</button>`).join('')}</div><div id="ow" style="display:none;margin-top:10px"><canvas id="ocv" width="360" height="360"></canvas><div id="oc"></div></div><h3>PhET (internet gerekir)</h3><div class="chips">${SIMS.map((s,i)=>`<button data-s="${i}">${s[0]}</button>`).join('')}</div><iframe id="sf" style="display:none;margin-top:10px" allowfullscreen></iframe>`,()=>{
 document.querySelectorAll('#subb [data-o]').forEach(b=>b.onclick=()=>{cancelAnimationFrame(raf);$('sf').style.display='none';$('ow').style.display='block';const s=OS[b.dataset.o],v={};
  $('oc').innerHTML=s.c.map(c=>`<label>${c[1]}<input type="range" min="${c[2]}" max="${c[3]}" step="any" value="${c[4]}" data-k="${c[0]}"></label>`).join('');$('oc').querySelectorAll('input').forEach(i=>{v[i.dataset.k]=+i.value;i.oninput=()=>v[i.dataset.k]=+i.value});
  const cv=$('ocv'),x=cv.getContext('2d');s.init&&s.init();const t0=performance.now();(function f(){x.clearRect(0,0,cv.width,cv.height);x.fillStyle='#fff';x.strokeStyle=cfg.theme;x.font='14px system-ui';s.f(x,cv.width,cv.height,(performance.now()-t0)/1000,v);raf=requestAnimationFrame(f)})()});
 document.querySelectorAll('#subb [data-s]').forEach(b=>b.onclick=()=>{cancelAnimationFrame(raf);$('ow').style.display='none';const n=SIMS[b.dataset.s][1],f=$('sf');f.style.display='block';f.src='https://phet.colorado.edu/sims/html/'+n+'/latest/'+n+'_all.html?locale=tr'})},()=>cancelAnimationFrame(raf))}
// ---- havada çizim ----
function openDraw(){let dh=null,st=null,draf=0,last=null,col=cfg.theme,fist=0;
 openSub('Havada çizim',`<p class="small" id="dst">Kamera ve el takibi için internet gerekir (model bir kez iner). Görüntü telefondan çıkmaz.</p><div class="chips"><button id="dg">Kamerayı başlat</button><button id="dc2">Temizle</button>${['#19d3ff','#ff4d5e','#ffc247','#2dffb0','#ffffff'].map(c=>`<button data-col="${c}" style="background:${c};width:38px;height:38px;padding:0"></button>`).join('')}</div>
 <div id="dw" style="position:relative;width:100%;aspect-ratio:3/4;background:#000;border-radius:10px;overflow:hidden;margin-top:10px"><video id="dv" playsinline muted style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1);opacity:.55"></video><canvas id="dc" width="480" height="640" style="position:absolute;inset:0;width:100%;height:100%;border:0"></canvas><div id="dcur" style="position:absolute;width:16px;height:16px;margin:-8px;border:2px solid #fff;border-radius:50%;pointer-events:none;display:none"></div></div>`,()=>{
  document.querySelectorAll('#subb [data-col]').forEach(b=>b.onclick=()=>col=b.dataset.col);$('dc2').onclick=()=>{const c=$('dc');c.getContext('2d').clearRect(0,0,c.width,c.height)};
  const loop=()=>{const v=$('dv');if(dh&&v&&v.readyState>=2){const r=dh.detectForVideo(v,performance.now()),L=r.landmarks&&r.landmarks[0],c=$('dc'),x=c.getContext('2d'),cur=$('dcur');
   if(L){const up=(a,b)=>L[a].y<L[b].y,i=up(8,6),m=up(12,10),rg=up(16,14),p=up(20,18),px=(1-L[8].x)*c.width,py=L[8].y*c.height;cur.style.display='block';cur.style.left=(1-L[8].x)*100+'%';cur.style.top=L[8].y*100+'%';
    if(i&&!m&&!rg&&!p){fist=0;if(last){x.strokeStyle=col;x.lineWidth=6;x.lineCap='round';x.beginPath();x.moveTo(last[0],last[1]);x.lineTo(px,py);x.stroke()}last=[px,py]}
    else{last=null;if(!i&&!m&&!rg&&!p){if(++fist>30){x.clearRect(0,0,c.width,c.height);fist=0}}else fist=0}}else{last=null;cur.style.display='none'}}draf=requestAnimationFrame(loop)};
  $('dg').onclick=async()=>{const s=$('dst');try{s.textContent='Model yükleniyor (internet gerekir)…';const B='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',M=await import(B+'/vision_bundle.mjs'),fs=await M.FilesetResolver.forVisionTasks(B+'/wasm');
   dh=await M.HandLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},runningMode:'VIDEO',numHands:1});
   st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}}});const v=$('dv');v.srcObject=st;await v.play();const c=$('dc');c.width=v.videoWidth||480;c.height=v.videoHeight||640;$('dw').style.aspectRatio=c.width+'/'+c.height;
   s.textContent='Sadece işaret parmağın havada: çizer. İşaret ve orta parmak: sadece imleç. Yumruğu 1 saniye tut: siler.';loop()}catch(e){s.textContent='Başlatılamadı: '+e.message}}},
  ()=>{cancelAnimationFrame(draf);if(st)st.getTracks().forEach(t=>t.stop())})}
// ---- ayarlar ----
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
function renderSet(){const el=$('v-set'),P=Core.PROV;
 el.innerHTML=`<h2>Yapay zeka</h2><div class="card"><label>Sağlayıcı<select id="sp">${Object.keys(P).map(k=>`<option value="${k}" ${cfg.provider===k?'selected':''}>${P[k].name}</option>`).join('')}</select></label><label>API anahtarı <span class="small" id="sl"></span><input id="sk" type="password" autocomplete="off"></label><label>Model (boşsa varsayılan)<input id="sm"></label>
 <label>Gemini anahtarı (ses, belge ve görsel için) <span class="small">aistudio.google.com/apikey</span><input id="sg" type="password" autocomplete="off" value="${esc(cfg.keys.gemini||'')}"></label></div>
 <h2>Ses ve görünüm</h2><div class="card"><label><input type="checkbox" id="ss" ${cfg.speak?'checked':''}> Cevapları sesli oku</label><label>Ses motoru<select id="st"><option value="auto" ${cfg.tts==='auto'?'selected':''}>Gemini sesi (anahtar varsa), yoksa telefon sesi</option><option value="system" ${cfg.tts==='system'?'selected':''}>Telefon sesi</option></select></label>
 <label>Gemini sesi<select id="sv">${['Charon','Orus','Fenrir','Puck','Algieba','Alnilam','Schedar','Kore','Aoede','Leda','Zephyr'].map(v=>`<option ${cfg.gVoice===v?'selected':''}>${v}</option>`).join('')}</select></label><button id="sd">Sesi dene</button>
 <label>Hitap (isteğe bağlı)<input id="sh" value="${esc(cfg.hitap)}" placeholder="Ör. Efendim, Ali"></label><label>Tema<select id="sth">${[['#19d3ff','Siyan'],['#ffc247','Altın'],['#ff4d5e','Kızıl'],['#2dffb0','Zümrüt'],['#b68cff','Mor']].map(c=>`<option value="${c[0]}" ${cfg.theme===c[0]?'selected':''}>${c[1]}</option>`).join('')}</select></label></div>
 <h2>Kilit</h2><div class="card"><input id="p0" type="password" inputmode="numeric" placeholder="Mevcut PIN (varsa)"><input id="p1" type="password" inputmode="numeric" placeholder="Yeni PIN (4-6 rakam)"><div class="row"><button id="ps">PIN kaydet</button><button id="pr" class="danger">PIN kaldır</button></div></div>
 <h2>Hafıza</h2><div class="card">${data.memory.length?data.memory.map((m,i)=>`<div class="row"><span>${esc(m)}</span><button class="danger" data-mm="${i}">Sil</button></div>`).join(''):'<p class="small">Asistan senin söylediğin önemli şeyleri burada tutar.</p>'}</div>
 <h2>Veri ve gizlilik</h2><div class="card"><p class="small">Anahtarların ve verilerin yalnızca bu telefonda saklanır. Mesajların seçtiğin yapay zeka sağlayıcısına gönderilir. Uygulamanın kendi sunucusu yoktur.</p><div class="row"><button id="cc">Sohbeti temizle</button><button id="cr" class="danger">Tüm verileri sil</button></div></div>`;
 const pv=()=>{$('sk').value=cfg.keys[cfg.provider]||'';$('sm').value=cfg.models[cfg.provider]||'';$('sm').placeholder=P[cfg.provider].model;$('sl').textContent=P[cfg.provider].link};pv();
 $('sp').onchange=()=>{cfg.provider=$('sp').value;saveCfg();pv()};$('sk').onchange=()=>{cfg.keys[cfg.provider]=$('sk').value.trim();saveCfg()};$('sm').onchange=()=>{cfg.models[cfg.provider]=$('sm').value.trim();saveCfg()};$('sg').onchange=()=>{cfg.keys.gemini=$('sg').value.trim();saveCfg();if(cfg.provider==='gemini')$('sk').value=cfg.keys.gemini};
 $('ss').onchange=()=>{cfg.speak=$('ss').checked;saveCfg()};$('st').onchange=()=>{cfg.tts=$('st').value;saveCfg()};$('sv').onchange=()=>{cfg.gVoice=$('sv').value;saveCfg()};$('sh').onchange=()=>{cfg.hitap=$('sh').value.trim();saveCfg()};$('sth').onchange=()=>{cfg.theme=$('sth').value;saveCfg();applyTheme()};
 $('sd').onclick=()=>speak('Merhaba, ben '+Core.APP+'. Sesim böyle.');
 const chk=async()=>!cfg.pinHash||await sha(cfg.pinSalt+$('p0').value)===cfg.pinHash;
 $('ps').onclick=async()=>{if(!await chk())return toast('Mevcut PIN yanlış');const p=$('p1').value;if(!/^\d{4,6}$/.test(p))return toast('PIN 4-6 rakam olmalı');cfg.pinSalt=uid();cfg.pinHash=await sha(cfg.pinSalt+p);saveCfg();toast('PIN kaydedildi');$('p0').value=$('p1').value=''};
 $('pr').onclick=async()=>{if(!await chk())return toast('Mevcut PIN yanlış');delete cfg.pinHash;delete cfg.pinSalt;saveCfg();toast('PIN kaldırıldı')};
 el.querySelectorAll('[data-mm]').forEach(b=>b.onclick=()=>{data.memory.splice(+b.dataset.mm,1);saveData();renderSet()});
 $('cc').onclick=()=>{data.hist=[];saveData();$('msgs').innerHTML='';toast('Sohbet temizlendi')};
 $('cr').onclick=async()=>{if(!confirm('Tüm veriler (anahtarlar, rutinler, bilgi tabanı) silinecek. Emin misin?'))return;const L=LN();if(L)try{const p=await L.getPending();if(p.notifications.length)await L.cancel({notifications:p.notifications.map(n=>({id:n.id}))})}catch{}localStorage.clear();indexedDB.deleteDatabase('kv');location.reload()}}
// ---- kilit ve ilk açılış ----
let fails=0,until=0,hiddenAt=0;
const lockNow=()=>{if(cfg.pinHash){$('lock').classList.add('on');$('lp').value=''}};
$('lg').onclick=async()=>{if(fails>=5&&Date.now()<until)return toast('Biraz bekleyin');if(await sha(cfg.pinSalt+$('lp').value)===cfg.pinHash){$('lock').classList.remove('on');fails=0}else{if(++fails>=5)until=Date.now()+30000;toast('Hatalı PIN');$('lp').value=''}};$('lp').onkeydown=e=>{if(e.key==='Enter')$('lg').click()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now();else if(cfg.pinHash&&Date.now()-hiddenAt>30000)lockNow()});
function onboard(){const P=Core.PROV;$('ob-p').innerHTML=Object.keys(P).map(k=>`<option value="${k}">${P[k].name}</option>`).join('');const l=()=>$('ob-l').textContent='Anahtarı buradan alabilirsin: '+(P[$('ob-p').value]||P.gemini).link;l();$('ob-p').onchange=l;
 $('ob-go').onclick=async()=>{const k=$('ob-k').value.trim();if(!k)return toast('Anahtarı yapıştır');cfg.provider=$('ob-p').value;cfg.keys[cfg.provider]=k;saveCfg();$('onb').classList.remove('on');await askNotif()};$('onb').classList.add('on')}
// ---- başlangıç ----
applyTheme();data.hist.slice(-12).forEach(m=>addMsg(m.role==='user'?'user':'bot',m.content));
if(!Object.values(cfg.keys).some(Boolean))onboard();lockNow();resched();
{const L=LN();if(L)try{L.addListener('localNotificationActionPerformed',e=>{if(e.notification&&e.notification.extra&&e.notification.extra.brief)doBrief()})}catch{}}
