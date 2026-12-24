// PSD eNGINNo 3D-iAHU SMART CONTROL Ver1.1. Sections: 1 units and settings, 2 simulation, 3 storage, 4 shared state, 5 live page, 6 3D, 7 database page, 8 settings page.
{
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const num=(v,d=1)=>v==null||!isFinite(v)?'–':(Math.abs(v)<.5*10**-d?0:Number(v)).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const pad=n=>String(n).padStart(2,'0');
const day=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const stamp=t=>{const d=new Date(t);return `${day(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`};

// ---------- 1 units and settings
const UNITS=[{id:'01',name:'AHU-01',type:'AHU',room:'ME1'},{id:'02',name:'AHU-02',type:'AHU',room:'ME1'},{id:'03',name:'AHU-03',type:'AHU',room:'ME1'},{id:'04',name:'AHU-04',type:'AHU',room:'ME1'},{id:'05',name:'AHU-05',type:'AHU',room:'ME2'},{id:'oa',name:'OAHU-01',type:'OAU',room:'ME2'}];
const FN={off:'หยุด',pre:'Pre-Cool',op:'Operation',super:'Super Cool'};
const P=[ // key, label, unit, decimals
['chws','CHWS Temp CW01','°C',1],['chwr','CHWR Temp CW01','°C',1],['chws2','CHWS Temp CW02','°C',1],['chwr2','CHWR Temp CW02','°C',1],['v1','Valve CW01','%',0],['v2','Valve CW02','%',0],['gpm','Water Flow','GPM',1],
['sat','Supply Air Temp','°C',1],['sarh','Supply Air Humidity','%RH',0],['rat','Return Air Temp','°C',1],['rarh','Return Air Humidity','%RH',0],
['cw1','CW01 Temp','°C',1],['cw2','CW02 Temp','°C',1],['fat','Fresh Air Temp','°C',1],['farh','Fresh Air Humidity','%RH',0],['fawb','Fresh Air Wet Bulb','°C',1],
['kw','EC Fan Motor','kW',2],['kwh','EC Fan Energy','kWh',1],['cfm','EC Fan Speed','CFM',0],['hz','EC Fan','Hz',1]];
const label=(p,u)=>u&&u.type==='OAU'&&p[0]==='v1'?'Valve control':u&&u.type==='OAU'?p[1].replace(/ CW01$/,'').replace(/^CW01 /,'Coil Air '):p[1];
// column order of the Log tabs in Google Sheets: the two CW02 water columns came later, so they stand after the source column
const LOGCOLS=['chws','chwr','v1','v2','gpm','sat','sarh','rat','rarh','cw1','cw2','fat','farh','fawb','kw','kwh','cfm','hz','source','chws2','chwr2'];
const shown=u=>P.filter(p=>u.type==='AHU'||!['v2','cw2','chws2','chwr2'].includes(p[0]));
const limits=()=>({chws:[6,9],chwr:[9,15],sarh:[40,100],rat:[22,27],rarh:[45,65],cw1:[8,24],cw2:[8,20],fat:[20,38],farh:[35,90],fawb:[18,30],kw:[0,7.5],kwh:[null,null]});
const DEFAULTS=()=>({v:1,
 AHU:{pre:{v1:30,v2:0,fan:50,lo:19,hi:23},op:{v1:0,v2:70,fan:65,lo:13,hi:17},super:{v1:100,v2:100,fan:80,lo:10,hi:14}},
 OAU:{pre:{v1:50,v2:0,fan:60,lo:24,hi:25},op:{v1:100,v2:0,fan:80,lo:22,hi:23}},
 lim:{AHU:limits(),OAU:{...limits(),chwr:[8,15],kw:[0,5.5]}},
 rate:Object.fromEntries(UNITS.map(u=>[u.id,u.type==='AHU'?{cfm:10000,g1:38,g2:59,kw:7.5}:{cfm:5600,g1:94,g2:0,kw:5.5}])),
 sys:{wave:1,veil:1,near:10,log:5,backup:7,keep:90,chws:7,rat:25.5,rarh:58,fat:33,farh:65}});
let cfg=DEFAULTS();
function fill(base,x){for(const k in base){if(x&&k in x){if(base[k]&&typeof base[k]==='object'&&!Array.isArray(base[k]))fill(base[k],x[k]);else base[k]=x[k]}}return base}

// ---------- 2 readings: simulated, or real values that the site gateway sends (read only; chosen per unit on the link page)
const psat=t=>0.61094*Math.exp(17.625*t/(t+243.04));
const wOf=(t,rh)=>{const p=psat(t)*rh/100;return .622*p/(101.325-p)};
const rhOf=(t,w)=>clamp(100*(w*101.325/(.622+w))/psat(t),0,100);
const enth=(t,w)=>1.006*t+w*(2501+1.86*t);
const wet=(t,h)=>t*Math.atan(.151977*Math.sqrt(h+8.313659))+Math.atan(t+h)-Math.atan(h-1.676331)+.00391838*h**1.5*Math.atan(.023101*h)-4.686035;
function target(u,m){
 const s=cfg.sys,r=cfg.rate[u.id],c=(cfg[u.type][m])||{v1:0,v2:0,fan:0},hr=(Date.now()/36e5+7)%24,sw=Math.sin((hr-9)/24*2*Math.PI),seed=u.id==='oa'?6:+u.id;
 const wob=(k,a)=>a*Math.sin(Date.now()/(47e3+k*9e3)+k*seed);
 const fat=s.fat+1.5*sw+wob(1,.15),farh=clamp(s.farh-5*sw+wob(2,.8),5,100),rat=s.rat+wob(3,.2),rarh=clamp(s.rarh+wob(4,.9),5,100),chws=s.chws+wob(5,.1);
 const f=c.fan/100,cool=(t,v,e,x)=>v>0&&f>0?t-Math.min(.92,e*(v/100)**x*f**-.2)*(t-chws):t;
 const inT=u.type==='OAU'?fat:rat,inW=u.type==='OAU'?wOf(fat,farh):wOf(rat,rarh);
 let cw1=cool(inT,c.v1,u.type==='OAU'?.46:.42,u.type==='OAU'?.35:.5);
 if(u.type==='OAU'&&c.lo)cw1=Math.max(cw1,(c.lo+c.hi)/2-.6*f+wob(6,.12)); // the outdoor-air unit holds its setpoint while the coil has capacity
 const cw2=u.type==='AHU'?cool(cw1,c.v2,.62,.5):null,out=cw2??cw1;
 const w=out<inT?Math.min(inW,wOf(out,95)):inW,sat=f>0?out+.6*f:inT,cfm=r.cfm*f,gpm=r.g1*c.v1/100+r.g2*c.v2/100;
 const ma=cfm*.000471947*1.2,w1=cw1<inT?Math.min(inW,wOf(cw1,95)):inW; // each coil warms its own water; no flow, no return reading
 const back=(g,q)=>g>0&&f>0?chws+ma*Math.max(0,q)/(g*.0630902*4.186):null;
 return {chws,chwr:back(r.g1*c.v1/100,enth(inT,inW)-enth(cw1,w1)),chws2:u.type==='AHU'?chws:null,chwr2:u.type==='AHU'?back(r.g2*c.v2/100,enth(cw1,w1)-enth(out,Math.min(w,w1))):null,v1:c.v1,v2:u.type==='AHU'?c.v2:null,gpm,sat,sarh:rhOf(sat,w),rat,rarh,cw1,cw2,fat,farh,fawb:wet(fat,farh),kw:r.kw*f**3,cfm,hz:50*f}}
const live={},units={}; // live readings; shared state {fn, kwh, at}
UNITS.forEach(u=>{units[u.id]={fn:'op',kwh:0,at:Date.now()};live[u.id]={}});
const energy=u=>{const s=units[u.id],c=cfg[u.type][s.fn];return s.kwh+(c?cfg.rate[u.id].kw*(c.fan/100)**3:0)*Math.max(0,Date.now()-s.at)/36e5};
let link={src:{},stale:5},feed={},skew=0; // skew: server clock minus this one
const isLive=id=>link.src[id]==='live',fresh=id=>!!feed[id]&&Date.now()+skew-feed[id].t<link.stale*6e4;
const airOf=id=>live[id].cfm??(live[id].hz!=null?live[id].hz/50*cfg.rate[id].cfm:0),spinOf=id=>live[id].hz??(live[id].cfm!=null?live[id].cfm/cfg.rate[id].cfm*50:0);
function step(dt){for(const u of UNITS){if(isLive(u.id)){const ok=fresh(u.id),f=feed[u.id],fn=ok?f.fn:'off';for(const p of P)live[u.id][p[0]]=ok?f.v[p[0]]??null:null;if(units[u.id].fn!==fn)units[u.id]={fn,kwh:0,at:Date.now()};continue}
 if(units[u.id].fn!=='off'&&!cfg[u.type][units[u.id].fn])units[u.id]={fn:'op',kwh:0,at:Date.now()};
 const t=target(u,units[u.id].fn),v=live[u.id];for(const k in t)v[k]=t[k]==null?null:v[k]==null?t[k]:v[k]+(t[k]-v[k])*(1-Math.exp(-dt/(/^(v|cfm|hz|kw|gpm)/.test(k)?2:6)));v.kwh=energy(u)}}
// green, yellow (inside, near a limit), red (outside). Valve, flow and fan are judged against their command.
function status(u,k,v,fn=units[u.id].fn,settled=Date.now()-units[u.id].at>25e3,real=isLive(u.id)){
 if(v==null||fn==='off')return '';const c=cfg[u.type][fn]||(real?{v1:1,v2:1}:null);if(!c)return '';
 if((/^(cw1|chwr)$/.test(k)&&!c.v1)||(/^(cw2|chwr2)$/.test(k)&&!c.v2))return '';
 let s;const r=cfg.rate[u.id],cmd={v1:c.v1,v2:c.v2,gpm:(r.g1*c.v1+r.g2*c.v2)/100,cfm:r.cfm*c.fan/100,hz:c.fan/2}[k];
 if(real&&cmd!==undefined)return ''; // a real unit takes its orders from the DDC, so there is no command here to judge by
 if(cmd!=null){const full={v1:100,v2:100,gpm:r.g1+r.g2,cfm:r.cfm,hz:50}[k],d=Math.abs(v-cmd)/full;s=d<=.05?'ok':d<=.1?'near':'bad'}
 else{const [lo,hi]=k==='sat'?[c.lo,c.hi]:cfg.lim[u.type][k.replace(/^(chw[sr])2$/,'$1')]||[];if(lo==null&&hi==null)return '';
  const m=(lo!=null&&hi!=null?hi-lo:Math.abs(hi??lo))*cfg.sys.near/100;
  s=(lo!=null&&v<lo)||(hi!=null&&v>hi)?'bad':(lo!=null&&lo!==0&&v<lo+m)||(hi!=null&&v>hi-m)?'near':'ok'}
 return s==='bad'&&!settled?'near':s}
const worst=u=>{if(isLive(u.id)&&!fresh(u.id))return 'near';if(units[u.id].fn==='off')return '';const a=shown(u).map(p=>status(u,p[0],live[u.id][p[0]]));return a.includes('bad')?'bad':a.includes('near')?'near':'ok'};

// ---------- 3 storage: the artifact's database inside Claude, else this browser (IndexedDB)
let db=null,dl=null,store=null;
const localStore=()=>{const open=new Promise((ok,no)=>{const r=indexedDB.open('iahu-smart',1);r.onupgradeneeded=()=>['settings','state','logs','backups','sets'].forEach(n=>r.result.createObjectStore(n));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const run=async(c,mode,f)=>{const d=await open;return new Promise((ok,no)=>{const q=f(d.transaction(c,mode).objectStore(c));q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})};
 return {kind:'local',get:(c,id)=>run(c,'readonly',s=>s.get(id)),set:(c,id,v)=>run(c,'readwrite',s=>s.put(v,id)),del:(c,id)=>run(c,'readwrite',s=>s.delete(id)),
  range:(c,a,b)=>run(c,'readonly',s=>s.getAll(IDBKeyRange.bound(String(a).padStart(15,'0'),String(b).padStart(15,'0')+'~')))}};
const cloudStore=db=>({kind:'cloud',get:async(c,id)=>{const s=await db.doc(c+'/'+id).get();if(!s.exists&&s.metadata?.fromCache)throw Error('ยังอ่านฐานข้อมูลไม่ได้');return s.exists?s.data():undefined},
 set:(c,id,v)=>db.doc(c+'/'+id).set(v),del:(c,id)=>db.doc(c+'/'+id).delete(),
 range:async(c,a,b)=>{const out=[];let from=a;for(;;){const s=await db.collection(c).where('t','>=',from).where('t','<=',b).orderBy('t').limit(500).get(),d=s.docs.map(x=>x.data());out.push(...d);if(d.length<500)return out;from=d[d.length-1].t+1}},
 watch:(c,id,f)=>db.doc(c+'/'+id).onSnapshot(s=>s.exists&&f(s.data()),()=>{})});
const key=t=>String(t).padStart(15,'0');
// Google Sheets on Drive through the Apps Script in apps-script/Code.gs (used when config.js has its URL)
const API=(window.IAHU_CONFIG?.api||'').startsWith('https://script.google.com/')?window.IAHU_CONFIG.api.trim():'';
let token='',me=null;try{token=localStorage.getItem('iahu-token')||''}catch{}
const keep=t=>{token=t;try{t?localStorage.setItem('iahu-token',t):localStorage.removeItem('iahu-token')}catch{}};
async function call(a,x={}){const q=await fetch(API,{method:'POST',body:JSON.stringify({a,token,...x})}); // plain text body: Apps Script allows no preflight
 const j=await q.json();if(j.error==='login'){if(me){keep('');location.reload()}throw Error('ต้องเข้าสู่ระบบ')}if(j.error)throw Error(j.error);return j.data}
const sheetStore=()=>({kind:'drive',get:async(c)=>c==='logs'?undefined:await call('get',{key:c})??undefined,set:(c,id,v)=>c==='logs'?call('log',{doc:v}):call('set',{key:c,value:v}),
 range:async(c,a,b)=>{const by=new Map();let from=a;for(;;){const d=await call('logs',{from,to:b});for(const [t,u,fn,...v] of d.rows){if(!by.has(t))by.set(t,{t,u:{}});by.get(t).u[u]={fn,...Object.fromEntries(LOGCOLS.map((k,i)=>[k,v[i]??null])),real:v[18]==='จริง'}}if(!d.more||!d.rows.length)return [...by.values()];from=d.rows[d.rows.length-1][0]+1}},
 watch:(c,id,f)=>{let old='';setInterval(async()=>{if(document.hidden)return;try{const v=await call('get',{key:c}),j=JSON.stringify(v);if(v&&j!==old){old=j;f(v)}}catch{}},12e4)}});
// one light call every 20 s brings orders, the source of each unit and the newest real readings
let oldServer=false;
async function pull(first){if(document.hidden&&!first)return;try{if(oldServer){const s=await call('get',{key:'state'});if(s)takeState(s);return}
  const d=await call('pull');skew=d.now-Date.now();link={src:d.src||{},stale:d.stale||5};feed=d.live||{};if(d.state)takeState(d.state);sourceNote()}catch(e){if(/ไม่รู้จักคำสั่ง/.test(e.message)){oldServer=true;return pull(first)}}}
function sourceNote(){const r=UNITS.filter(u=>isLive(u.id)),lost=r.filter(u=>!fresh(u.id));note(!r.length?'ค่าจำลองจากสเปกแบบ AC-01 ยังไม่ได้ต่อเซนเซอร์จริง':(lost.length?`ขาดการเชื่อมต่อ: ${lost.map(u=>u.name).join(', ')} · `:'')+(r.some(u=>fresh(u.id)&&feed[u.id].test)?'กำลังรับค่าทดสอบ ไม่ใช่ค่าจริง · ':'')+`ข้อมูลจริง ${r.length} เครื่อง`+(r.length<UNITS.length?` อีก ${UNITS.length-r.length} เครื่องเป็นค่าจำลอง`:''))}

const GATED='IAHU_CONFIG' in window,DOMAIN='bhirajburi.co.th',ROLE={superadmin:'Super-Admin',admin:'Admin',operator:'Operator',viewer:'Viewer'};
// sign-in page: company e-mail + 6-digit code. Nothing else is drawn until it succeeds.
async function gate(){
 if(!GATED)return;const g=$('gate');g.hidden=false;const m=$('l-msg'),go=$('l-go');
 if(!API){m.textContent='ยังไม่ได้ใส่ URL ของ Apps Script ใน config.js';go.disabled=$('l-mail').disabled=true;await new Promise(()=>{})}
 if(token){m.textContent='กำลังตรวจสอบการเข้าใช้';try{me=await call('me')}catch(e){m.textContent=e.message==='ต้องเข้าสู่ระบบ'?'':'ติดต่อฐานข้อมูลไม่ได้ ลองเปิดหน้านี้ใหม่'}}
 if(!me)await new Promise(ok=>{let two=false;const step=on=>{two=on;$('l-two').hidden=$('l-back').hidden=!on;$('l-mail').readOnly=on;go.textContent=on?'เข้าสู่ระบบ':'ส่งรหัสเข้าอีเมล';(on?$('l-code'):$('l-mail')).focus()};
  step(false);$('l-back').onclick=()=>{$('l-code').value='';step(false);m.textContent=''};
  $('l-form').onsubmit=async e=>{e.preventDefault();const mail=$('l-mail').value.trim().toLowerCase();if(!mail.endsWith('@'+DOMAIN)){m.textContent='ใช้ได้เฉพาะอีเมล @'+DOMAIN;return}
   if(two&&!/^\d{6}$/.test($('l-code').value.trim())){m.textContent='ใส่รหัสตัวเลข 6 หลัก';return}
   go.disabled=true;m.textContent='รอสักครู่';try{if(!two){await call('code',{email:mail});step(true);m.textContent='ถ้าอีเมลนี้ได้รับอนุมัติแล้ว รหัสจะมาถึงภายใน 1 นาที'}
    else{const x=await call('verify',{email:mail,code:$('l-code').value.trim()});keep(x.token);me=x.me;ok()}}catch(x){m.textContent=/fetch/i.test(x.message)?'ติดต่อฐานข้อมูลไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่':x.message}go.disabled=false}});
 g.remove();const b=$('signout');b.hidden=false;b.title=me.email+' ('+ROLE[me.role]+')';b.onclick=async()=>{b.disabled=true;try{await call('logout')}catch{}keep('');location.reload()};
 if(me.role==='superadmin')document.querySelector('[data-page=users]').hidden=false;if(['superadmin','admin'].includes(me.role))$('nav-link').hidden=false;
 if(me.role==='viewer')$('allfn').disabled=$('b-now').disabled=true;if(!['superadmin','admin'].includes(me.role))$('s-save').disabled=$('s-def').disabled=true}
// users page, Super-Admin only
let people=[];
const when=t=>t?stamp(t).slice(0,16):'–',STATE={pending:['รออนุมัติ','near'],approved:['อนุมัติแล้ว','ok'],suspended:['ระงับ','bad']};
async function loadUsers(){if(me?.role!=='superadmin')return;const m=$('u-msg');try{people=await call('users');drawUsers()}catch(e){m.textContent='อ่านรายชื่อไม่ได้: '+e.message}}
function drawUsers(){const o=['pending','approved','suspended'],a=[...people].sort((x,y)=>o.indexOf(x.status)-o.indexOf(y.status)||x.email.localeCompare(y.email));
 $('u-table').innerHTML=`<thead><tr><th>ผู้ใช้</th><th class="l">สิทธิ์</th><th class="l">สถานะ</th><th>ลงทะเบียน</th><th>เข้าใช้ล่าสุด</th><th></th></tr></thead><tbody><tr><td><b>Super-Admin</b><br>${esc(me.email)}</td><td class="l">Super-Admin</td><td class="l ok">อนุมัติแล้ว</td><td>–</td><td>–</td><td></td></tr>${a.map(u=>{const [t,c]=STATE[u.status]||STATE.pending;return `<tr data-m="${esc(u.email)}"><td><b>${esc(u.name)}</b><br>${esc(u.email)}</td><td class="l"><select aria-label="สิทธิ์ของ ${esc(u.name)}">${['viewer','operator','admin'].map(r=>`<option value="${r}"${r===u.role?' selected':''}>${ROLE[r]}</option>`).join('')}</select></td><td class="l ${c}">${t}</td><td>${when(u.registered)}</td><td>${when(u.last)}</td><td>${u.status==='approved'?'<button data-do="suspended">ระงับ</button>':'<button class="main" data-do="approved">อนุมัติ</button>'} <button data-do="remove">ลบ</button></td></tr>`}).join('')}</tbody>`}
async function userDo(x,done){const m=$('u-msg');m.textContent='กำลังบันทึก';try{await call('userSet',x);await loadUsers();m.textContent=done}catch(e){m.textContent='ไม่สำเร็จ: '+e.message;drawUsers()}}
$('u-table').onchange=e=>{const t=e.target.closest('tr')?.dataset.m;if(t)userDo({email:t,role:e.target.value},'เปลี่ยนสิทธิ์แล้ว')};
$('u-table').onclick=e=>{const b=e.target.closest('button'),t=b?.closest('tr').dataset.m;if(!t)return;const a=b.dataset.do;
 if(a==='remove'){if(b.dataset.sure){userDo({email:t,remove:true},'ลบผู้ใช้แล้ว');return}b.dataset.sure=1;b.textContent='ยืนยันลบ';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='ลบ'}},4000);return}
 b.disabled=true;userDo({email:t,status:a},a==='approved'?'อนุมัติแล้ว ผู้ใช้เข้าระบบได้ทันที':'ระงับแล้ว ผู้ใช้หลุดจากระบบทันที')};
