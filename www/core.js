(function(g){
const APP='Kıvılcım';
const PROV={
 gemini:{name:'Gemini',url:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-2.0-flash',link:'aistudio.google.com/apikey (ücretsiz)'},
 openrouter:{name:'OpenRouter (tüm modeller)',url:'https://openrouter.ai/api/v1',model:'meta-llama/llama-3.3-70b-instruct:free',link:'openrouter.ai/keys'},
 openai:{name:'OpenAI',url:'https://api.openai.com/v1',model:'gpt-4o-mini',link:'platform.openai.com/api-keys'},
 groq:{name:'Groq',url:'https://api.groq.com/openai/v1',model:'llama-3.3-70b-versatile',link:'console.groq.com/keys'},
 anthropic:{name:'Claude',url:'https://api.anthropic.com/v1',model:'claude-sonnet-4-5',link:'console.anthropic.com'}};
const sj=s=>{try{return typeof s==='string'?JSON.parse(s||'{}'):s||{}}catch{return{}}};
const T=(name,description,p={},req=[])=>({type:'function',function:{name,description,parameters:{type:'object',properties:Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{type:'string',description:v}])),required:req}}});
const TOOLS=[
 T('add_reminder','Tek seferlik hatırlatma kur',{text:'ne hatırlatılsın',when:'yerel tarih ve saat, biçim YYYY-MM-DDTHH:MM'},['text','when']),
 T('add_routine','Tekrarlayan hatırlatma veya rutin ekle',{text:'metin',time:'HH:MM (24 saat)',day:'boş=her gün; 0=Pazar, 1=Pazartesi ... 6=Cumartesi'},['text','time']),
 T('add_task','Görev listesine görev ekle',{title:'görev'},['title']),
 T('remember','Kullanıcının söylediği kalıcı ve önemli bir bilgiyi hafızaya kaydet',{fact:'bilgi'},['fact']),
 T('kb_search','Kullanıcının bilgi tabanında (yüklediği belge ve notlar) ara',{query:'aranacak konu'},['query']),
 T('make_image','Görsel üret (Gemini anahtarı gerekir)',{prompt:'ayrıntılı tarif, tercihen İngilizce'},['prompt'])];
async function chat(cfg,messages,tools,f){const id=cfg.provider,p=PROV[id];if(!p)return{error:'Bilinmeyen sağlayıcı'};const key=(cfg.keys||{})[id];
 if(!key)return{error:p.name+' anahtarı yok. Ayarlar > Yapay zeka bölümünden girin.'};const model=(cfg.models||{})[id]||p.model;
 const go=t=>f(p.url+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,...(id==='anthropic'?{'anthropic-version':'2023-06-01'}:{})},body:JSON.stringify({model,messages,...(t?{tools:t,tool_choice:'auto'}:{})})});
 let r;try{r=await go(tools);if(r.status===400&&tools)r=await go(null)}catch{return{error:p.name+'’a erişemiyorum (internet bağlantısı var mı?)'}}
 if(!r.ok){let t='';try{t=(await r.text()).slice(0,200)}catch{}return{error:r.status===401||r.status===403?p.name+' anahtarı geçersiz ya da yetkisiz ('+r.status+')':r.status===429?p.name+': kota doldu ya da çok sık istek (429)':p.name+' '+r.status+': '+t}}
 let j;try{j=await r.json()}catch{return{error:p.name+': cevap okunamadı'}}const m=j.choices&&j.choices[0]&&j.choices[0].message;if(!m)return{error:p.name+': boş cevap'};
 return{message:{role:'assistant',content:m.content||'',tool_calls:(m.tool_calls||[]).map(x=>({id:x.id,function:{name:x.function.name,arguments:sj(x.function.arguments)}})),_raw:m}}}
async function agent(o){const m=[{role:'system',content:o.system},...o.history];
 for(let i=0;i<(o.max||6);i++){const r=await chat(o.cfg,m,o.tools,o.f);if(r.error)return{error:r.error};m.push(r.message._raw||r.message);const tc=r.message.tool_calls;
  if(!tc.length)return{text:(r.message.content||'').trim()||'(boş cevap)'};
  for(const c of tc){let out;try{out=await o.exec(c.function.name,c.function.arguments)}catch(e){out='Hata: '+e.message}m.push({role:'tool',tool_call_id:c.id,name:c.function.name,content:String(out).slice(0,4000)})}}
 return{text:'İşlem çok uzadı, durdurdum.'}}
