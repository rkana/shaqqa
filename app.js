'use strict';
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const CATS=['كهرباء','صحية','بلاط وسيراميك','دهان','نجارة','ألمنيوم','أخرى'],ROOMS=['الشقة كلها','الصالون','المطبخ','الحمام','غرفة النوم'];
const KIND={mat:'مواد',lab:'أجرة يد',pay:'دفعة'},CUR={USD:'دولار',SYP:'ليرة جديدة',OLD:'ليرة قديمة'},NAME={con:'المتعهد',own:'صاحب الشقة'};
let db,items=new Map(),role=null,edit=null,media=null,timer;
const idb=(mode,f)=>new Promise((ok,no)=>{const t=db.transaction('items',mode),r=f(t.objectStore('items'));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)});
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('kiswa',1);r.onupgradeneeded=()=>r.result.createObjectStore('items',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const uid=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');
const say=t=>{$('msg').textContent=t;$('msg').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('msg').hidden=true,6000)};
async function store(list){await idb('readwrite',s=>{list.forEach(x=>s.put(x))});list.forEach(x=>items.set(x.id,x))}
const stamp=(x,old)=>({...x,upd:Math.max(Date.now(),(old?.upd||0)+1),dirty:1});
const logRow=text=>stamp({id:uid(),t:'log',text,date:today()});
const today=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')};
const of=t=>[...items.values()].filter(x=>x.t==t),rows=()=>of('row');
const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:2}),plain=(n,c)=>num(n)+' '+CUR[c],money=(n,c)=>`<bdi>${n<0?'ناقص ':''}${plain(Math.abs(n),c)}</bdi>`;
const day=d=>d.split('-').reverse().map(Number).join('/');
const sum=(c,f)=>rows().filter(r=>!r.void&&r.cur==c&&f(r)).reduce((a,r)=>a+r.amt,0);
const urls=new Map(),src=m=>{if(m.data)return m.data;if(!urls.has(m.id))urls.set(m.id,URL.createObjectURL(m.blob));return urls.get(m.id)};