$('u-form').onsubmit=async e=>{e.preventDefault();const m=$('u-msg'),mail=$('u-mail').value.trim().toLowerCase();if(!mail.endsWith('@'+DOMAIN)){m.textContent='ต้องเป็นอีเมล @'+DOMAIN;return}
 m.textContent='กำลังบันทึก';try{await call('userAdd',{email:mail,name:$('u-name').value,role:$('u-role').value});e.target.reset();await loadUsers();m.textContent='ลงทะเบียนแล้ว กดอนุมัติเพื่อให้เข้าใช้ได้'}catch(x){m.textContent='ไม่สำเร็จ: '+x.message}};
async function boot(){
 const cap=n=>window.claude?.use?Promise.race([claude.use(n),new Promise(r=>setTimeout(()=>r(null),12e3))]).catch(()=>null):null;
 [db,dl]=await Promise.all([cap('db'),cap('downloads')]);
 store=API?sheetStore():db?cloudStore(db):localStore();
 try{const [c,s]=await Promise.all([store.get('settings','main'),store.get('state','units')]);if(c)cfg=fill(DEFAULTS(),c);if(s)takeState(s)}catch(e){note('อ่านค่าที่บันทึกไว้ไม่ได้ ใช้ค่าเริ่มต้นไปก่อน')}
 store.watch?.('settings','main',c=>{cfg=fill(DEFAULTS(),c);if(!dirty)drawSetup()});if(API){await pull(true);setInterval(pull,2e4)}else store.watch?.('state','units',takeState);
 $('db-where').textContent=store.kind==='cloud'?'บันทึกในฐานข้อมูลของหน้านี้ ทุกคนที่มีสิทธิ์เห็นชุดเดียวกัน ระบบบันทึกขณะมีคนเปิดหน้านี้อยู่':API?'บันทึกใน Google Drive ผู้ใช้ทุกคนเห็นชุดเดียวกัน ระบบบันทึกขณะมีคนเปิดหน้านี้อยู่':'บันทึกในเบราว์เซอร์เครื่องนี้เท่านั้น ระบบบันทึกขณะเปิดหน้านี้อยู่';
 if(store.kind==='local')$('s-who').textContent='ค่าที่บันทึกอยู่ในเบราว์เซอร์เครื่องนี้';drawSetup();drawCard();setInterval(record,15e3);await record();setInterval(backupCheck,3e5);await backupCheck();if(page==='data')loadData()}
const note=t=>{$('mode-note').textContent=t};

