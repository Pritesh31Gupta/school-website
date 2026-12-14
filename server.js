// Government School Basantpur - backend (no dependencies, Node 18+)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000;
const DIR=process.env.DATA_DIR||path.join(__dirname,'data');
const ADMIN_CODE=process.env.ADMIN_CODE||'';     // needed once, to create the principal PIN
const TEACHER_CODE=process.env.TEACHER_CODE||''; // teachers need it to create their login
fs.mkdirSync(path.join(DIR,'files'),{recursive:true});
const DBF=path.join(DIR,'db.json');
let db={ver:0,keys:{},principal:null,teachers:[],sessions:{}};
try{db=Object.assign(db,JSON.parse(fs.readFileSync(DBF,'utf8')))}catch(e){}
function save(){const t=DBF+'.tmp';fs.writeFileSync(t,JSON.stringify(db));fs.renameSync(t,DBF)}

const T=['teacher','principal'],P=['principal'],ALL=['guest','teacher','principal'];
const WRITE={notices:T,hw:T,prog:T,att:T,att5:T,atime:T,stu:T,adm:T,photos:T,chk:T,books:T,meals:T,
 holidays27:P,menu:P,ct2:P,logo:P,prayer:P,tatt:P,tx:P,cm:ALL,problems:ALL,alerts:ALL};
const KIND={notices:'a',hw:'a',photos:'a',adm:'a',books:'a',tx:'a',holidays27:'a',menu:'a',cm:'a',problems:'a',alerts:'a',
 prog:'o',att:'o',att5:'o',atime:'o',stu:'o',chk:'o',meals:'o',ct2:'o',tatt:'o',logo:'s',prayer:'s'};
const STAFF_ONLY=new Set(['adm','att','att5','atime','stu','tatt','tx','chk']);
const APPEND_ONLY_FOR_NON_PRINCIPAL=new Set(['cm','problems','alerts']);

const hash=(pin,salt)=>crypto.scryptSync(String(pin),salt,32).toString('hex');
const mk=pin=>{const salt=crypto.randomBytes(16).toString('hex');return{salt,h:hash(pin,salt)}};
const ok=(rec,pin)=>{if(!rec)return false;const a=Buffer.from(hash(pin,rec.salt),'hex'),b=Buffer.from(rec.h,'hex');return a.length===b.length&&crypto.timingSafeEqual(a,b)};
const goodPin=p=>/^\d{4,8}$/.test(String(p||''));
const goodMob=m=>!m||/^\d{10}$/.test(String(m));
const tries={};
function limited(key){const n=Date.now(),t=(tries[key]=(tries[key]||[]).filter(x=>n-x<600000));return t.length>=8}
function fail(key){(tries[key]=tries[key]||[]).push(Date.now())}

function session(req){const h=req.headers.authorization||'';const t=h.startsWith('Bearer ')?h.slice(7):'';const s=db.sessions[t];
 if(!s||s.exp<Date.now())return{role:'guest',name:'',token:''};return{role:s.role,name:s.name,token:t}}
function newSession(role,name){const t=crypto.randomBytes(32).toString('hex');db.sessions[t]={role,name,exp:Date.now()+90*864e5};
 const n=Date.now();for(const k of Object.keys(db.sessions))if(db.sessions[k].exp<n)delete db.sessions[k];save();return t}

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function union(cur,inc){const seen=new Set(cur.map(x=>JSON.stringify(x))),out=[...inc.filter(x=>!seen.has(JSON.stringify(x))),...cur];return out}
function merge(cur,inc){
 if(Array.isArray(cur)&&Array.isArray(inc)){const s=new Set(inc.map(x=>JSON.stringify(x)));return[...inc,...cur.filter(x=>!s.has(JSON.stringify(x)))]}
 if(cur&&inc&&typeof cur==='object'&&typeof inc==='object'&&!Array.isArray(cur)&&!Array.isArray(inc)){const o={...cur};for(const k of Object.keys(inc)){if(k==='__proto__')continue;o[k]=k in cur?merge(cur[k],inc[k]):inc[k]}return o}
 return inc}