function draw(){
  $('who').hidden=!!role;$('sub').textContent=role?'هذا الهاتف: '+NAME[role]:'';
  const T=Object.keys(CUR).map(c=>{const p=sum(c,r=>r.kind=='pay'),s=sum(c,r=>r.kind!='pay');return{c,p,s}}).filter(t=>t.p||t.s);
  $('bal').innerHTML=T.map((t,i)=>`<span style="display:block;font-size:${i?'.5em':'1em'}">${money(t.p-t.s,t.c)}</span>`).join('')||'0';
  $('nums').innerHTML=[['استلم','p'],['صرف','s']].map(([l,k])=>`<div>${l}${T.map(t=>`<b>${money(t[k],t.c)}</b>`).join('')||'<b>0</b>'}</div>`).join('');
  const n=[...items.values()].filter(x=>x.dirty&&!x.blob&&x.t!='log').length;
  $('send').textContent=n?`إرسال الجديد بالواتس آب (${n})`:'لا يوجد جديد للإرسال';$('send').disabled=!n;$('send').style.opacity=n?1:.55;
  $('cats').innerHTML=Object.keys(CUR).map(c=>{const a=CATS.map(k=>[k,sum(c,r=>r.kind!='pay'&&r.cat==k)]).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]);return a.map(([k,v])=>`<div class="bar"><span>${k}</span><b>${money(v,c)}</b><i style="--w:${v/a[0][1]*100}%"></i></div>`).join('')}).join('');
  $('catbox').hidden=!$('cats').innerHTML;
  const med=of('med').filter(m=>!m.void).sort((a,b)=>a.upd-b.upd);
  $('rooms').innerHTML=ROOMS.slice(1).map((r,i)=>`<div><b>${r}</b><div class="pair">${[0,1].map(a=>`<div class="gal">${med.filter(m=>m.room==r&&m.after==a).map(m=>`<div>${m.blob?`<video src="${src(m)}" controls playsinline preload="metadata"></video>`:`<img src="${src(m)}" alt="${r}، ${a?'بعد':'قبل'}" loading="lazy">`}<button data-del="${esc(m.id)}">إزالة</button></div>`).join('')}<label class="pick">${a?'أضف «بعد»':'أضف «قبل»'}<input type="file" accept="image/*,video/*" data-room="${i+1}" data-after="${a}" id="g-${i}-${a}"></label></div>`).join('')}</div></div>`).join('');
  $('log').innerHTML=of('log').sort((a,b)=>b.upd-a.upd).slice(0,100).map(l=>`<li>${esc(l.text)}<small>${day(l.date)}</small></li>`).join('')||'<li>لا تغييرات بعد.</li>';
  list();
}
function list(){
  const q=$('q').value.trim(),a=rows().filter(r=>!q||[r.txt,r.cat,r.room,KIND[r.kind]].join(' ').includes(q)).sort((x,y)=>y.date.localeCompare(x.date)||y.upd-x.upd);
  $('list').innerHTML=a.map(r=>`<button class="it ${r.void?'void':''}" data-id="${esc(r.id)}"><b>${esc(r.txt)}</b><span class="m ${r.kind=='pay'?'in':''}">${money(r.amt,r.cur)}</span><small>${[KIND[r.kind],r.cat,r.room,r.data&&'معها صورة',r.void&&'ملغاة'].filter(Boolean).map(esc).join('، ')}</small><small>${day(r.date)}</small></button>`).join('')||`<p style="padding:20px 0">${q?'لا توجد حركات مطابقة.':'لا توجد حركات بعد. اضغط «إضافة» لتسجيل أول حركة.'}</p>`;
}
async function shrink(file){
  const u=URL.createObjectURL(file);
  try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.72)}finally{URL.revokeObjectURL(u)}
}
const kind=()=>document.querySelector('[name=kind]:checked').value,sync=()=>$('where').hidden=kind()=='pay';
function openForm(r){
  edit=r;media=r?.data||null;$('f').reset();$('err').textContent='';$('ft').textContent=r?'تعديل الحركة':'إضافة حركة';
  $('k-'+(r?.kind||'mat')).checked=true;$('amt').value=r?.amt??'';$('cur').value=r?.cur||'USD';$('txt').value=r?.txt||'';$('cat').value=r?.cat||CATS[0];$('room').value=r?.room||ROOMS[0];$('date').value=r?.date||today();
  $('pv').innerHTML=media?`<img src="${media}" alt="صورة الورقة">`:'';$('void').hidden=!r;$('void').textContent=r?.void?'استرجاع الحركة':'إلغاء الحركة';sync();$('dlg').showModal();
}
const parse=s=>{s=s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.').replace(/[,٬\s]/g,'');return/^\d+(\.\d+)?$/.test(s)?+s:NaN};
const safe=f=>async e=>{try{await f(e)}catch(x){console.error(x);say('لم يتم الحفظ. قد تكون ذاكرة الهاتف ممتلئة أو الملف غير مدعوم.')}};

/* الإرسال والاستيراد */
async function send(all){
  const out=[...items.values()].filter(x=>!x.blob&&(all||x.dirty));
  if(!out.length)return say('لا توجد بيانات للإرسال.');
  const body=JSON.stringify({app:'kiswa',v:1,from:role,items:out.map(({dirty,...x})=>x)});
  const name=`kiswa-${role}-${today()}${all?'-full':''}.txt`,file=new File([body],name,{type:'text/plain'});
  if(navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]})}catch(e){if(e.name!='AbortError')say('تعذّرت المشاركة. جرّب مرة ثانية.');return}
  }else{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);say('نُزّل الملف على الجهاز. أرسله من الواتس آب كمستند.')}
  const done=out.map(x=>items.get(x.id)===x&&x.dirty?{...x,dirty:0}:null).filter(Boolean);
  await store(done);draw();
}
const str=(s,n)=>typeof s=='string'&&s.length<=n,okDate=s=>str(s,10)&&/^\d{4}-\d\d-\d\d$/.test(s),okImg=s=>typeof s=='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
function clean(x){
  if(!x||!str(x.id,40)||!/^[a-f0-9]+$/.test(x.id)||!Number.isFinite(x.upd))return null;
  const b={id:x.id,t:x.t,upd:x.upd,dirty:0,void:!!x.void};
  if(x.t=='log')return str(x.text,1000)&&okDate(x.date)?{...b,text:x.text,date:x.date}:null;
  if(x.t=='med')return ROOMS.includes(x.room)&&[0,1].includes(x.after)&&okImg(x.data)?{...b,room:x.room,after:x.after,data:x.data}:null;
  if(x.t!='row'||!Object.hasOwn(KIND,x.kind)||!Object.hasOwn(CUR,x.cur)||!(Number.isFinite(x.amt)&&x.amt>0)||!str(x.txt,500)||!okDate(x.date))return null;
  const pay=x.kind=='pay';if(!pay&&!(CATS.includes(x.cat)&&ROOMS.includes(x.room)))return null;
  return{...b,kind:x.kind,cur:x.cur,amt:x.amt,txt:x.txt,date:x.date,cat:pay?'':x.cat,room:pay?'':x.room,data:okImg(x.data)?x.data:null};
}
async function load(file){
  let d;try{d=JSON.parse(await file.text())}catch{}
  if(d?.app!='kiswa'||!Array.isArray(d.items))return say('هذا ليس ملفاً من التطبيق. اختر الملف الذي يبدأ اسمه بـ kiswa.');
  const good=d.items.map(clean),bad=good.filter(x=>!x).length;
  const fresh=good.filter(x=>x&&x.upd>(items.get(x.id)?.upd??-1));
  // حركة عُدّلت هنا ولم تُرسل، ووصل لها تعديل أحدث من الطرف الآخر
  const clash=fresh.filter(x=>x.t=='row'&&items.get(x.id)?.dirty).map(x=>{const o=items.get(x.id);return logRow(`تعارض في «${o.txt}»: اعتُمد التعديل الأحدث ${plain(x.amt,x.cur)} بدل ${plain(o.amt,o.cur)}`)});
  await store([...fresh,...clash]);draw();
  const n=fresh.filter(x=>x.t!='log').length;
  say((n?`تم استيراد ${n} من الجديد.`:'لا يوجد جديد في هذا الملف.')+(clash.length?' يوجد تعارض، راجع سجل التغييرات.':'')+(bad?` لم يُقرأ ${bad} من العناصر.`:''));
}

