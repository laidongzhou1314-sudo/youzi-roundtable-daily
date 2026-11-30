// Hosted queue only. The model and ChatGPT sign-in remain on the user's PC.
import http from 'node:http';
import fs from 'node:fs';
import {randomUUID,createHash,timingSafeEqual} from 'node:crypto';
const secret=process.env.ROUNDTABLE_WORKER_SECRET;
if(!secret||secret.length<32)throw Error('ROUNDTABLE_WORKER_SECRET must be configured as a private environment variable');
const origin='https://laidongzhou1314-sudo.github.io',jobs=new Map(),bootId=randomUUID();
let heartbeat=0,daily=null;
const names=['Asking','92科比','炒股养家','赵老哥','陈小群','著名刺客','涅盘重升','章盟主','小鳄鱼','方新侠','作手新一'];
const roster=JSON.parse(fs.readFileSync(new URL('../data/roles.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
const knownNames=new Set([...roster.voices,...roster.jury,...roster.extras].map(r=>r.name));
function validConversation(r){return r?.mode==='conversation'&&typeof r.intro==='string'&&typeof r.conclusion==='string'&&Array.isArray(r.voices)&&r.voices.length>=1&&r.voices.length<=4&&new Set(r.voices.map(v=>v.name)).size===r.voices.length&&r.voices.every(v=>knownNames.has(v.name)&&['view','reason','risk'].every(k=>typeof v[k]==='string'))&&Array.isArray(r.jury)&&!r.jury.length&&Array.isArray(r.extras)&&!r.extras.length&&Array.isArray(r.debate)&&r.debate.every(v=>r.voices.some(p=>p.name===v.speaker)&&typeof v.text==='string')&&Array.isArray(r.watch)&&Array.isArray(r.missing)}
const hash=s=>createHash('sha256').update(s).digest();
function validResult(r){return r&&typeof r.intro==='string'&&typeof r.conclusion==='string'&&Array.isArray(r.voices)&&r.voices.length===11&&names.every(name=>r.voices.some(v=>v.name===name&&typeof v.view==='string'&&typeof v.reason==='string'&&typeof v.risk==='string'))&&Array.isArray(r.debate)&&Array.isArray(r.watch)&&Array.isArray(r.missing)}
function send(req,res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(req.headers.origin===origin?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Vary':'Origin'}:{})});res.end(status===204?'':JSON.stringify(data))}
async function body(req){let text='',size=0;for await(const chunk of req){size+=chunk.length;if(size>100000)throw Error('too long');text+=chunk.toString('utf8')}return JSON.parse(text)}
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost'),route=url.pathname.replace(/^\/api\/roundtable/,'');const now=Date.now();
 if(req.method==='OPTIONS')return send(req,res,204,{});
 if(req.method==='GET'&&route==='/health')return send(req,res,200,{ok:now-heartbeat<35000,engine:'Codex',conversation:true,version:'20261130-audit1',bootId,time:new Date().toISOString()});
 if(req.method==='GET'&&route==='/daily')return send(req,res,200,daily?{ok:true,result:daily}:{ok:false,message:'电脑正在准备每日圆桌'});
 if(req.method==='GET'&&/^\/jobs\/[a-f0-9-]{36}$/.test(route)){
  const j=jobs.get(route.split('/')[2]);if(!j)return send(req,res,404,{error:'分析记录已过期或服务刚刚重启，请重新发送'});
  return send(req,res,200,{id:j.id,status:j.status,stage:j.status==='queued'?'已收到，等待电脑取回':'Codex正在核对资料并组织本轮回应',result:j.result,error:j.error});
 }
 if(req.method==='POST'&&route==='/chat'){
  if(req.headers.origin&&req.headers.origin!==origin)return send(req,res,403,{error:'请从游资圆桌网页提问'});
  if(now-heartbeat>35000)return send(req,res,503,{error:'电脑上的Codex圆桌暂时离线，请确认电脑开机联网'});
  const input=await body(req),question=typeof input.question==='string'?input.question.trim():'';
  if(!question||question.length>1200)return send(req,res,400,{error:'请输入1至1200字的问题'});
  const history=Array.isArray(input.history)?input.history.slice(-6).filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string').map(m=>({role:m.role,content:m.content.slice(0,2000)})):[];
  const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0].trim(),client=hash(ip+secret).toString('hex'),values=[...jobs.values()];
  if(values.filter(j=>j.client===client&&now-j.created<60000).length>=4||values.filter(j=>['queued','running'].includes(j.status)).length>=4||values.length>=100)return send(req,res,429,{error:'当前分析较多，请稍后再发送'});
  const j={id:randomUUID(),question,history,client,created:now,status:'queued'};jobs.set(j.id,j);return send(req,res,202,{id:j.id,status:j.status});
 }
 if(req.method==='POST'&&route.startsWith('/worker/')){
  if(!timingSafeEqual(hash(req.headers.authorization||''),hash('Bearer '+secret)))return send(req,res,401,{error:'unauthorized'});
  if(route==='/worker/heartbeat'){heartbeat=now;return send(req,res,200,{ok:true,bootId,conversation:true})}
  if(route==='/worker/claim'){
   for(const[id,j]of jobs){if(now-j.created>86400000)jobs.delete(id);else if(now-j.created>1200000&&['queued','running'].includes(j.status)){j.status='error';j.error='等待超时，请重新发送'}}
   const j=[...jobs.values()].find(j=>j.status==='queued'||(j.status==='running'&&j.leaseUntil<now));if(!j)return send(req,res,200,{job:null});j.status='running';j.lease=randomUUID();j.leaseUntil=now+720000;return send(req,res,200,{job:{id:j.id,question:j.question,history:j.history,lease:j.lease}});
  }
  const input=await body(req);
  if(route==='/worker/daily'){if(!validResult(input.result))return send(req,res,400,{error:'incomplete result'});daily=input.result;return send(req,res,200,{ok:true})}
  if(route==='/worker/complete'){
   const j=jobs.get(input.id);if(!j||j.lease!==input.lease||j.status!=='running')return send(req,res,409,{error:'job lease expired'});
   if(!input.error&&!validResult(input.result)&&!validConversation(input.result))return send(req,res,400,{error:'incomplete result'});
   j.status=input.error?'error':'done';j.result=input.result;j.error=input.error?String(input.error).slice(0,300):undefined;return send(req,res,200,{ok:true});
  }
 }
 return send(req,res,404,{error:'not found'});
}catch{return send(req,res,400,{error:'请求格式错误或问题过长'})}});
server.requestTimeout=20000;
server.listen(Number(process.env.PORT||18764),'0.0.0.0',()=>console.log('Roundtable queue ready'));
setInterval(()=>{const now=Date.now();for(const[id,j]of jobs)if(now-j.created>86400000)jobs.delete(id)},60000).unref();