function body(req,limit){return new Promise((res,rej)=>{const c=[];let n=0;req.on('data',d=>{n+=d.length;if(n>limit){rej(Object.assign(new Error('too large'),{code:413}));req.destroy();return}c.push(d)});req.on('end',()=>res(Buffer.concat(c)));req.on('error',rej)})}
const send=(res,code,obj,h={})=>{const b=JSON.stringify(obj);res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...h});res.end(b)};
const INDEX=()=>fs.readFileSync(path.join(__dirname,'index.html'));

const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://x'),p=u.pathname,s=session(req),ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
  if(req.method==='GET'&&(p==='/'||p==='/index.html')){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});return res.end(INDEX())}
  if(req.method==='GET'&&p==='/healthz')return send(res,200,{ok:true});
  if(req.method==='GET'&&p.startsWith('/files/')){const id=p.slice(7);if(!/^[a-f0-9]{24}$/.test(id))return send(res,404,{error:'Not found'});
   const f=path.join(DIR,'files',id+'.pdf');if(!fs.existsSync(f))return send(res,404,{error:'Not found'});
   res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'inline','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=31536000, immutable'});return fs.createReadStream(f).pipe(res)}
  if(req.method==='GET'&&p==='/api/ping')return send(res,200,{ok:true,ver:db.ver,principalSet:!!db.principal,needAdminCode:!!ADMIN_CODE,needTeacherCode:!!TEACHER_CODE});
  if(req.method==='GET'&&p==='/api/me')return send(res,200,{role:s.role,name:s.name});
  if(req.method==='GET'&&p==='/api/state'){const since=+u.searchParams.get('since')||0,out={};
   for(const[k,o]of Object.entries(db.keys)){if(o.ver<=since)continue;if(STAFF_ONLY.has(k)&&s.role==='guest')continue;out[k]=o}
   return send(res,200,{ver:db.ver,keys:out})}
  if(req.method==='PUT'&&p.startsWith('/api/state/')){const k=decodeURIComponent(p.slice(11));
   if(!WRITE[k])return send(res,404,{error:'Unknown key'});
   if(!WRITE[k].includes(s.role))return send(res,403,{error:'Not allowed'});
   const j=JSON.parse((await body(req,30e6)).toString()||'{}'),v=j.value,base=+j.base||0;
   const kind=KIND[k];if(kind==='a'&&!Array.isArray(v)||kind==='o'&&(!v||typeof v!=='object'||Array.isArray(v))||kind==='s'&&typeof v!=='string')return send(res,400,{error:'Bad value'});
   const cur=db.keys[k];let val=v;
   if(cur){
    if(APPEND_ONLY_FOR_NON_PRINCIPAL.has(k)&&s.role!=='principal')val=union(cur.v,v);
    else if(cur.ver!==base&&kind!=='s')val=merge(cur.v,v);
   }
   if(!cur||!same(cur.v,val)){db.ver++;db.keys[k]={v:val,ver:db.ver};save()}
   return send(res,200,{ok:true,ver:db.keys[k].ver,value:val})}
  if(req.method==='POST'&&p==='/api/upload'){if(s.role==='guest')return send(res,403,{error:'Only teachers and the principal can upload'});
   const buf=await body(req,26e6);if(buf.length<5||buf.slice(0,5).toString()!=='%PDF-')return send(res,400,{error:'This is not a PDF file'});
   const id=crypto.randomBytes(12).toString('hex');fs.writeFileSync(path.join(DIR,'files',id+'.pdf'),buf);return send(res,200,{ok:true,url:'/files/'+id})}
  if(req.method==='GET'&&p==='/api/members'){if(s.role==='guest')return send(res,403,{error:'Not allowed'});
   const m=db.teachers.filter(t=>t.mob).map(t=>({n:t.name+' (teacher)',m:t.mob}));if(db.principal&&db.principal.mob)m.unshift({n:'Principal',m:db.principal.mob});return send(res,200,{members:m})}
  if(req.method==='GET'&&p==='/api/teachers'){if(s.role!=='principal')return send(res,403,{error:'Not allowed'});return send(res,200,{teachers:db.teachers.map(t=>({name:t.name,mob:t.mob||''}))})}
  if(req.method!=='POST'){return send(res,404,{error:'Not found'})}
  const j=JSON.parse((await body(req,1e6)).toString()||'{}');
  if(p==='/api/setup-principal'){if(db.principal)return send(res,409,{error:'The principal login already exists. Please log in.'});
   if(!goodPin(j.pin))return send(res,400,{error:'PIN must be 4 to 8 digits'});if(ADMIN_CODE&&j.code!==ADMIN_CODE)return send(res,403,{error:'Wrong school setup code'});
   db.principal={...mk(j.pin),mob:''};const t=newSession('principal','Principal');return send(res,200,{token:t,role:'principal',name:'Principal'})}
  if(p==='/api/register'){const name=String(j.name||'').trim().slice(0,60);if(!name)return send(res,400,{error:'Enter your name'});
   if(!goodPin(j.pin))return send(res,400,{error:'PIN must be 4 to 8 digits'});if(!goodMob(j.mobile))return send(res,400,{error:'Mobile number must be 10 digits'});
   if(TEACHER_CODE&&j.code!==TEACHER_CODE)return send(res,403,{error:'Wrong school code. Ask the principal.'});
   if(db.teachers.some(t=>t.name.toLowerCase()===name.toLowerCase()))return send(res,409,{error:'A login with this name already exists. Use "I already have a login".'});
   db.teachers.push({name,...mk(j.pin),mob:j.mobile||''});const t=newSession('teacher',name);return send(res,200,{token:t,role:'teacher',name})}
  if(p==='/api/login'){const key=ip+'|'+String(j.name||j.role).toLowerCase();if(limited(key))return send(res,429,{error:'Too many tries. Please wait 10 minutes.'});
   if(j.role==='principal'){if(ok(db.principal,j.pin)){return send(res,200,{token:newSession('principal','Principal'),role:'principal',name:'Principal'})}fail(key);return send(res,401,{error:'Wrong PIN. Try again.'})}
   const t=db.teachers.find(x=>x.name.toLowerCase()===String(j.name||'').trim().toLowerCase());
   if(!t){fail(key);return send(res,401,{error:'No login with this name. Choose "New teacher? Create my login".'})}
   if(ok(t,j.pin))return send(res,200,{token:newSession('teacher',t.name),role:'teacher',name:t.name});fail(key);return send(res,401,{error:'Wrong PIN. Try again.'})}
  if(p==='/api/logout'){if(s.token){delete db.sessions[s.token];save()}return send(res,200,{ok:true})}
  if(p==='/api/pin'){if(s.role!=='principal')return send(res,403,{error:'Not allowed'});if(!goodPin(j.pin))return send(res,400,{error:'PIN must be 4 to 8 digits'});
   db.principal={...mk(j.pin),mob:db.principal.mob||''};save();return send(res,200,{ok:true})}
  if(p==='/api/profile'){if(s.role==='guest')return send(res,403,{error:'Not allowed'});if(!goodMob(j.mobile))return send(res,400,{error:'Mobile number must be 10 digits'});
   if(s.role==='principal')db.principal.mob=j.mobile||'';else{const t=db.teachers.find(x=>x.name===s.name);if(t)t.mob=j.mobile||''}save();return send(res,200,{ok:true})}
  if(p==='/api/teachers/remove'){if(s.role!=='principal')return send(res,403,{error:'Not allowed'});
   db.teachers=db.teachers.filter(t=>t.name!==j.name);for(const k of Object.keys(db.sessions))if(db.sessions[k].role==='teacher'&&db.sessions[k].name===j.name)delete db.sessions[k];save();return send(res,200,{ok:true})}
  return send(res,404,{error:'Not found'});
 }catch(e){const code=e.code===413?413:(e instanceof SyntaxError?400:500);if(code===500)console.error(e);try{send(res,code,{error:code===413?'File is too large':code===400?'Bad request':'Server error'})}catch(_){}}
});
server.listen(PORT,()=>{
 console.log('School website is running.'+(ADMIN_CODE?'':' (WARNING: ADMIN_CODE is not set)'));
 console.log('On this computer:  http://localhost:'+PORT);
 const os=require('os');for(const list of Object.values(os.networkInterfaces()))for(const i of list||[])if(i.family==='IPv4'&&!i.internal)console.log('On phones (same Wi-Fi): http://'+i.address+':'+PORT);
});