// ---- bilgi tabanı (yerel arama) ----
const tokz=s=>(String(s).toLocaleLowerCase('tr').match(/[\p{L}\p{N}]{2,}/gu)||[]).map(w=>w.slice(0,5));
function kbChunks(text){text=String(text);const ch=[];let i=0;while(i<text.length){let e=Math.min(text.length,i+700);if(e<text.length){const p=text.lastIndexOf('. ',e);if(p>i+300)e=p+1}ch.push(text.slice(i,e).trim());i=e}return ch.filter(Boolean)}
function kbSearch(docs,q,k=4){const all=[];docs.forEach(d=>d.chunks.forEach(c=>all.push({n:d.name,c,t:tokz(c)})));if(!all.length)return'Bilgi tabanı boş.';
 const qt=[...new Set(tokz(q))],N=all.length,df={};qt.forEach(w=>df[w]=all.filter(d=>d.t.includes(w)).length);
 const sc=all.map(d=>({d,s:qt.reduce((a,w)=>{const tf=d.t.filter(x=>x===w).length;return a+(tf?(1+Math.log(tf))*Math.log(1+N/(1+df[w])):0)},0)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,k);
 return sc.length?sc.map(x=>`[${x.d.n}] ${x.d.c}`).join('\n---\n'):'İlgili kayıt bulunamadı.'}
// ---- bildirimler ----
const hid=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)%2000000000+1};
function routineNotif(r){const[h,mi]=String(r.t).split(':').map(Number);if(!(h>=0&&h<24&&mi>=0&&mi<60))return null;const on={hour:h,minute:mi};if(r.d!==undefined&&r.d!==''&&r.d!==null)on.weekday=(+r.d)+1;return{id:hid('r'+r.id),title:APP,body:r.text,schedule:{on,allowWhileIdle:true}}}
function oneOffNotif(x,now=Date.now()){const t=new Date(x.at).getTime();if(!(t>now))return null;return{id:hid('o'+x.id),title:APP,body:x.text,schedule:{at:new Date(t),allowWhileIdle:true}}}
const briefNotif=()=>({id:777,title:'Günlük brifing',body:'Brifingin hazır. Dokun ve dinle.',extra:{brief:true},schedule:{on:{hour:21,minute:0},allowWhileIdle:true}});
// ---- Gemini yardımcıları (ses, görsel, belge) ----
async function gem(cfg,model,body,f){const key=(cfg.keys||{}).gemini;if(!key)return{error:'Bu özellik için Gemini anahtarı gerekir (ücretsiz). Ayarlar > Yapay zeka.'};
 try{const r=await f('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(j.error)return{error:j.error.message||'Gemini hatası'};return{j}}catch{return{error:'Gemini’ye erişemiyorum (internet?)'}}}
const mdl=(cfg,k,d)=>((cfg.models||{})['gemini_'+k])||d;
async function geminiSTT(cfg,b64,mime,f){const r=await gem(cfg,mdl(cfg,'stt','gemini-2.0-flash'),{contents:[{parts:[{text:'Bu Türkçe konuşmayı aynen yazıya dök. Sadece metni yaz.'},{inline_data:{mime_type:mime||'audio/webm',data:b64}}]}]},f);if(r.error)return r;
 const t=r.j.candidates&&r.j.candidates[0]&&r.j.candidates[0].content.parts.map(p=>p.text||'').join('').trim();return t?{text:t}:{error:'Ses anlaşılamadı'}}
function pcmToWavB64(b64){const bin=atob(b64),n=bin.length,buf=new Uint8Array(44+n),dv=new DataView(buf.buffer);const W=(o,s)=>{for(let i=0;i<s.length;i++)buf[o+i]=s.charCodeAt(i)};
 W(0,'RIFF');dv.setUint32(4,36+n,true);W(8,'WAVEfmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,24000,true);dv.setUint32(28,48000,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);W(36,'data');dv.setUint32(40,n,true);
 for(let i=0;i<n;i++)buf[44+i]=bin.charCodeAt(i);let s='';for(let i=0;i<buf.length;i+=8192)s+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));return btoa(s)}
async function geminiTTS(cfg,text,f){const r=await gem(cfg,mdl(cfg,'tts','gemini-2.5-flash-preview-tts'),{contents:[{parts:[{text:'Say calmly in a warm, natural voice, in Turkish: '+text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:cfg.gVoice||'Charon'}}}}},f);if(r.error)return r;
 const p=r.j.candidates&&r.j.candidates[0]&&r.j.candidates[0].content.parts.find(x=>x.inlineData);return p?{b64:pcmToWavB64(p.inlineData.data),mime:'audio/wav'}:{error:'Ses üretilemedi'}}
async function geminiImage(cfg,prompt,f){const r=await gem(cfg,mdl(cfg,'img','gemini-2.5-flash-image'),{contents:[{parts:[{text:prompt}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}},f);if(r.error)return r;
 const p=r.j.candidates&&r.j.candidates[0]&&r.j.candidates[0].content.parts.find(x=>x.inlineData);return p?{b64:p.inlineData.data,mime:p.inlineData.mimeType||'image/png'}:{error:'Görsel üretilemedi (ücretsiz kota olmayabilir)'}}
const DOCQ={ozet:'Bu belgeyi Türkçe, öz ve maddeler halinde özetle. Önemli tarih, sınav ve yapılacakları ayrıca listele.',program:'Bu belgedeki haftalık ders programını çıkar. SADECE JSON dizi döndür: [{"gun":1,"saat":"09:00","ders":"Matematik"}]. gun: Pazar=0, Pazartesi=1, ... Cumartesi=6. saat 24 saat HH:MM. Başka hiçbir metin yazma.',kb:'Bu belgedeki tüm metni dili değiştirmeden aynen yaz.'};
async function geminiDoc(cfg,mode,b64,mime,f){const r=await gem(cfg,mdl(cfg,'doc','gemini-2.0-flash'),{contents:[{parts:[{text:DOCQ[mode]},{inline_data:{mime_type:mime,data:b64}}]}]},f);if(r.error)return r;
 const t=r.j.candidates&&r.j.candidates[0]&&r.j.candidates[0].content.parts.map(p=>p.text||'').join('');return t?{text:t}:{error:'Belge okunamadı'}}
function parseProgram(text){let a;try{a=JSON.parse(String(text).replace(/```json|```/g,'').trim())}catch{return null}if(!Array.isArray(a))return null;
 return a.filter(x=>x&&x.saat&&x.ders&&/^\d{1,2}:\d{2}$/.test(String(x.saat))&&x.gun>=0&&x.gun<=6).map(x=>({t:String(x.saat).padStart(5,'0'),text:'Ders: '+x.ders,d:String(x.gun)}))}
function splitSpeech(t){return(String(t).match(/[^.!?\n]+[.!?]*/g)||[String(t)]).map(x=>x.trim()).filter(Boolean).reduce((a,s)=>{const l=a[a.length-1];l&&l.length+s.length<160?a[a.length-1]=l+' '+s:a.push(s);return a},[])}
function briefPrompt(kind,d){return`${kind} kişisel brifing yaz. Sesli okunacak, kısa, Türkçe, samimi. Bölümler: "Bugün" (rutin ve görevler), "Haberler" (aşağıdaki başlıklardan en önemli 3-4 tanesi, uydurma). Veri yoksa kısaca söyle, uydurma.\nBugünün rutinleri: ${d.routines.join(', ')||'yok'}\nAçık görevler: ${d.open.join(', ')||'yok'}\nTamamlanan görevler: ${d.done.join(', ')||'yok'}\nHaber başlıkları:\n${d.news.join('\n')||'yok'}`}
const api={APP,PROV,TOOLS,chat,agent,tokz,kbChunks,kbSearch,hid,routineNotif,oneOffNotif,briefNotif,geminiSTT,geminiTTS,geminiImage,geminiDoc,pcmToWavB64,parseProgram,splitSpeech,briefPrompt};
if(typeof module!=='undefined')module.exports=api;else g.Core=api})(typeof window!=='undefined'?window:globalThis);