$('cat').innerHTML=CATS.map(c=>`<option>${c}</option>`).join('');$('room').innerHTML=ROOMS.map(c=>`<option>${c}</option>`).join('');
$('add').onclick=()=>openForm(null);$('close').onclick=()=>$('dlg').close();$('q').oninput=list;
$('send').onclick=safe(()=>send(false));$('all').onclick=safe(()=>send(true));
$('imp').onchange=safe(async e=>{const f=e.target.files[0];e.target.value='';if(f)await load(f)});
$('chg').onclick=()=>{role=null;draw()};
$('who').onclick=e=>{const r=e.target.dataset.r;if(r){role=r;localStorage.setItem('kiswa-role',r);navigator.storage?.persist?.();draw()}};
document.querySelectorAll('[name=kind]').forEach(e=>e.onchange=sync);
$('list').onclick=e=>{const b=e.target.closest('[data-id]');if(b)openForm(items.get(b.dataset.id))};
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('save').disabled=true;try{media=await shrink(f);$('pv').innerHTML=`<img src="${media}" alt="صورة الورقة">`}catch{$('err').textContent='تعذّر فتح هذه الصورة.'}$('save').disabled=false};
$('rooms').onchange=safe(async e=>{const f=e.target.files?.[0];if(!f)return;const d=e.target.dataset,b={id:uid(),t:'med',room:ROOMS[d.room],after:+d.after};
  await store([stamp(f.type.startsWith('video')?{...b,blob:f}:{...b,data:await shrink(f)}),logRow(`أضاف ${NAME[role]} ${f.type.startsWith('video')?'فيديو':'صورة'} «${+d.after?'بعد':'قبل'}»: ${b.room}`)]);draw()});
$('rooms').onclick=safe(async e=>{const id=e.target.dataset?.del;if(!id)return;const m=items.get(id);if(e.target.dataset.sure!='1'){e.target.dataset.sure='1';e.target.textContent='اضغط ثانية للتأكيد';return}
  await store([stamp({...m,void:true},m),logRow(`أزال ${NAME[role]} ${m.blob?'فيديو':'صورة'}: ${m.room}`)]);draw()});
$('void').onclick=safe(async()=>{const r=stamp({...edit,void:!edit.void},edit);await store([r,logRow(`${r.void?'ألغى':'استرجع'} ${NAME[role]} «${r.txt}» ${plain(r.amt,r.cur)}`)]);$('dlg').close();draw()});
$('f').onsubmit=e=>{e.preventDefault();safe(async()=>{const amt=parse($('amt').value),k=kind(),pay=k=='pay';
  if(!(amt>0)){$('err').textContent='اكتب المبلغ بالأرقام.';$('amt').focus();return}
  if(!$('date').value){$('err').textContent='اختر التاريخ.';return}
  $('save').disabled=true;
  try{const n=stamp({id:edit?.id||uid(),t:'row',void:!!edit?.void,kind:k,amt,cur:$('cur').value,txt:$('txt').value.trim().slice(0,400)||(pay?'دفعة':KIND[k]+' '+$('cat').value),cat:pay?'':$('cat').value,room:pay?'':$('room').value,date:$('date').value,data:media},edit);
    const ch=edit&&(edit.amt!=n.amt||edit.cur!=n.cur);
    await store([n,logRow(edit?`عدّل ${NAME[role]} «${edit.txt}»${ch?`: من ${plain(edit.amt,edit.cur)} إلى ${plain(n.amt,n.cur)}`:''}`:`أضاف ${NAME[role]} «${n.txt}» ${plain(n.amt,n.cur)}`)]);
    $('dlg').close();$('q').value='';draw()}finally{$('save').disabled=false}})()};
(async()=>{try{db=await openDb();(await idb('readonly',s=>s.getAll())).forEach(x=>items.set(x.id,x));role=NAME[localStorage.getItem('kiswa-role')]?localStorage.getItem('kiswa-role'):null;draw()}catch(e){console.error(e);say('لا يستطيع هذا المتصفح حفظ البيانات. افتح الرابط في Chrome أو Safari، لا داخل الواتس آب.')}
  navigator.serviceWorker?.register('sw.js').catch(()=>{})})();