// ---------- 4 shared state, records, backups
function takeState(s){for(const u of UNITS)if(!isLive(u.id)&&s[u.id]&&(s[u.id].fn==='off'||cfg[u.type][s[u.id].fn]))units[u.id]={...s[u.id]};if($('fn').children.length)drawCard()}
let writing=Promise.resolve();
function saveState(){const s=JSON.parse(JSON.stringify(units));writing=writing.then(()=>store?.set('state','units',s)).catch(()=>note('บันทึกคำสั่งไม่ได้ อาจไม่มีสิทธิ์แก้ไข คำสั่งมีผลเฉพาะหน้าจอนี้'))}
function command(ids,fn){if(me&&me.role==='viewer'){note('บัญชีนี้ดูข้อมูลได้อย่างเดียว');return}ids=ids.filter(id=>!isLive(id));if(!ids.length){note('เครื่องนี้ใช้ข้อมูลจริง อ่านอย่างเดียว สั่งงานจากหน้านี้ไม่ได้');return}for(const id of ids){const u=UNITS.find(x=>x.id===id);let f=fn;if(f!=='off'&&!cfg[u.type][f])f='op';if(units[id].fn!==f)units[id]={fn:f,kwh:energy(u),at:Date.now()}}saveState();drawCard()}
let lastSlot=0;
async function record(){const gap=Math.max(1,cfg.sys.log)*6e4,t=Math.floor(Date.now()/gap)*gap;if(!store||t===lastSlot)return;const demo=UNITS.filter(x=>!isLive(x.id));if(!demo.length||live[demo[0].id].sat==null)return;lastSlot=t;
 try{if(await store.get('logs',key(t)))return;const u={};for(const x of demo)u[x.id]={fn:units[x.id].fn,...Object.fromEntries(P.map(p=>[p[0],live[x.id][p[0]]==null?null:+live[x.id][p[0]].toFixed(p[3]+1)]))};
  await store.set('logs',key(t),{t,u})}catch(e){note('บันทึกข้อมูลไม่ได้ อาจไม่มีสิทธิ์แก้ไข')}}
const HEAD=['เวลา','เครื่อง','ฟังก์ชัน',...P.map(p=>`${p[1]} (${p[2]})`),'แหล่งข้อมูล'];
const cell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const rowsOf=(docs,id)=>docs.flatMap(d=>UNITS.filter(u=>(!id||id===u.id)&&d.u[u.id]).map(u=>({t:d.t,unit:u,r:d.u[u.id]})));
const csv=rows=>rows.map(x=>[stamp(x.t),x.unit.name,FN[x.r.fn]||x.r.fn,...P.map(p=>x.r[p[0]]),x.r.real?'จริง':'จำลอง'].map(cell).join(',')).join('\r\n');
const download=(name,text)=>sendFile(name,HEAD.map(cell).join(',')+'\r\n'+text);
async function sendFile(name,text){const data=new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'});
 if(dl){await dl.save({filename:name,data});return}
 if(window.claude?.use)throw Error('หน้านี้ดาวน์โหลดไฟล์ไม่ได้ ลองเปิดหน้านี้ใน claude.ai โดยลงชื่อเข้าใช้');
 const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}
let backups=[],busy=false;
// a set is a small index entry in 'sets'; its CSV text lies in parts under 'backups', read only for a download
async function readBackups(){if(API){backups=await call('backups');return}backups=(await store.range('sets',0,9e14)).sort((a,b)=>b.to-a.to)}
async function makeBackup(from,to){if(API)return call('backup');const rows=rowsOf(await store.range('logs',from,to));if(!rows.length)return false;
 const size=1200,parts=Math.ceil(rows.length/size);for(let i=0;i<parts;i++)await store.set('backups',key(to+i),{t:to+i,csv:csv(rows.slice(i*size,(i+1)*size))});
 await store.set('sets',key(to),{t:to,to,from:rows[0].t,rows:rows.length,parts});return true}
const KEEP=24; // newest sets kept, so the database stays under its size limit
async function pruneBackups(){for(const b of backups.slice(KEEP)){for(let i=0;i<b.parts;i++)await store.del('backups',key(b.to+i));await store.del('sets',key(b.to))}backups=backups.slice(0,KEEP)}
const lastBackup=()=>backups.length?backups[0].to:null;
let firstLog=null;
async function backupCheck(){if(busy||!store)return;busy=true;try{await readBackups();
 if(API){drawBackups();return} // Apps Script backs up and clears old data by itself every night
 if(firstLog==null){const a=await store.range('logs',Date.now()-cfg.sys.keep*864e5,Date.now());firstLog=a[0]?.t??Date.now()}
 const since=lastBackup()??firstLog,every=cfg.sys.backup*864e5;
 if(Date.now()-since>=every&&await makeBackup(lastBackup()?since+1:0,Date.now())){await readBackups();$('banner-text').textContent=`สำรองข้อมูลรอบ ${cfg.sys.backup} วันแล้ว ดาวน์โหลด CSV เก็บไว้ได้`;$('banner').hidden=false}
 // records older than the keep time go only once a backup holds them
 await pruneBackups();
 const cut=Math.min(Date.now()-cfg.sys.keep*864e5,lastBackup()??0);if(cut>0){const old=(await store.range('logs',0,cut)).slice(0,200);for(const d of old)await store.del('logs',key(d.t))}
 drawBackups()}catch(e){$('b-msg').textContent='สำรองข้อมูลไม่ได้: '+(e.message||'ลองใหม่อีกครั้ง')}finally{busy=false}}

// ---------- 5 live page
let page='live',sel='04',hover=null;
const cur=()=>UNITS.find(u=>u.id===(hover||sel));
const describe=(u,f)=>{const c=cfg[u.type][f];return u.type==='AHU'?[c.v1?`CW01 ${c.v1}%`:'',c.v2?`CW02 ${c.v2}%`:'',`EC Fan ${c.fan}%`].filter(Boolean).join(', '):`น้ำเย็น ${c.v1}%, EC Fan ${c.fan}%, Setpoint ${c.lo}–${c.hi}°C`};
let cardFor='';
{const c=document.createElement('style');c.textContent=`#card #vals{display:block}#vals table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:7px}#vals th{font-weight:600;color:var(--soft);text-align:right;padding:3px 6px 3px 0}#vals th:first-child{text-align:left;color:var(--act);font-size:14px;padding-left:0}#vals td{border-top:1px solid var(--line);padding:2px 0;text-align:right}#vals td:first-child{text-align:left}
#chips{position:absolute;inset:0;pointer-events:none;overflow:hidden}#chips svg{position:absolute;inset:0;width:100%;height:100%}#chips line{stroke:#33424d;stroke-width:1.5}#chips circle{fill:#33424d;stroke:#fff;stroke-width:1.5}.chip{position:absolute;left:0;top:0;width:158px;background:var(--panel);border:1px solid var(--line);border-top:3px solid var(--act);border-radius:7px;padding:4px 8px 5px;font-size:13px;line-height:1.4;box-shadow:0 1px 5px #0002}.chip b{display:block;font-size:14px}.chip div{display:flex;justify-content:space-between;gap:6px}.chip em{font-style:normal;font-weight:600;white-space:nowrap;border-radius:4px;padding:0 4px;margin-right:-4px}.chip em.ok{background:var(--okb)}.chip em.near{background:var(--nearb)}.chip em.bad{background:var(--badb)}
@media(max-width:760px){.chip{width:118px;font-size:11.5px;padding:3px 5px 4px}.chip b{font-size:12.5px}.chip div{gap:2px}}`;document.head.append(c)}
const cardRows=u=>{const b=k=>k?`<b data-k="${k}"></b>`:'',t=(h,r)=>`<table><thead><tr>${h.map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${r.map(([n,...k])=>`<tr><td>${n}</td>${k.map(x=>`<td>${b(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,A=u.type==='AHU',c=(...k)=>A?k:k.slice(0,1);
 return t(['คอยล์น้ำเย็น',...(A?['CW01','CW02']:['คอยล์'])],[['วาล์ว',...c('v1','v2')],['น้ำเข้า (CHWS)',...c('chws','chws2')],['น้ำกลับ (CHWR)',...c('chwr','chwr2')],['ลมหลังคอยล์ (Temp)',...c('cw1','cw2')]])
  +t(['ลม','อุณหภูมิ','ความชื้น'],[['ลมจ่าย (Supply)','sat','sarh'],['ลมกลับ (Return)','rat','rarh'],['อากาศภายนอก (Fresh)','fat','farh'],['กระเปาะเปียก (Wet Bulb)','fawb','']])
  +t(['พัดลม EC และน้ำรวม','',''],[['ความเร็วพัดลม','cfm','hz'],['ไฟฟ้า','kw','kwh'],['Water Flow รวม','gpm','']])};
// readings placed on the machine itself, for the one unit the camera is on
const CHIPS={AHU:[['ret','ลมกลับ',[['อุณหภูมิ','rat'],['ความชื้น','rarh']]],['v1','คอยล์ CW01',[['วาล์ว','v1'],['น้ำเข้า','chws'],['น้ำกลับ','chwr'],['ลมออก','cw1']]],['v2','คอยล์ CW02',[['วาล์ว','v2'],['น้ำเข้า','chws2'],['น้ำกลับ','chwr2'],['ลมออก','cw2']]],['fan','พัดลม EC',[['ลม','cfm'],['ความถี่','hz'],['ไฟฟ้า','kw']]],['sup','ลมจ่าย',[['อุณหภูมิ','sat'],['ความชื้น','sarh']]]],
 OAU:[['ret','อากาศภายนอก',[['อุณหภูมิ','fat'],['ความชื้น','farh']]],['v1','คอยล์น้ำเย็น',[['วาล์ว','v1'],['น้ำเข้า','chws'],['น้ำกลับ','chwr'],['ลมออก','cw1']]],['fan','พัดลม EC',[['ลม','cfm'],['ความถี่','hz'],['ไฟฟ้า','kw']]],['sup','ลมจ่าย',[['อุณหภูมิ','sat'],['ความชื้น','sarh']]]]};
const chipBox=document.createElement('div');chipBox.id='chips';$('tags').after(chipBox);let chipsOn=true,chipFor='';
{const b=document.createElement('button');b.id='chipbtn';b.textContent='ค่าบนเครื่อง';b.setAttribute('aria-pressed','true');$('xray').after(b);b.onclick=()=>{const near=CHIPS&&chipFor;chipsOn=!chipsOn||!near;b.setAttribute('aria-pressed',chipsOn);if(chipsOn&&!near)fly(sel)}}
function fillChips(){if(!chipFor)return;const u=UNITS.find(x=>x.id===chipFor);for(const e of chipBox.querySelectorAll('em')){const p=P.find(x=>x[0]===e.dataset.k),v=live[u.id][p[0]],t=num(v,p[3])+(v==null?'':' '+p[2]);if(e.textContent!==t)e.textContent=t;const c=status(u,p[0],v);if(e.className!==c)e.className=c}}

function drawCard(){const u=cur(),fns=['off',...Object.keys(cfg[u.type])],f=units[u.id].fn;
 $('c-name').textContent=u.name;const real=isLive(u.id),ok=fresh(u.id);
 $('c-sub').textContent=`ห้อง ${u.room} · `+(real?(ok?`${feed[u.id].test?'ค่าทดสอบจากตัวกลาง ไม่ใช่ค่าจริง':'ข้อมูลจริง (อ่านอย่างเดียว)'} ${FN[f]||'ไม่ทราบโหมด'} · อัปเดต ${stamp(feed[u.id].t).slice(11)}`:feed[u.id]?`ขาดการเชื่อมต่อ ค่าล่าสุดเมื่อ ${stamp(feed[u.id].t).slice(0,16)}`:'ตั้งเป็นข้อมูลจริง แต่ยังไม่ได้รับค่า'):f==='off'?'หยุดทำงาน':FN[f]+': '+describe(u,f));
 const k=u.id+f+real;if(cardFor!==k){cardFor=k;$('fn').innerHTML=fns.map(x=>`<button data-fn="${x}" aria-pressed="${x===f&&(!real||ok)}"${real?' disabled':''}>${FN[x]}</button>`).join('');$('vals').innerHTML=cardRows(u)}
 for(const b of $('vals').querySelectorAll('b')){const p=P.find(x=>x[0]===b.dataset.k),v=live[u.id][p[0]];b.textContent=num(v,p[3])+(v==null?'':' '+p[2]);b.className=status(u,p[0],v)}fillChips()}
$('fn').onclick=e=>{const b=e.target.closest('button');if(b){const id=cur().id;sel=id;command([id],b.dataset.fn)}};
$('allfn').onchange=e=>{if(e.target.value)command(UNITS.map(u=>u.id),e.target.value);e.target.value=''};
$('tags').innerHTML=UNITS.map(u=>`<button class="tag" data-u="${u.id}"><b><i></i>${u.name}</b><span></span></button>`).join('');
const tags=Object.fromEntries(all('.tag').map(t=>[t.dataset.u,t]));
for(const id in tags){tags[id].onclick=()=>{sel=id;hover=null;drawCard();fly(id)};tags[id].onpointerenter=e=>e.pointerType==='mouse'&&over(id,e);tags[id].onpointermove=e=>e.pointerType==='mouse'&&over(id,e);tags[id].onpointerleave=()=>over(null)}
function over(id,e){if(id!==hover){hover=id;drawCard()}const t=$('tip');t.hidden=!id;if(!id)return;const u=UNITS.find(x=>x.id===id),f=units[id].fn;
 t.innerHTML=`<b>${u.name}</b><table>${Object.keys(cfg[u.type]).map(x=>`<tr class="${x===f?'on':''}"><td>${FN[x]}</td><td>${esc(describe(u,x))}</td></tr>`).join('')}</table>`;
 const r=$('stage').getBoundingClientRect();t.style.left=clamp(e.clientX-r.left+18,8,r.width-300)+'px';t.style.top=clamp(e.clientY-r.top+18,8,r.height-t.offsetHeight-8)+'px'}
function drawTags(){for(const u of UNITS){const t=tags[u.id],f=units[u.id].fn;t.querySelector('i').className=worst(u);t.querySelector('span').textContent=isLive(u.id)&&!fresh(u.id)?'ขาดการเชื่อมต่อ':f==='off'?'หยุด':`${FN[f]||'ข้อมูลจริง'} ${num(live[u.id].sat,1)}°C`;t.classList.toggle('sel',u.id===sel)}}
function show(p){page=p;for(const n of ['live','data','setup','users','link'])$(n).hidden=n!==p;all('[data-page]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.page===p));if(p==='data'&&store)loadData();if(p==='users')loadUsers();if(p==='link')loadLink(true);if(p==='live')size?.()}
const NAMES={live:'live',data:'database',setup:'setup',users:'users',link:'connect'};
// link page (Admin and Super-Admin): source of each unit, gateway key, and which DDC point feeds which reading
{const b=document.createElement('button');b.id='nav-link';b.dataset.page='link';b.textContent='เชื่อมข้อมูล';b.hidden=true;document.querySelector('[data-page=setup]').after(b);
 const m=document.createElement('main');m.id='link';m.className='page';m.hidden=true;m.innerHTML=`<h2>เชื่อมข้อมูลจากเครื่องจริง</h2><p class="muted">อ่านค่าอย่างเดียว ระบบนี้ไม่ส่งคำสั่งไปที่ DDC</p><p id="k-msg" role="status"></p>
 <h3>แหล่งข้อมูลของแต่ละเครื่อง</h3><div class="scroll"><table class="t" id="k-units"></table></div><div class="bar"><label>ถือว่าขาดการเชื่อมต่อเมื่อไม่มีค่าใหม่ (นาที)<input id="k-stale" type="number" min="1" max="120"></label></div>
 <h3>กุญแจของเครื่องหน้างาน</h3><p id="k-key"></p><div class="bar"><button id="k-new">สร้างกุญแจใหม่</button><button id="k-off">ยกเลิกกุญแจ</button><button id="k-copy" hidden>คัดลอกกุญแจ</button></div>
 <h3>จับคู่จุดข้อมูล</h3><p class="muted">ใส่ชื่อจุดตามที่เครื่องหน้างานส่งมา ค่าที่แสดง = ค่าดิบ × ตัวคูณ + ตัวบวก เช่น °F เป็น °C ใช้ตัวคูณ 0.5556 และตัวบวก -17.778</p>
 <div class="bar"><label>เครื่อง<select id="k-unit">${UNITS.map(u=>`<option value="${u.id}">${u.name}</option>`).join('')}</select></label><button id="k-out">ดาวน์โหลดตาราง CSV</button><button id="k-in">นำเข้าตาราง CSV</button><input type="file" id="k-file" accept=".csv,text/csv" hidden></div>
 <datalist id="k-tags"></datalist><div class="scroll"><table class="t" id="k-map"></table></div><p class="muted" id="k-free"></p>
 <div class="bar"><button id="k-save" class="main">บันทึกการเชื่อมข้อมูล</button><button id="k-undo">ยกเลิกที่แก้</button></div>`;$('setup').after(m)}
let kd=null,kdirty=false;const kmsg=t=>{$('k-msg').textContent=t};
async function loadLink(full){if(!API||!['superadmin','admin'].includes(me?.role))return;try{const d=await call('link');skew=d.now-Date.now();feed=d.live||{};if(full&&!kdirty||!kd)kd=d;else Object.assign(kd,{live:d.live,tags:d.tags,gw:d.gw});link={src:d.src||{},stale:d.stale};if(full)drawLink();else linkState();if(d.ver!==2)kmsg('ต้องอัปเดต Code.gs ใน Apps Script แล้ว Deploy เป็น New version ก่อน ไม่เช่นนั้นค่า CHWS/CHWR ของ CW02 จะไม่ถูกบันทึก')}
 catch(e){kmsg(/ไม่รู้จักคำสั่ง/.test(e.message)?'ต้องอัปเดต Code.gs ใน Apps Script แล้ว Deploy เป็น New version ก่อน':'อ่านข้อมูลไม่ได้: '+e.message)}}
function linkState(){for(const u of UNITS){const f=feed[u.id],n=f?shown(u).filter(p=>f.v[p[0]]!=null).length:0,r=document.querySelector(`#k-units tr[data-u="${u.id}"]`);if(!r)return;r.querySelector('.kt').textContent=f?stamp(f.t):'–';r.querySelector('.kn').textContent=`${n}/${shown(u).length}`;const c=r.querySelector('.ks');c.className='l ks '+(!f?'':fresh(u.id)?'ok':'bad');c.textContent=!f?'ยังไม่เคยได้รับค่า':fresh(u.id)?(f.test?'รับค่าทดสอบ':'รับค่าปกติ'):'ขาดการเชื่อมต่อ'}
 const u=$('k-unit').value;for(const c of document.querySelectorAll('#k-map [data-now]')){const p=P.find(x=>x[0]===c.dataset.now),v=feed[u]?.v[p[0]];c.textContent=v==null?'–':num(v,p[3])+' '+p[2]}
 const tags=Object.keys(kd.tags||{});$('k-tags').innerHTML=tags.map(t=>`<option value="${esc(t)}">${esc(kd.tags[t])}</option>`).join('');const used=new Set(Object.values(kd.map||{}).flatMap(m=>Object.values(m).map(x=>x.tag))),free=tags.filter(t=>!used.has(t));
 $('k-free').textContent=!tags.length?'ยังไม่มีจุดข้อมูลส่งเข้ามา':`ส่งเข้ามา ${tags.length} จุด`+(free.length?` ยังไม่จับคู่ ${free.length} จุด: ${free.slice(0,12).join(', ')}${free.length>12?' …':''}`:' จับคู่ครบแล้ว');
 $('k-key').textContent=kd.gw?`มีกุญแจใช้งานอยู่ สร้างเมื่อ ${stamp(kd.gw.at).slice(0,16)} โดย ${kd.gw.by}`:'ยังไม่มีกุญแจ เครื่องหน้างานยังส่งข้อมูลเข้ามาไม่ได้'}
function drawLink(){const su=me.role==='superadmin';$('k-new').disabled=$('k-off').disabled=!su;$('k-stale').value=kd.stale;
 $('k-units').innerHTML=`<thead><tr><th>เครื่อง</th><th class="l">แหล่งข้อมูล</th><th>รับค่าล่าสุด</th><th>จุดที่ได้รับ</th><th class="l">สถานะ</th></tr></thead><tbody>${UNITS.map(u=>`<tr data-u="${u.id}"><td>${u.name}</td><td class="l"><select aria-label="แหล่งข้อมูลของ ${u.name}"><option value="demo">ค่าจำลอง</option><option value="live"${kd.src[u.id]==='live'?' selected':''}>ข้อมูลจริง</option></select></td><td class="kt"></td><td class="kn"></td><td class="l ks"></td></tr>`).join('')}</tbody>`;drawMap()}
function drawMap(){const u=UNITS.find(x=>x.id===$('k-unit').value),m=kd.map[u.id]??={};$('k-map').innerHTML=`<thead><tr><th>ค่า</th><th class="l">ชื่อจุดใน DDC</th><th>ตัวคูณ</th><th>ตัวบวก</th><th>ค่าล่าสุด</th></tr></thead><tbody>${shown(u).map(p=>{const x=m[p[0]]||{};return `<tr data-k="${p[0]}"><td>${esc(label(p,u))} (${p[2]})</td><td class="l"><input data-f="tag" list="k-tags" style="width:230px;text-align:left" maxlength="80" aria-label="ชื่อจุดของ ${p[1]}" value="${esc(x.tag??'')}"></td><td><input data-f="k" type="number" step="any" style="width:120px" aria-label="ตัวคูณของ ${p[1]}" value="${x.k??1}"></td><td><input data-f="b" type="number" step="any" style="width:120px" aria-label="ตัวบวกของ ${p[1]}" value="${x.b??0}"></td><td data-now="${p[0]}"></td></tr>`}).join('')}</tbody>`;linkState()}
$('link').addEventListener('input',e=>{const t=e.target;if(t.id==='k-unit'||t.type==='file')return;const r=t.closest('tr');if(t.id==='k-stale')kd.stale=+t.value||5;else if(r?.dataset.u)kd.src[r.dataset.u]=t.value;else if(r?.dataset.k){const o={};for(const i of r.querySelectorAll('input'))o[i.dataset.f]=i.dataset.f==='tag'?i.value.trim():i.value===''?(i.dataset.f==='k'?1:0):+i.value;const m=kd.map[$('k-unit').value];if(o.tag)m[r.dataset.k]=o;else delete m[r.dataset.k]}else return;kdirty=true;kmsg('มีการแก้ไขที่ยังไม่บันทึก')});
$('k-unit').onchange=drawMap;$('k-undo').onclick=()=>{kdirty=false;kd=null;kmsg('');loadLink(true)};
$('k-save').onclick=async()=>{kmsg('กำลังบันทึก');try{await call('linkSet',{value:{src:kd.src,stale:kd.stale,map:kd.map}});kdirty=false;await loadLink(true);await pull(true);cardFor='';drawCard();const w=UNITS.filter(u=>isLive(u.id)&&!fresh(u.id));kmsg('บันทึกแล้ว'+(w.length?` แต่ ${w.map(u=>u.name).join(', ')} ยังไม่มีค่าใหม่ส่งเข้ามา หน้า 3D จะแสดงว่าขาดการเชื่อมต่อ`:''))}catch(e){kmsg('บันทึกไม่ได้: '+e.message)}};
let newKey='';const sure=(b,f)=>{if(kd.gw&&!b.dataset.sure){const t=b.textContent;b.dataset.sure=1;b.textContent='กดอีกครั้งเพื่อยืนยัน กุญแจเดิมจะใช้ไม่ได้';setTimeout(()=>{delete b.dataset.sure;b.textContent=t},5000);return}f()};
$('k-new').onclick=e=>sure(e.target,async()=>{try{newKey=await call('gwKey');await loadLink();$('k-key').textContent='กุญแจใหม่ แสดงครั้งเดียว คัดลอกไปใส่เครื่องหน้างานตอนนี้: '+newKey;$('k-copy').hidden=false}catch(x){kmsg('ไม่สำเร็จ: '+x.message)}});
$('k-off').onclick=e=>sure(e.target,async()=>{try{await call('gwKey',{off:true});newKey='';$('k-copy').hidden=true;await loadLink();kmsg('ยกเลิกกุญแจแล้ว เครื่องหน้างานส่งข้อมูลไม่ได้')}catch(x){kmsg('ไม่สำเร็จ: '+x.message)}});
$('k-copy').onclick=async()=>{try{await navigator.clipboard.writeText(newKey);kmsg('คัดลอกแล้ว')}catch{kmsg('คัดลอกไม่ได้ เลือกข้อความแล้วกด Ctrl+C')}};
$('k-out').onclick=async()=>{const r=[['unit','reading','description','tag','multiply','add']];for(const u of UNITS)for(const p of shown(u)){const x=kd.map[u.id]?.[p[0]]||{};r.push([u.name,p[0],`${label(p,u)} (${p[2]})`,x.tag??'',x.k??1,x.b??0])}try{await sendFile('iAHU_point_list.csv',r.map(x=>x.map(cell).join(',')).join('\r\n'))}catch(e){kmsg('ไม่ได้ดาวน์โหลด: '+e.message)}};
const parseCsv=t=>{const out=[];let r=[],c='',q=false;t=t.replace(/^\ufeff/,'');for(let i=0;i<t.length;i++){const h=t[i];if(q){if(h==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=h}else if(h==='"')q=true;else if(h===','){r.push(c);c=''}else if(h==='\n'){r.push(c.replace(/\r$/,''));out.push(r);r=[];c=''}else c+=h}if(c||r.length){r.push(c.replace(/\r$/,''));out.push(r)}return out};
$('k-in').onclick=()=>$('k-file').click();
$('k-file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const rows=parseCsv(await f.text()).slice(1);let n=0,bad=0;const map=Object.fromEntries(UNITS.map(u=>[u.id,{}]));for(const [a,k,,tag,m,b] of rows){const u=UNITS.find(x=>x.name===(a||'').trim());if(!u||!shown(u).some(p=>p[0]===k)){if((a||'').trim())bad++;continue}if((tag||'').trim()){map[u.id][k]={tag:tag.trim(),k:+m||1,b:+b||0};n++}}
 if(!n){kmsg('ไม่พบจุดข้อมูลในไฟล์ ใช้หัวตารางตามไฟล์ที่ดาวน์โหลดจากหน้านี้');return}kd.map=map;kdirty=true;drawMap();kmsg(`นำเข้า ${n} จุดแล้ว`+(bad?` ข้าม ${bad} แถวที่ไม่รู้จัก`:'')+' ตรวจแล้วกดบันทึก')};
setInterval(()=>{if(page==='link'&&!document.hidden)loadLink()},15e3);

all('[data-page]').forEach(b=>b.onclick=()=>{location.hash=NAMES[b.dataset.page];show(b.dataset.page)});
const route=()=>{const k=Object.keys(NAMES).find(k=>'#'+NAMES[k]===location.hash)||'live';show(k==='users'&&me?.role!=='superadmin'||k==='link'&&!['superadmin','admin'].includes(me?.role)?'live':k)};addEventListener('hashchange',()=>(!GATED||me)&&route());
$('banner-go').onclick=()=>{$('banner').hidden=true;location.hash='database';show('data');$('b-table').scrollIntoView()};

// ---------- 6 3D scene (metres, Z up)
let size=null,fly=()=>{};
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
function scene(){
 const T=THREE,cv=$('gl'),R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputEncoding=T.sRGBEncoding;
 const S=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.3,220);cam.up.set(0,0,1);
 S.add(new T.HemisphereLight(0xffffff,0xa8a69e,.78));const sun=new T.DirectionalLight(0xffffff,.62);sun.position.set(-12,-26,40);S.add(sun);
 const root=new T.Group();root.scale.setScalar(.001);S.add(root);root.updateMatrixWorld(true);
 const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer,geo={};
 const G=n=>geo[n]??=(m=>{const q=new Uint16Array(bin(m.p)),a=new Float32Array(q.length);for(let i=0;i<q.length;i++)a[i]=q[i]*m.s+m.o[i%3];const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(bin(m.n)),3,true));g.setIndex(new T.BufferAttribute(m.w===2?new Uint16Array(bin(m.i)):new Uint32Array(bin(m.i)),1));return g})(IAHU_MESH[n]);
 const mats={},M=(c,o={})=>mats[c+JSON.stringify(o)]??=new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),roughness:.72,metalness:.08,side:T.DoubleSide,...o});
 const lineM=new T.LineBasicMaterial({color:0x33424d,transparent:true,opacity:.45});
 const put=(n,m,p=root,edge=false)=>{const o=new T.Mesh(G(n),m);p.add(o);if(edge)o.add(new T.LineSegments(geo['e:'+n]??=new T.EdgesGeometry(G(n),28),lineM));return o};
 // building; columns light grey as asked
 put('room_slab',M(0xd9d5cb));put('room_walls',M(0xf3f1ec),root,true);put('room_columns',M(0xd3d7da),root,true);put('room_pads',M(0xc3c3bd),root,true);
 for(const n in IAHU_MESH)if(n.startsWith('duct_'))put(n,M(n.includes('sad')?0x8fc1ec:n.includes('rad')?0xf0bd88:n.includes('fad')?0x9ad594:0xc2c7c6),root,true);
 for(const n of ['me1','me2']){for(const k of ['chs','chr'])put('pipe_'+k+'_'+n,M(0xdde2e5,{transparent:true,opacity:.6}))}
 for(const y of [-7478,-9723]){const a=put('exfan',M(0xa9bab0),root,true),b=put('exduct',M(0xc2c7c6),root,true);a.position.set(4577,y,0);b.position.set(4577,y,0)}
 const frame=(o,at,z,x)=>{const Z=new T.Vector3(...z),X=new T.Vector3(...x),Y=new T.Vector3().crossVectors(Z,X);o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,Z));o.position.set(...at);root.add(o)};
 const cyl=(r,h,c)=>new T.Mesh(new T.CylinderGeometry(r,r,h,20),M(c));
 for(const [n,k,at,z,x] of IAHU_PLACED){if(k==='ddc'||k==='cb'){frame(put(k,M(0xe6e8e4),new T.Group(),true),at,z,x);continue}
  const d=+k.slice(2),g=new T.Group(),b=cyl(d*.85,k[1]==='b'?58:d*1.6,k[1]==='b'?0x6f8796:0xb08a4a);b.rotation.z=Math.PI/2;g.add(b);const st=cyl(d*.14,d*1.4,0x9aa5ab);st.rotation.x=Math.PI/2;st.position.z=d*1.1;g.add(st);
  if(k[1]==='b'){const w=new T.Mesh(new T.TorusGeometry(d*.6,d*.08,8,22),M(0xd24a34));w.position.z=d*1.8;g.add(w)}else{const w=new T.Mesh(new T.BoxGeometry(d*1.5,d*1.2,d*1.1),M(0xf0ad3e));w.position.z=d*2;g.add(w)}frame(g,at,z,x)}
 // machines
 const body={},wheels={},shells=[],hit=[],coils=[];
 const COIL=[0xd9dee1,0x93d3fa,0x0078e6].map(c=>new T.Color(c).convertSRGBToLinear()); // idle light grey, CW01 pale blue, CW02 strong blue
 const place={'01':[30014,-15483,116],'02':[29566,-10207,116],'03':[29566,-5777,116],'04':[29566,-2815,116],'05':[881,-12832,400]};
 const col=n=>n.includes('door')?0xe9eef1:n.includes('filters')?0xf4f1e4:n.includes('wheel')?0x1d78d6:n.includes('damper')?0x9fb0ba:0xb6c1c8;
 for(const u of UNITS){const g=new T.Group(),oa=u.id==='oa';root.add(g);if(!oa){g.position.set(...place[u.id]);if(u.id==='03')g.scale.y=-1}wheels[u.id]=[];const parts={},spot=(k,n)=>{const m=G(n);m.computeBoundingBox();const b=m.boundingBox,c=b.getCenter(new T.Vector3());c.z=b.max.z-(b.max.z-b.min.z)*.18;parts[k]=c};spot('v1',oa?'o.coil':'a.coil_pre');if(!oa)spot('v2','a.coil_main');spot('fan',oa?'o.fan_frame':'a.fan_frame');
  for(const n in IAHU_MESH){if(!n.startsWith(oa?'o.':'a.'))continue;const side=u.id==='05'&&(n==='a.casing'||n==='a.damper'),src=side?n.replace('a.','a5.'):n;
   const shell=/casing|door/.test(n),m=shell?new T.MeshStandardMaterial({color:new T.Color(n.includes('door')?0xe9eef1:0xc3cdd3).convertSRGBToLinear(),roughness:.6,metalness:.1,side:T.DoubleSide,transparent:true}):n.includes('coil')?new T.MeshStandardMaterial({color:COIL[0].clone(),roughness:.6,metalness:.05,side:T.DoubleSide}):M(col(n));
   if(n.includes('coil'))coils.push({u:u.id,v:n==='a.coil_main'?'v2':'v1',m}); // CW01 is the return-air side coil, CW02 the fan side
   if(n.includes('wheel')){const q=G(src);q.computeBoundingBox();const c=q.boundingBox.getCenter(new T.Vector3()),h=new T.Group();h.position.copy(c);const o=new T.Mesh(q,m);o.position.copy(c).negate();h.add(o);g.add(h);wheels[u.id].push(h)}
   else{const o=put(src,m,g,shell);if(shell)shells.push(o)}}
  g.updateMatrixWorld(true);for(const k in parts)parts[k].applyMatrix4(g.matrixWorld);const bx=new T.Box3().setFromObject(g);const s=bx.getSize(new T.Vector3()),c=bx.getCenter(new T.Vector3()),h=new T.Mesh(new T.BoxGeometry(s.x,s.y,s.z),new T.MeshBasicMaterial({visible:false}));h.position.copy(c);h.userData.id=u.id;S.add(h);hit.push(h);body[u.id]={c,s,part:parts,top:new T.Vector3(c.x,c.y,bx.max.z+(u.room==='ME1'?1.55:.5))}}
 const xray=on=>{for(const o of shells){o.material.opacity=on?.2:1;o.material.depthWrite=!on;o.renderOrder=on?2:0}};xray(true);
 $('xray').onclick=e=>{const on=e.target.getAttribute('aria-pressed')!=='true';e.target.setAttribute('aria-pressed',on);xray(on)};
 // water: a pipe run takes its colour only while a unit it feeds has that coil's valve open; otherwise it stays light grey
 const pipeM={s:M(0x1470e0,{roughness:.45}),r:M(0xe8602c,{roughness:.45})},pieces=new Map(),V3=p=>new T.Vector3(...p).multiplyScalar(.001);
 const piece=(key,make,mat,user)=>{let x=pieces.get(key);if(!x){x={o:new T.Mesh(make(),mat),users:[]};S.add(x.o);pieces.set(key,x)}x.users.push(user)};
 for(const k in IAHU_ROUTES){const u=k.slice(0,2),dir=k[2],coil=k[3],me2=u==='oa'||u==='05';let pts=IAHU_ROUTES[k].map(p=>[...p]);if(dir==='r')pts.reverse(); // now source first
  if(me2)pts.splice(1,0,[pts[0][0],-1300,pts[0][2]]);const n=pts.length-1,end=u==='oa'?89:coil==='1'?60:73;
  const dia=i=>me2?(i<1?168:u==='oa'?(i<4?114:89):i<5?114:end):i<2?168:i<3?114:i<n-3?89:end; // sizes on drawing AC-01
  const user={u,v:'v'+coil},v=pts.map(V3),cut=(i)=>{if(i<=0||i>=n)return 0;const d=Math.min(dia(i-1),dia(i));return v[i-1].clone().sub(v[i]).normalize().dot(v[i+1].clone().sub(v[i]).normalize())<-.99?0:1.35*d/1000};
  for(let i=0;i<n;i++){const a=v[i],b=v[i+1],L=a.distanceTo(b),t=b.clone().sub(a).normalize(),r=dia(i)/2000+.004,p0=a.clone().addScaledVector(t,Math.min(cut(i),L*.5)),p1=b.clone().addScaledVector(t,-Math.min(cut(i+1),L*.5)),h=p0.distanceTo(p1);
   if(h>.002)piece([dir,i,r,...p0.toArray(),...p1.toArray()].join(),()=>{const g=new T.CylinderGeometry(r,r,h,16,1,true);g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),t)));g.translate((p0.x+p1.x)/2,(p0.y+p1.y)/2,(p0.z+p1.z)/2);return g},pipeM[dir],user);
   if(i<n-1&&cut(i+1)){const t2=v[i+2].clone().sub(b).normalize(),c=Math.min(cut(i+1),L*.5),q0=p1,q1=b.clone().addScaledVector(t2,Math.min(cut(i+1),b.distanceTo(v[i+2])*.5)),rb=Math.min(dia(i),dia(i+1))/2000+.004;piece(['b',dir,rb,...q0.toArray(),...q1.toArray()].join(),()=>new T.TubeGeometry(new T.QuadraticBezierCurve3(q0,b,q1),8,rb,16),pipeM[dir],user)}}}
 // air: a soft rippling sheet at each duct mouth, and continuous wave lines running through the machine.
 // Colour follows the owner's sketch: untreated air pale blue; after CW01 teal; after CW02 deep blue; after both coils (Super Cool) violet.
 const AIR=[];const mouth=(u,kind,o,d,w,h,color)=>AIR.push({u,kind,o:V3(o),d:new T.Vector3(...d),w,h,color});
 const cS=0x1b8cf2,cR=0xf08020;
 for(const [u,x,ys,yr,z] of [['04',28840,-2815,-4266,2904],['03',28840,-5777,-7357,2904],['02',28184,-10207,-12970,2854]]){mouth(u,1,[x,ys,z],[-1,0,0],1.2,.44,cS);mouth(u,-1,[x,yr,z],[-1,0,0],1.2,.44,cR)}
 mouth('01',1,[30464,-17840,2854],[0,-1,0],1.2,.44,cS);mouth('01',-1,[35904,-15483,2854],[1,0,0],1.2,.44,cR);
 mouth('05',1,[1340,-15850,1854],[0,-1,0],1.2,.44,cS);mouth('05',-1,[3800,-15850,1854],[0,-1,0],1.2,.44,cR);
 mouth('oa',1,[5872,-5215,1578],[1,0,0],1.36,.3,0x1f9d55);mouth('oa',-1,[484,-5215,930],[-1,0,0],1.1,.95,0x6f8794);
 // s runs 0 at the mouth to 1 outside; uDir +1 blows out, -1 draws in
 const clockU={value:0},pxU={value:600};
 const HEADV=`uniform float uT,uDir,uW,uH;uniform vec3 uO,uD;const float L=2.7;vec3 side(){return normalize(cross(uD,vec3(0.,0.,1.)));}
  float drop(float s){return uDir>0.?-.34*s*s:0.;}float wide(float s){return 1.+.45*s;}`;
 const FADE=`float ends(float s){return smoothstep(0.,.14,s)*(1.-smoothstep(.5,1.,s));}`;
 const mat=(x,vs,fs)=>new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uT:clockU,uOn:{value:0},uDir:{value:x.kind},uW:{value:x.w},uH:{value:x.h},uO:{value:x.o},uD:{value:x.d},uPx:pxU,uC:{value:new T.Color(x.color)}},vertexShader:HEADV+vs,fragmentShader:'uniform float uT,uOn,uDir;uniform vec3 uC;'+FADE+fs});
 const sheet=x=>{const nx=46,ny=14,P0=[],I=[];for(const lay of x.h>.6?[-.36,0,.36]:[-.3,.3]){const b=P0.length/3;for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)P0.push(i/nx,j/ny-.5,lay);for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const k=b+i*(ny+1)+j;I.push(k,k+1,k+ny+1,k+1,k+ny+2,k+ny+1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P0,3));g.setIndex(I);
  return new T.Mesh(g,mat(x,`varying float vS,vY,vW;void main(){float s=position.x;float w=sin(s*9.-uDir*uT*1.9+position.y*2.2+position.z*3.);vec3 p=uO+uD*(s*L-.2)+side()*position.y*uW*wide(s)+vec3(0.,0.,position.z*uH*wide(s)+w*.1*smoothstep(0.,.35,s)+drop(s));vS=s;vY=position.y;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   `varying float vS,vY,vW;void main(){float edge=1.-smoothstep(.32,.5,abs(vY));float a=(.16+.46*smoothstep(-.2,1.,vW))*edge*ends(vS)*uOn;gl_FragColor=vec4(uC,a);}`))};
 const TONE={raw:0x7fd4ff,cw1:0x00a3c7,cw2:0x006fe6,both:0x5b12c9};
 const toneOf=(u,zone)=>{const f=units[u].fn,one=live[u].v1>2,two=u!=='oa'&&live[u].v2>2;
  if(zone==='in')return TONE.raw;if(u==='oa')return !one?TONE.raw:f==='pre'?TONE.cw1:TONE.cw2;
  return zone==='mid'?(one?TONE.cw1:TONE.raw):one&&two?TONE.both:two?TONE.cw2:one?TONE.cw1:TONE.raw};
 const waves=[]; // each: one zone of one unit
 // the look (1 to 4) is chosen on the settings page: 1 travelling wave, 2 wave with a running light, 3 wave with a fading tail, 4 soft ribbon
 const waveU={value:1};
 const wave=(u,zone,paths)=>{const A={position:[],nxt:[],off:[],e:[],m:[],env:[]},I=[];let b=0;for(const {pts,flat,phase=0} of paths){const c=new T.CatmullRomCurve3(pts,false,'catmullrom',.25),L=c.getLength(),n=Math.max(24,Math.ceil(L*46)),P0=[],D0=[];
   for(let i=0;i<=n;i++){const g=c.getTangentAt(i/n);P0.push(c.getPointAt(i/n));D0.push(flat||new T.Vector3().crossVectors(g,new T.Vector3(0,1,0)).normalize())}
   for(let i=0;i<=n;i++){const o=P0[i],k=i<n?P0[i+1]:o.clone().multiplyScalar(2).sub(P0[i-1]),x=i/n*L;for(const e of [-1,1]){A.position.push(...o.toArray());A.nxt.push(...k.toArray());A.off.push(...D0[i].toArray());A.e.push(e);A.m.push(x,phase*.9,L/n);A.env.push(Math.min(1,x*7,(L-x)*7))}}
   for(let i=0;i<n;i++){const k=b+i*2;I.push(k,k+1,k+2,k+1,k+3,k+2)}b+=(n+1)*2}
  const g=new T.BufferGeometry();for(const k in A)g.setAttribute(k,new T.Float32BufferAttribute(A[k],k==='e'||k==='env'?1:3));g.setIndex(I);
  const o=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uT:clockU,uK:waveU,uOn:{value:0},uC:{value:new T.Color(TONE.raw)}},
   vertexShader:`attribute vec3 nxt,off,m;attribute float e,env;uniform float uT,uK;varying float vD,vE,vA;
    float w(float x){return sin(x*13.-uT*4.6+m.y)*.042*(.35+.65*env);}
    void main(){vec4 a=viewMatrix*vec4(position+off*w(m.x),1.),b=viewMatrix*vec4(nxt+off*w(m.x+m.z),1.);vec2 t=normalize(b.xy-a.xy+1e-6);vD=m.x/.95-uT*.75+m.y*.2;
     float h=uK<1.5?.016:uK<2.5?.017:uK<3.5?.004+.016*fract(vD):.042;a.xy+=vec2(-t.y,t.x)*e*h;vE=e;vA=env;gl_Position=projectionMatrix*a;}`,
   fragmentShader:`uniform float uOn,uK;uniform vec3 uC;varying float vD,vE,vA;void main(){float d=fract(vD),edge=1.-smoothstep(.55,1.,abs(vE)),a;
    if(uK<1.5)a=edge;else if(uK<2.5)a=edge*(.38+.62*smoothstep(.3,.72,d)*(1.-smoothstep(.8,1.,d)));else if(uK<3.5)a=edge*smoothstep(.12,.7,d)*(1.-smoothstep(.93,1.,d));else a=(1.-vE*vE)*.62;
    gl_FragColor=vec4(uC,a*uOn*smoothstep(0.,.5,vA));}`}));
  o.frustumCulled=false;o.renderOrder=6;S.add(o);waves.push({u,zone,o})};
 const Z=new T.Vector3(0,0,1),four=[420,780,1140,1500];
 for(const u of ['01','02','03','04','05']){const [X,Y,H]=place[u],f=u==='03'?-1:1,W=(x,y,z)=>new T.Vector3((X+x)/1000,(Y+y*f)/1000,(H+z)/1000),side=u==='05';
  // return box to CW01, CW01 to CW02, CW02 to the fan wall, fan section to the supply collar; local mm along the unit
  wave(u,'in',four.map((z,i)=>({phase:i,...(side?{flat:Z,pts:[W(3270,-790,570+i*120),W(3270,-420,660+(z-660)*.4),W(3180,-90,z),W(2990,0,z),W(2660,0,z)]}:{pts:[W(3390-i*95,0,1830),W(3390-i*95,0,z+150),W(3320-i*95,0,z+25),W(3190-i*95,0,z),W(2660,0,z)]})})));
  wave(u,'mid',four.map((z,i)=>({phase:i,pts:[W(2420,0,z),W(2090,0,z),W(1760,0,z)]})));
  wave(u,'out',four.map((z,i)=>({phase:i,pts:[W(1520,0,z),W(1250,0,z),W(985,0,z)]})));
  wave(u,'out',[-1,0,1].map(i=>({phase:i,...(side?{flat:Z,pts:[W(600,0,850+i*260),W(500,-250,800+i*200),W(470,-520,750+i*150),W(470,-790,750+i*150)]}:{pts:[W(610,i*380,980),W(500,i*380,1180),W(450,i*380,1420),W(450,i*380,1830)]})})))}
 {const W=(x,z)=>new T.Vector3((3284-x)/1000,-5.215,(116+z)/1000),h=[400,720,1040,1360];
  wave('oa','in',h.map((z,i)=>({phase:i,pts:[W(2740,z),W(2200,z),W(1690,z)]})));wave('oa','out',h.map((z,i)=>({phase:i,pts:[W(1450,z),W(1200,z),W(930,z)]})));wave('oa','out',[-1,0,1].map(i=>({phase:i,pts:[W(600,900+i*330),W(330,900+i*270),W(20,900+i*220)]})))}
 // three lines at every duct mouth, drawn in for return and out for supply
 for(const x of AIR){const sd=new T.Vector3().crossVectors(x.d,Z).normalize(),flat=sd.clone().add(new T.Vector3(0,0,.8)).normalize(),at=(k,c)=>x.o.clone().addScaledVector(x.d,k).addScaledVector(sd,c*x.w*.72);
  wave(x.u,x.kind>0?'out':'in',[-.5,0,.5].map(c=>{const p=[at(-.3,c),at(.6,c),at(1.6,c)];return {flat,pts:x.kind>0?p:p.reverse()}}))}
 const sheets=AIR.map(x=>{const o=sheet(x);o.frustumCulled=false;o.renderOrder=5;S.add(o);return o}),want=new T.Color();
 const flow=t=>{clockU.value=t;waveU.value=clamp(Math.round(cfg.sys.wave)||1,1,4);for(const {o,users} of pieces.values())o.visible=users.some(x=>live[x.u][x.v]>2);
  for(const c of coils){const tone=c.u==='oa'?(units.oa.fn==='pre'?1:2):c.v==='v1'?1:2;c.m.color.lerpColors(COIL[0],COIL[tone],clamp((live[c.u][c.v]||0)/12,0,1))}
  const paint=(o,u,zone,k)=>{const on=clamp(airOf(u)/2500,0,1);o.visible=on>.02;o.material.uniforms.uOn.value=on*k;o.material.uniforms.uC.value.lerp(want.set(toneOf(u,zone)),.06)};
  for(const w of waves)paint(w.o,w.u,w.zone,1);AIR.forEach((x,i)=>paint(sheets[i],x.u,x.kind>0?'out':'in',cfg.sys.veil?.42:0))};
 for(const x of AIR)body[x.u].part[x.kind>0?'sup':'ret']=x.o;
 // camera
 const orb=new T.OrbitControls(cam,cv);orb.enableDamping=true;orb.maxPolarAngle=1.5;orb.minDistance=3;orb.maxDistance=90;
 let go=null;const V=(x,y,z)=>new T.Vector3(x,y,z);
 const aim=(c,r,az,el,cut)=>{const w=cv.clientWidth,h=cv.clientHeight,wide=w>760,f=Math.tan(cam.fov*Math.PI/360),d=r/Math.sin(Math.atan(f*Math.min(1,(wide?(w-440)/h:w/h)))) ,a=az*Math.PI/180,e=el*Math.PI/180;
  const p=V(c.x+d*Math.sin(a)*Math.cos(e),c.y-d*Math.cos(a)*Math.cos(e),c.z+d*Math.sin(e));
  if(wide)cam.setViewOffset(w,h,-215,30,w,h);else cam.setViewOffset(w,h,0,-25,w,h);
  if(cut||still){orb.target.copy(c);cam.position.copy(p);go=null}else go={a:cam.position.clone(),b:p,c:orb.target.clone(),d:c.clone(),t:0}};
 const VIEW={all:[V(17.2,-8.6,1),18.6,-10,46],me1:[V(31.6,-9.3,1.6),10.4,-42,36],me2:[V(2.3,-9,1.1),7.6,36,36]};let view='all';
 const look=(n,cut)=>{view=n;all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===n));if(VIEW[n])aim(...VIEW[n],cut);else{const b=body[n];aim(b.c,3.9,n==='03'?-35:n==='05'?160:n==='oa'?150:-150+360,28,cut)}};
 all('[data-view]').forEach(b=>b.onclick=()=>look(b.dataset.view));fly=id=>look(id);orb.addEventListener('start',()=>go=null);
 let sw=0,sh=0; // same size again (back from another page): keep the camera where the user left it
 size=()=>{const w=$('stage').clientWidth,h=$('stage').clientHeight;if(!w||!h||(w===sw&&h===sh))return;sw=w;sh=h;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();pxU.value=h*R.getPixelRatio()/Math.tan(cam.fov*Math.PI/360)/2;look(view,true)};
 new ResizeObserver(()=>size()).observe($('stage'));
 const ray=new T.Raycaster(),m2=new T.Vector2(),pick=e=>{const r=cv.getBoundingClientRect();m2.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(m2,cam);return ray.intersectObjects(hit)[0]?.object.userData.id||null};
 cv.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!e.buttons){const id=pick(e);cv.style.cursor=id?'pointer':'grab';over(id,e)}});cv.addEventListener('pointerleave',()=>over(null));
 let down=null;cv.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];over(null)});cv.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<6){const id=pick(e);if(id){sel=id;drawCard();if(body[view]&&view!==id)look(id)}}});
 const a=new T.Vector3();let last=performance.now(),clock=0;
 const draw=now=>{requestAnimationFrame(draw);const dt=Math.min(.1,(now-last)/1e3);last=now;if(page!=='live'||document.hidden)return;if(!still)clock+=dt;
  if(go){go.t=Math.min(1,go.t+dt/.8);const k=go.t*go.t*(3-2*go.t);cam.position.lerpVectors(go.a,go.b,k);orb.target.lerpVectors(go.c,go.d,k);if(go.t===1)go=null}
  orb.update();for(const u of UNITS)if(!still)for(const w of wheels[u.id])w.rotation.x+=dt*spinOf(u.id)*.22;flow(clock);R.render(S,cam);
  const w=cv.clientWidth,h=cv.clientHeight,seen=[];
  const on=chipsOn&&view===sel&&!go&&cam.position.distanceTo(body[sel].c)<(w>760?17:24)?sel:'';
  if(chipFor!==on){chipFor=on;const u=UNITS.find(x=>x.id===on);chipBox.innerHTML=u?`<svg aria-hidden="true">${CHIPS[u.type].map(()=>'<line/><circle r="4"/>').join('')}</svg>`+CHIPS[u.type].map(c=>`<div class="chip"><b>${c[1]}</b>${c[2].map(([n,k])=>`<div><span>${n}</span><em data-k="${k}"></em></div>`).join('')}</div>`).join(''):'';fillChips()}
  if(on){const wide=w>760,L=wide?460:6,cw=wide?158:118,els=[...chipBox.querySelectorAll('.chip')],ln=chipBox.querySelectorAll('line'),ci=chipBox.querySelectorAll('circle'),ps=CHIPS[UNITS.find(x=>x.id===on).type].map((c,i)=>{a.copy(body[on].part[c[0]]).project(cam);return {i,up:/^v/.test(c[0]),x:(a.x+1)/2*w,y:(1-a.y)/2*h,hgt:els[i].offsetHeight}});
   for(const up of [true,false]){const r=ps.filter(p=>p.up===up).sort((p,q)=>p.x-q.x),gap=8,span=r.length*(cw+gap)-gap;let x=clamp(r.reduce((s,p)=>s+p.x,0)/r.length-span/2,L,Math.max(L,w-6-span));for(const p of r){p.l=x;p.t=up?(wide?118:104):h-p.hgt-14;x+=cw+gap}}
   for(const p of ps){els[p.i].style.transform=`translate(${p.l}px,${p.t}px)`;const l=ln[p.i];l.setAttribute('x1',p.x);l.setAttribute('y1',p.y);l.setAttribute('x2',p.l+cw/2);l.setAttribute('y2',p.up?p.t+p.hgt:p.t);ci[p.i].setAttribute('cx',p.x);ci[p.i].setAttribute('cy',p.y)}}
  for(const u of UNITS){if(on){tags[u.id].style.visibility='hidden';continue}a.copy(body[u.id].top).project(cam);seen.push({t:tags[u.id],x:(a.x+1)/2*w,y:(1-a.y)/2*h,z:a.z})}
  seen.sort((p,q)=>q.y-p.y);seen.forEach((p,i)=>{for(const q of seen.slice(0,i))if(!q.out&&Math.abs(p.x-q.x)<142&&p.y>q.y-52)p.y=q.y-52; // names never cover each other
   p.out=p.z>1||p.x<-60||p.x>w+60||p.y<20||p.y>h+60;p.t.style.visibility=p.out?'hidden':'';p.t.style.left=p.x+'px';p.t.style.top=p.y+'px'})};
 size();$('load').hidden=true;requestAnimationFrame(draw)}

// ---------- 7 database page
let rows=[],at=0;const PER=60;
const parseDay=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
{const n=new Date(),w=new Date(n.getFullYear(),n.getMonth(),n.getDate()-1);$('d-from').value=day(w);$('d-to').value=day(n)}
$('d-unit').innerHTML='<option value="">ทุกเครื่อง</option>'+UNITS.map(u=>`<option value="${u.id}">${u.name}</option>`).join('');
$('d-param').innerHTML=P.map(p=>`<option value="${p[0]}">${p[1]} (${p[2]})</option>`).join('');$('d-param').value='sat';
async function loadData(){if(!store||!$('d-from').value||!$('d-to').value)return;$('d-msg').textContent='กำลังอ่านข้อมูล';
 try{const b=parseDay($('d-to').value);b.setDate(b.getDate()+1);rows=rowsOf(await store.range('logs',+parseDay($('d-from').value),+b-1),$('d-unit').value).reverse();at=0;$('d-msg').textContent=rows.length?`${rows.length.toLocaleString()} แถว บันทึกทุก ${cfg.sys.log} นาที`:'ยังไม่มีข้อมูลในช่วงที่เลือก';drawRows();drawChart();drawBackups()}catch(e){$('d-msg').textContent='อ่านข้อมูลไม่ได้ ลองกดแสดงข้อมูลอีกครั้ง'}}
function drawRows(){$('d-table').innerHTML=`<thead><tr>${HEAD.map((h,i)=>`<th class="${i<3?'l':''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(at,at+PER).map(x=>`<tr><td>${stamp(x.t)}</td><td class="l">${x.unit.name}</td><td class="l">${esc(FN[x.r.fn]||'')}</td>${P.map(p=>`<td class="${status(x.unit,p[0],x.r[p[0]],x.r.fn,true,!!x.r.real)}">${num(x.r[p[0]],p[3])}</td>`).join('')}<td class="l">${x.r.real?'จริง':'จำลอง'}</td></tr>`).join('')}</tbody>`;
 $('d-page').textContent=rows.length?`${at+1}–${Math.min(at+PER,rows.length)} จาก ${rows.length.toLocaleString()}`:'';$('d-prev').disabled=!at;$('d-next').disabled=at+PER>=rows.length}
const LINE={'01':'#1c7ed6','02':'#e8590c','03':'#2f9e44','04':'#9c36b5','05':'#c2255c',oa:'#0c8599'};
function drawChart(){const s=$('chart'),w=s.clientWidth,h=260,p=P.find(x=>x[0]===$('d-param').value),r=rows.filter(x=>x.r[p[0]]!=null);if(!w)return;if(!r.length){s.innerHTML='';return}
 const vs=r.map(x=>x.r[p[0]]),t1=r[0].t,t0=Math.min(r[r.length-1].t,t1-6e4);let a=Math.min(...vs),b=Math.max(...vs);const m=Math.max((b-a)*.12,.5);a-=m;b+=m;const X=t=>46+(w-130)*(t-t0)/(t1-t0),Y=v=>h-28-(h-44)*(v-a)/(b-a);
 let o='';for(let i=0;i<5;i++){const v=a+(b-a)*i/4;o+=`<line x1="46" x2="${w-84}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="40" y="${Y(v)+4}" text-anchor="end">${num(v,b-a>40?0:1)}</text>`}
 o+=`<text x="46" y="${h-6}">${stamp(t0).slice(5,16)}</text><text x="${w-84}" y="${h-6}" text-anchor="end">${stamp(t1).slice(5,16)}</text>`;
 const ends=[];for(const u of UNITS){const d=r.filter(x=>x.unit.id===u.id),k=Math.ceil(d.length/600);if(!d.length)continue;const q=d.filter((_,i)=>i%k===0);o+=q.length>1?`<polyline fill="none" stroke-width="2" stroke="${LINE[u.id]}" points="${q.map(x=>X(x.t).toFixed(1)+','+Y(x.r[p[0]]).toFixed(1)).join(' ')}"/>`:`<circle r="4" cx="${X(q[0].t)}" cy="${Y(q[0].r[p[0]])}" fill="${LINE[u.id]}"/>`;ends.push([Y(d[0].r[p[0]]),u])}
 ends.sort((x,y)=>x[0]-y[0]);for(let i=1;i<ends.length;i++)ends[i][0]=Math.max(ends[i][0],ends[i-1][0]+16);for(let i=ends.length-1,m=h-30;i>=0;i--,m-=16)ends[i][0]=Math.min(ends[i][0],m);for(const [y,u] of ends)o+=`<text x="${w-76}" y="${y+4}" style="fill:${LINE[u.id]};font-weight:600">${u.name}</text>`;s.innerHTML=o}
new ResizeObserver(()=>page==='data'&&drawChart()).observe($('chart'));
$('d-load').onclick=loadData;$('d-unit').onchange=$('d-from').onchange=$('d-to').onchange=loadData;$('d-param').onchange=drawChart;$('d-prev').onclick=()=>{at-=PER;drawRows()};$('d-next').onclick=()=>{at+=PER;drawRows()};
const saveFile=async(name,text,msg)=>{try{await download(name,text);msg.textContent='ส่งไฟล์ '+name+' แล้ว'}catch(e){msg.textContent='ไม่ได้ดาวน์โหลด: '+(e.message||'ถูกยกเลิก')}};
$('d-csv').onclick=()=>rows.length?saveFile(`iAHU_${$('d-from').value}_${$('d-to').value}.csv`,csv([...rows].reverse()),$('d-msg')):$('d-msg').textContent='ยังไม่มีข้อมูลให้ดาวน์โหลดในช่วงที่เลือก';
function drawBackups(){const n=(lastBackup()??firstLog??Date.now())+cfg.sys.backup*864e5;$('b-next').textContent=API?`Google สำรองเป็นไฟล์ CSV ลง Drive ให้เองทุก ${cfg.sys.backup} วัน แม้ไม่มีใครเปิดหน้านี้ เก็บไว้ ${KEEP} ชุดล่าสุดในโฟลเดอร์ Backup CSV`:`สำรองอัตโนมัติทุก ${cfg.sys.backup} วัน รอบถัดไป ${stamp(n).slice(0,16)} ถ้าไม่มีใครเปิดหน้านี้ตอนครบกำหนด จะสำรองทันทีที่เปิดครั้งถัดไป เก็บไว้ ${KEEP} ชุดล่าสุด`;
 $('b-table').innerHTML=backups.length?`<thead><tr><th>สำรองเมื่อ</th><th class="l">ช่วงข้อมูล</th><th>แถว</th><th></th></tr></thead><tbody>${backups.map((b,i)=>`<tr><td>${stamp(b.to)}</td><td class="l">${stamp(b.from).slice(0,16)} ถึง ${stamp(b.to).slice(0,16)}</td><td>${(+b.rows).toLocaleString()}</td><td><button data-b="${i}">ดาวน์โหลด CSV</button></td></tr>`).join('')}</tbody>`:'<tbody><tr><td>ยังไม่มีชุดสำรอง</td></tr></tbody>'}
$('b-table').onclick=async e=>{const b=backups[e.target.dataset?.b];if(!b)return;$('b-msg').textContent='กำลังเตรียมไฟล์';try{if(API){const text=await call('file',{id:b.id});await saveFile(b.name,text.slice(text.indexOf('\r\n')+2),$('b-msg'));return}const a=await store.range('backups',b.to,b.to+b.parts-1);if(a.length!==b.parts)throw Error('ชุดสำรองไม่ครบ');await saveFile(`iAHU_backup_${stamp(b.to).slice(0,10)}.csv`,a.map(p=>p.csv).join('\r\n'),$('b-msg'))}catch(x){$('b-msg').textContent='ไม่ได้ดาวน์โหลด: '+x.message}};
$('b-now').onclick=async()=>{if(!store||busy)return;busy=true;$('b-msg').textContent='กำลังสำรอง';try{await readBackups();const ok=await makeBackup(lastBackup()?lastBackup()+1:0,Date.now());await readBackups();$('b-msg').textContent=ok?'สำรองแล้ว':'ไม่มีข้อมูลใหม่ตั้งแต่ครั้งล่าสุด';drawBackups()}catch(e){$('b-msg').textContent='สำรองไม่ได้: '+(e.message||'ลองใหม่อีกครั้ง')}finally{busy=false}};

// ---------- 8 settings page. Inputs hold a path into cfg, such as AHU.pre.v1
let type='AHU',dirty=false,draft=null;
const get=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o),set=(o,p,v)=>{const k=p.split('.'),l=k.pop();get(o,k.join('.'))[l]=v};
const inp=(p,name,min=0,max=100,st='any')=>`<input type="number" id="f-${p.replace(/\./g,'-')}" data-p="${p}" min="${min}" max="${max}" step="${st}" aria-label="${esc(name)}" value="${get(draft,p)??''}">`;
const SYS=[['near','แถบเหลืองก่อนถึงขีดจำกัด (%)',1,45],['log','บันทึกข้อมูลทุก (นาที)',1,60],['backup','สำรองข้อมูลทุก (วัน)',1,60],['keep','เก็บข้อมูลดิบไว้ (วัน)',14,365],['chws','จำลอง: CHWS (°C)',3,20],['rat','จำลอง: Return Air (°C)',15,40],['rarh','จำลอง: Return Air (%RH)',10,100],['fat','จำลอง: Fresh Air (°C)',10,45],['farh','จำลอง: Fresh Air (%RH)',10,100]];
// air look, with moving samples drawn the same way as in the 3D view
const WAVES=['คลื่นต่อเนื่อง','คลื่นมีแสงวิ่ง','คลื่นหางจาง','ริบบิ้นนุ่ม'],airBox=document.createElement('section');airBox.id='s-air';document.querySelector('#setup [data-type]').parentElement.before(airBox);
{const c=document.createElement('style');c.textContent='.waves{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.waves label{display:grid;gap:6px;padding:10px;border:1px solid var(--line);border-radius:10px;cursor:pointer;font-size:14px}.waves label:has(:checked){border:2px solid var(--act);padding:9px;font-weight:600}.waves canvas{width:100%;height:84px;background:#e2ddd1;border-radius:6px}.waves span{display:flex;gap:8px;align-items:center}.waves input{width:18px;min-height:18px;height:18px;margin:0}#s-air>label{display:inline-grid;gap:4px;font-size:14px;margin-top:14px}';document.head.append(c)}
function drawAir(){airBox.innerHTML=`<h3>เส้นลมในภาพ 3D</h3><p class="muted">เลือกแบบแล้วกดบันทึก ทุกคนจะเห็นแบบเดียวกัน</p><div class="waves">${WAVES.map((n,i)=>`<label><canvas data-w="${i+1}"></canvas><span><input type="radio" name="wave" id="f-wave-${i+1}" data-p="sys.wave" value="${i+1}" aria-label="${n}"${draft.sys.wave===i+1?' checked':''}>${i+1} ${n}</span></label>`).join('')}</div><label>ม่านลมจางที่ปากท่อ<select id="f-sys-veil" data-p="sys.veil"><option value="1"${draft.sys.veil?' selected':''}>แสดง</option><option value="0"${draft.sys.veil?'':' selected'}>ไม่แสดง</option></select></label>`}
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
function sample(now){requestAnimationFrame(sample);if(page!=='setup'||document.hidden)return;const t=matchMedia('(prefers-reduced-motion:reduce)').matches?0:now/1e3;
 for(const c of airBox.querySelectorAll('canvas')){const w=c.clientWidth,h=c.clientHeight,r=Math.min(devicePixelRatio,2);if(!w)continue;if(c.width!==Math.round(w*r)){c.width=w*r;c.height=h*r}const g=c.getContext('2d'),k=+c.dataset.w;g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);g.lineCap='round';
  for(let j=0;j<3;j++){const y=x=>h*(.24+j*.26)+Math.sin(x/w*2.1*13-t*4.6+j*.9)*6;g.strokeStyle=['#7fd4ff','#00a3c7','#006fe6'][j];
   if(k===4){g.globalAlpha=.55;g.lineWidth=9;g.lineCap='butt';g.lineJoin='round';g.beginPath();for(let x=4;x<w-4;x+=3)g.lineTo(x,y(x));g.stroke();continue}
   for(let x=4;x<w-4;x+=4){const d=((x/w*2.1/.95-t*.75+j*.18)%1+1)%1;g.globalAlpha=(k===1?1:k===2?.38+.62*smooth(.3,.72,d)*(1-smooth(.8,1,d)):k===3?smooth(.12,.7,d)*(1-smooth(.93,1,d)):.5)*smooth(0,.08,x/w)*(1-smooth(.92,1,x/w));g.lineWidth=k===4?9:k===3?1+3.4*d:3;g.lineCap=k===4?'butt':'round';g.beginPath();g.moveTo(x,y(x));g.lineTo(x+4,y(x+4));g.stroke()}}}}
requestAnimationFrame(sample);
function drawSetup(){if(!dirty)draft=JSON.parse(JSON.stringify(cfg));const A=type==='AHU',us=UNITS.filter(u=>u.type===type);all('[data-type]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.type===type));
 $('s-body').innerHTML=`<h3>ฟังก์ชันการทำงาน</h3><div class="scroll"><table class="t"><thead><tr><th>ฟังก์ชัน</th>${A?'<th>CW01 (%)</th><th>CW02 (%)</th>':'<th>น้ำเย็นเข้า (%)</th>'}<th>EC Fan (%)</th><th>Setpoint ต่ำ (°C)</th><th>Setpoint สูง (°C)</th></tr></thead><tbody>${Object.keys(draft[type]).map(f=>`<tr><td>${FN[f]}</td>${(A?['v1','v2','fan','lo','hi']:['v1','fan','lo','hi']).map(k=>`<td>${inp(`${type}.${f}.${k}`,FN[f]+' '+k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <h3>พิกัดเครื่อง</h3><div class="scroll"><table class="t"><thead><tr><th>เครื่อง</th><th>ลม (CFM)</th>${A?'<th>CW01 (GPM)</th><th>CW02 (GPM)</th>':'<th>น้ำเย็น (GPM)</th>'}<th>มอเตอร์พัดลม (kW)</th></tr></thead><tbody>${us.map(u=>`<tr><td>${u.name}</td>${(A?['cfm','g1','g2','kw']:['cfm','g1','kw']).map(k=>`<td>${inp(`rate.${u.id}.${k}`,u.name+' '+k,0,100000)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <h3>ค่าควบคุม</h3><p class="muted">เว้นว่างได้ถ้าไม่ต้องการจำกัดด้านนั้น Supply Air Temp ใช้ Setpoint ของแต่ละฟังก์ชัน ส่วนวาล์ว น้ำ และความเร็วพัดลมเทียบกับค่าที่สั่ง</p><div class="scroll"><table class="t"><thead><tr><th>ค่า</th><th>ต่ำสุด</th><th>สูงสุด</th></tr></thead><tbody>${P.filter(p=>p[0] in draft.lim[type]&&(A||p[0]!=='cw2')).map(p=>`<tr><td>${/^chw/.test(p[0])?p[1].replace(' CW01',A?' (CW01 และ CW02)':''):p[1]} (${p[2]})</td><td>${inp(`lim.${type}.${p[0]}.0`,p[1]+' ต่ำสุด',-50,1e6)}</td><td>${inp(`lim.${type}.${p[0]}.1`,p[1]+' สูงสุด',-50,1e6)}</td></tr>`).join('')}</tbody></table></div>`;
 drawAir();$('s-sys').innerHTML=SYS.map(([k,n,a,b])=>`<label>${n}${inp('sys.'+k,n,a,b)}</label>`).join('')}
$('setup').addEventListener('input',e=>{const p=e.target.dataset.p;if(!p)return;set(draft,p,e.target.value===''?null:+e.target.value);dirty=true;$('s-msg').textContent='มีการแก้ไขที่ยังไม่บันทึก'});
all('[data-type]').forEach(b=>b.onclick=()=>{type=b.dataset.type;drawSetup()});
$('s-undo').onclick=()=>{dirty=false;drawSetup();$('s-msg').textContent='กลับเป็นค่าที่บันทึกไว้'};
$('s-def').onclick=()=>{draft=DEFAULTS();dirty=true;drawSetup();$('s-msg').textContent='ใส่ค่าเริ่มต้นแล้ว กดบันทึกเพื่อใช้งาน'};
$('s-save').onclick=async()=>{const bad=all('#setup input').find(i=>!i.checkValidity()||(i.value===''&&!i.dataset.p.startsWith('lim.')));if(bad){bad.focus();$('s-msg').textContent='ค่า "'+bad.getAttribute('aria-label')+'" ต้องอยู่ระหว่าง '+bad.min+' ถึง '+bad.max;return}
 for(const t of ['AHU','OAU'])for(const f in draft[t])if(draft[t][f].lo>=draft[t][f].hi){$('s-msg').textContent=`${t} ${FN[f]}: Setpoint ต่ำต้องน้อยกว่า Setpoint สูง`;return}
 for(const u of UNITS)if(!isLive(u.id))units[u.id]={...units[u.id],kwh:energy(u),at:Date.now()};cfg=JSON.parse(JSON.stringify(draft));dirty=false;cardFor='';drawCard();
 try{await store.set('settings','main',cfg);saveState();$('s-msg').textContent='บันทึกแล้ว'}catch(e){$('s-msg').textContent='บันทึกไม่ได้ อาจไม่มีสิทธิ์แก้ไข ค่ามีผลเฉพาะหน้าจอนี้'}};

// ---------- start; a new version of the page keeps unsaved settings and the chosen machine
window.claude?.hot?.snapshot?.(()=>({sel,dirty,draft:dirty?draft:null,type}));
const start=async(d={})=>{await gate();if(d?.sel)sel=d.sel;if(d?.dirty&&d.draft){draft=fill(DEFAULTS(),d.draft);dirty=true;type=d.type||type}
 step(1);drawSetup();drawCard();drawTags();route();await new Promise(r=>setTimeout(r,30));
 try{scene()}catch(e){$('load').textContent='เบราว์เซอร์นี้แสดงภาพ 3D ไม่ได้ ข้อมูลและการตั้งค่ายังใช้งานได้';console.warn(e)}
 let t=Date.now();setInterval(()=>{const n=Date.now();step((n-t)/1e3);t=n;if(page==='live'){drawTags();drawCard()}},500);boot()};
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
}
