#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {fileURLToPath} from "node:url";
import {createHash,randomUUID} from "node:crypto";
import {spawn} from "node:child_process";
import {loadQuality,validateSourceScope,validateProbeRefusals,checkProbeRefusals} from "./package-loop-quality.mjs";
import {LIMITS,validateRules,observe,brief,extractSuiteLogMetrics,recordSuiteSample,estimateSuiteMs,planE2EBatches,planE2EShards} from "./package-loop-reflect.mjs";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const args=process.argv.slice(2),mode=args[0]||"status";
const opt=(n,d)=>{const i=args.indexOf(n);if(i<0)return d;if(!args[i+1]||args[i+1].startsWith("--"))throw Error("Missing "+n);return args[i+1]};
const id=opt("--project",process.env.PACKAGE_LOOP_PROJECT);
const safeId=x=>typeof x==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(x)&&x!==".."&&x!==".";
if(!safeId(id))throw Error("Specify --project <id> (configuration: loop/projects/<id>.json)");
const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const save=(p,v)=>{const t=p+".tmp-"+randomUUID();fs.writeFileSync(t,JSON.stringify(v,null,2)+"\n",{mode:0o600});fs.renameSync(t,p)};
const hash=p=>createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const local=p=>{if(typeof p!=="string"||path.isAbsolute(p))throw Error("Expected repository-relative path");const x=path.resolve(root,p);if(!x.startsWith(root+path.sep))throw Error("Path outside repository: "+p);return x};
const configFile=local("loop/projects/"+id+".json"), cfg=read(configFile);
if(cfg.version!==1||cfg.id!==id)throw Error("Invalid project configuration");
for(const k of ["queue","protocol","plan","checkpoint","evidenceDir"])local(cfg[k]);
const navigationContracts=(cfg.navigationContracts??[]).map(p=>({path:p,package:read(local(p)).package}));if(navigationContracts.some(x=>!safeId(x.package))||new Set(navigationContracts.map(x=>x.package)).size!==navigationContracts.length)throw Error("Invalid navigation contracts");
const taskFile=local(cfg.queue), queue=read(taskFile);
if(queue.version!==1||!Array.isArray(queue.tasks))throw Error("Invalid queue");
const ids=new Set();
for(const t of queue.tasks){if(!safeId(t.id)||ids.has(t.id)||!Array.isArray(t.packages)||!t.packages.length||!t.packages.every(safeId)||typeof t.intent!=="string")throw Error("Invalid task "+t.id);ids.add(t.id);if(t.probe)local(t.probe);if(t.probeRefusals!==undefined&&!t.probe)throw Error("Refusal assertions require a probe: "+t.id);validateProbeRefusals(t.probeRefusals)}
const deferred=queue.tasks.filter(t=>t.defer).map(t=>{const d=t.defer;if(!d||typeof d.reason!=="string"||!d.reason.trim()||!/^IB-[A-Z]+-[0-9]{4}$/.test(d.feedback)||typeof cfg.feedbackDir!=="string")throw Error("Invalid deferred task "+t.id);const file=path.resolve(root,cfg.feedbackDir,d.feedback+".json");const g=read(file);if(g.id!==d.feedback||!["reported","accepted","planned","implementing","verified","closed"].includes(g.status))throw Error("Invalid feedback for "+t.id);return {task:t.id,reason:d.reason,feedback:d.feedback,feedbackStatus:g.status}});
const deferredIds=new Set(deferred.map(d=>d.task));
const budget=(name,key,def,min,max)=>{const n=Number(opt(name,cfg.budgets?.[key]??def));if(!Number.isInteger(n)||n<min||n>max)throw Error("Invalid "+name);return n};
const maxMs=budget("--max-minutes","maxMinutes",240,1,720)*60000,gateMs=budget("--gate-seconds","gateSeconds",120,5,900)*1000,maxSteps=budget("--max-steps","maxTurns",20,1,1000),maxAttempts=budget("--max-attempts","maxAttempts",6,1,100),maxStalls=budget("--max-stalls","maxStalls",2,1,100);
const parseWaveBudgetMs=()=>{
 const raw=opt("--wave-budget-seconds",null);if(raw===null)return null;
 const sec=raw==="auto"?Number(cfg.budgets?.waveSeconds??450):Number(raw);
 if(!Number.isInteger(sec)||sec<10||sec>7200)throw Error("Invalid --wave-budget-seconds");
 return sec*1000;
};
const parseBatchSpec=()=>{
 const raw=opt("--batch",null);if(raw===null)return null;
 const m=/^(\d+)\/(\d+)$/.exec(raw.trim());
 if(!m)throw Error("Invalid --batch (expected <index>/<count>, e.g. 1/3)");
 const index=Number(m[1]),count=Number(m[2]);
 if(index<1||count<1||index>count||count>64)throw Error("Invalid --batch range: "+raw);
 return {index,count,label:`${index}/${count}`};
};

const base=path.resolve(process.env.PACKAGE_LOOP_DIR||path.join(root,".package-loop")),dir=path.join(base,id),stateFile=path.join(dir,"state.json"),manifestFile=path.join(dir,"gates.json"),stopFile=path.join(dir,"STOP"),lock=path.join(base,"lock");
const resolvePkg=()=>{if(process.env.PACKAGE_LOOP_PKG)return process.env.PACKAGE_LOOP_PKG;const lp=path.join(root,"platform.lock");if(fs.existsSync(lp)){const v=fs.readFileSync(lp,"utf8").trim();const p=path.join(root,".package-loop","toolchains","pkg-"+v);if(v&&fs.existsSync(p))return p}return path.join(os.homedir(),"bin/pkg")};
const pkg=resolvePkg();
fs.mkdirSync(dir,{recursive:true,mode:0o700});
let state=fs.existsSync(stateFile)?read(stateFile):{version:1,completed:[],attempts:{},stalls:{},history:[],status:"idle"};
if(state.version!==1||!Array.isArray(state.completed)||!Array.isArray(state.history))throw Error("Invalid state");
const next=()=>queue.tasks.find(t=>!deferredIds.has(t.id)&&!state.completed.includes(t.id));
const digest=v=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
const envFingerprint=()=>digest([root,process.platform,process.arch,process.version,Object.entries(process.env).sort(([a],[b])=>a.localeCompare(b))]);
const rulesFile=local("loop/rules.json"),ruleDoc=validateRules(read(rulesFile));
const reflectionFile=path.join(dir,"reflection.json"),rulesBaseline=path.join(dir,"rules-baseline.json"),profilesFile=path.join(dir,"e2e-profiles.json");
let reflection=fs.existsSync(reflectionFile)?read(reflectionFile):{version:1};
let e2eProfiles=fs.existsSync(profilesFile)?read(profilesFile):{version:1,suites:{}};

const pass=r=>r.reason==="passed"&&r.code===0;
const runGateCache=new Map();
const receiptsFile=path.join(dir,"gate-receipts.json");
let receipts=fs.existsSync(receiptsFile)?read(receiptsFile):{version:1,entries:{}};
if(receipts.version!==1||!receipts.entries||typeof receipts.entries!=="object")throw Error("Invalid gate receipt store");
const environmentHash=envFingerprint();
function gateContent(){
 const h=createHash("sha256");
 function walk(p){if(!fs.existsSync(p)){h.update("missing:"+p);return}
  for(const n of fs.readdirSync(p).sort()){const x=path.join(p,n),s=fs.lstatSync(x);if(s.isSymbolicLink())throw Error("Unexpected symlink in package: "+x);if(s.isDirectory())walk(x);else if(s.isFile()){h.update(JSON.stringify([path.relative(root,x),s.size,hash(x)]))}else throw Error("Unexpected package file: "+x)}
 }
 // pkg may resolve sibling dependencies and released snapshots. Fingerprint the complete local package tree conservatively.
 walk(local("packages"));const pinned=local("platform.lock");if(fs.existsSync(pinned))h.update(hash(pinned));return h.digest("hex")
}
function cacheReceipt(slot,key,r){receipts.entries[slot]={key,log:r.log,logHash:hash(path.join(dir,r.log)),at:new Date().toISOString()};save(receiptsFile,receipts)}
function receiptValid(r,key){return !!(r&&r.key===key&&typeof r.log==="string"&&path.basename(r.log)===r.log&&fs.existsSync(path.join(dir,r.log))&&r.logHash===hash(path.join(dir,r.log)))}
function verifiedReceipt(slot,key){const r=receipts.entries[slot];if(!receiptValid(r,key))return null;return {code:0,reason:"passed",log:r.log,tail:"Exact successful receipt reused",cached:true}}

function suiteHasInflightCursor(s){
 const p=local(s.script);if(!fs.existsSync(p))return false;
 return /\.inflight\/chg-\d+-/.test(fs.readFileSync(p,"utf8"));
}
function e2eReceiptSlot(s){return "e2e:"+s.id}
function e2eReceiptKey(s,contentHash=gateContent(),pkgHash=fs.existsSync(pkg)?hash(pkg):"missing"){
 const sp=local(s.script);
 return digest(["e2e-v1",s.id,s.packages,fs.existsSync(sp)?hash(sp):"missing",contentHash,pkgHash,environmentHash]);
}
function selectConfiguredSuites(pkgFilter,suiteOpt){
 const configured=cfg.e2eSuites??[];
 if(suiteOpt==="none")return [];
 if(suiteOpt==="all")return configured;
 if(suiteOpt==="affected")return configured.filter(s=>!pkgFilter.length||pkgFilter.some(p=>s.packages.includes(p)));
 const wanted=new Set(suiteOpt.split(",").map(x=>x.trim()).filter(Boolean));
 return configured.filter(s=>wanted.has(s.id));
}
function harvestE2ELogs(){
 const known=new Map((cfg.e2eSuites??[]).map(s=>[s.id,s]));
 if(!fs.existsSync(dir))return 0;
 const files=fs.readdirSync(dir).filter(f=>/^\d+-[a-f0-9]+-wave-e2e-(?:rebased-)?[a-zA-Z0-9._-]+\.log$/.test(f)).sort();
 let harvested=0;
 for(const f of files){
   const m=/^(\d+)-[a-f0-9]+-wave-e2e-(rebased-)?([a-zA-Z0-9._-]+)\.log$/.exec(f);
   if(!m||!known.has(m[3]))continue;
   const suiteId=m[3],s=known.get(suiteId),full=path.join(dir,f),txt=fs.readFileSync(full,"utf8");
   const metrics=extractSuiteLogMetrics(txt);
   if(metrics.stepsPassed===null)continue;
   const elapsedMs=Math.round(fs.statSync(full).mtimeMs-Number(m[1]));
   const maxReasonableMs=(Number(s.estimatedSeconds||180)*1000)*2.2;
   if(elapsedMs<=0||elapsedMs>maxReasonableMs)continue;
   recordSuiteSample(e2eProfiles,suiteId,{elapsedMs,rebased:Boolean(m[2]),logText:txt,at:new Date(fs.statSync(full).mtimeMs).toISOString()});
   harvested++;
 }
 if(harvested>0)save(profilesFile,e2eProfiles);
 return harvested;
}
function buildSuitePlanEntries(suites,{rebaseline=false,useCache=true,ignoreEmpirical=false}={}){
 const needCache=useCache&&suites.length>0;
 const contentHash=needCache?gateContent():null;
 const pkgHash=needCache&&fs.existsSync(pkg)?hash(pkg):"missing";
 return suites.map(s=>{
   const prof=ignoreEmpirical?null:(e2eProfiles.suites?.[s.id]??null);
   const hasInflightCursor=suiteHasInflightCursor(s);
   const est=estimateSuiteMs(s,prof,{rebaseline,hasInflightCursor});
   const hit=needCache?verifiedReceipt(e2eReceiptSlot(s),e2eReceiptKey(s,contentHash,pkgHash)):null;
   return {
     id:s.id,
     script:s.script,
     packages:s.packages,
     packagesCount:s.packages.length,
     steps:prof?.stepsPassed??s.steps??null,
     resources:prof?.resourcesInstalled??s.resources??null,
     hasInflightCursor,
     source:est.source,
     baseMs:est.baseMs,
     effectiveMs:hit?0:est.effectiveMs,
     unfilteredEffectiveMs:est.effectiveMs,
     cached:Boolean(hit),
     runs:prof?.runs??0,
     slowestPackages:prof?.slowestPackages??[]
   };
 });
}

if(mode==="backlog"){
 const byPackage=[],operationalItems=[],settingsItems=[];
 for(const n of navigationContracts){
  const c=read(local(n.path)),pages=c.entries.filter(e=>e.kind==="page"),pend=pages.filter(e=>e.implementation==="pending");
  let op=0,st=0;
  for(const e of pend){
   const isSetting=n.package==="erp-settings"||/Settings$/i.test(e.reference)||/Settings$/i.test(e.sourceTarget||"")||e.group==="ERP Settings";
   const item={package:n.package,reference:e.reference,sourceType:e.sourceType||null,sourceTarget:e.sourceTarget||null,group:e.group||null};
   if(isSetting){st++;settingsItems.push(item)}else{op++;operationalItems.push(item)}
  }
  byPackage.push({package:n.package,live:pages.length-pend.length,total:pages.length,pending:pend.length,operational:op,settings:st});
 }
 console.log(JSON.stringify({project:id,totalPending:operationalItems.length+settingsItems.length,operationalCount:operationalItems.length,settingsCount:settingsItems.length,byPackage,operationalItems,settingsItems},null,2));
 process.exit(0);
}
if(mode==="profile"){
 const harvestedLogs=args.includes("--harvest-logs")?harvestE2ELogs():0;
 const pkgFilter=opt("--packages","")?opt("--packages","").split(",").map(s=>s.trim()).filter(Boolean):[];
 for(const p of pkgFilter)if(!safeId(p))throw Error("Invalid package in --packages: "+p);
 const suiteOpt=opt("--suites",pkgFilter.length?"affected":"all");
 const budgetMs=parseWaveBudgetMs()??((cfg.budgets?.waveSeconds??450)*1000);
 const batchSpec=parseBatchSpec();
 const rebaseline=args.includes("--rebaseline-inflight");
 const useCache=!args.includes("--no-e2e-cache");
 const selected=selectConfiguredSuites(pkgFilter,suiteOpt);
 const entries=buildSuitePlanEntries(selected,{rebaseline,useCache});
 const statelessSeed=buildSuitePlanEntries(selected,{rebaseline,useCache:false,ignoreEmpirical:true});
 const pendingBatches=batchSpec?planE2EShards(statelessSeed.map(e=>({...e,effectiveMs:e.unfilteredEffectiveMs})),batchSpec.count):planE2EBatches(entries,budgetMs);
 const statelessBatches=planE2EBatches(entries.map(e=>({...e,effectiveMs:e.unfilteredEffectiveMs})),budgetMs);
 console.log(JSON.stringify({
   project:id,
   waveBudgetSeconds:Math.round(budgetMs/1000),
   rebaselineInflight:rebaseline,
   harvestedLogs,
   totalSteadySeconds:Math.round(entries.reduce((s,e)=>s+e.baseMs,0)/1000),
   pendingEstimatedSeconds:Math.round(entries.reduce((s,e)=>s+e.effectiveMs,0)/1000),
   cachedCount:entries.filter(e=>e.cached).length,
   suites:entries.map(e=>({
     id:e.id,
     script:e.script,
     packagesCount:e.packagesCount,
     steps:e.steps,
     resources:e.resources,
     hasInflightCursor:e.hasInflightCursor,
     source:e.source,
     steadySeconds:Math.round(e.baseMs/1000),
     effectiveSeconds:Math.round(e.unfilteredEffectiveMs/1000),
     cached:e.cached,
     runs:e.runs,
     slowestPackages:e.slowestPackages
   })),
   pendingBatches:pendingBatches.map(b=>({...b,e2eSeconds:Math.round(b.e2eMs/1000),estimatedTotalSeconds:Math.round(b.estimatedTotalMs/1000)})),
   statelessBatches:statelessBatches.map(b=>({...b,e2eSeconds:Math.round(b.e2eMs/1000),estimatedTotalSeconds:Math.round(b.estimatedTotalMs/1000)})),
 },null,2));
 process.exit(0);
}
if(mode==="reflect"){console.log(JSON.stringify(reflection,null,2));process.exit(0)}
const quality=(completed=state.completed)=>loadQuality(root,cfg,queue,completed);
if(mode==="audit"){const acceptance=freshAcceptance();const q=quality(acceptance.verified);if(!q)throw Error("Project has no product scope");console.log(JSON.stringify({acceptance,deferred,summary:{...q.summary,productReady:q.summary.productReady&&!deferred.length},unverifiedGates:q.gateResults.filter(g=>g.status!=="verified"),recorded:q.studies.filter(s=>s.status!=="unreviewed")},null,2));process.exit(0)}
const lockInfo=()=>fs.existsSync(lock)?read(lock):null;
if(mode==="status"){const acceptance=freshAcceptance(),summary=quality(acceptance.verified)?.summary;console.log(JSON.stringify({...state,history:args.includes("--verbose")?state.history:state.history.slice(-4),project:id,stopRequested:fs.existsSync(stopFile),lock:lockInfo(),next:next()?.id,deferred,acceptance,quality:summary?{...summary,productReady:summary.productReady&&!deferred.length}:null},null,2));process.exit(0)}
if(mode==="stop"){fs.writeFileSync(stopFile,"stop\n",{mode:0o600});console.log("Stop requested: "+id);process.exit(0)}
if(mode==="recover"){
 const recovery=lock+".recovery";const fd=fs.openSync(recovery,"wx",0o600);
 try{const owner=lockInfo();if(!owner)console.log("No stale lock");
 else{
  const alive=(pid,group=false)=>{if(!Number.isSafeInteger(pid)||pid<1)throw Error("Invalid owner PID; manual inspection required");try{process.kill(group&&process.platform!=="win32"?-pid:pid,0);return true}catch(e){if(e.code==="ESRCH")return false;if(e.code==="EPERM")return true;throw e}};
  if(alive(owner.pid)||owner.childPid&&alive(owner.childPid,true))throw Error("Lock owner or verifier process is still alive");
  if(owner.project!==id)throw Error("Use recover on the owning project");
  fs.renameSync(lock,path.join(dir,"recovered-lock-"+Date.now()+".json"));console.log("Stale lock archived; run --resume to revalidate")
 }}finally{fs.closeSync(fd);fs.unlinkSync(recovery)}
 process.exit(0)
}
if(!["run","verify","freeze","wave"].includes(mode))throw Error("Usage: package-loop.mjs run|status|stop|verify|freeze|reflect|backlog|profile|wave --project <id>");
let fd;try{fd=fs.openSync(lock,"wx",0o600)}catch(e){throw Error("Repository loop locked; inspect PID before recovery: "+lock+" ("+e.code+")")}
const token=randomUUID(),owner={pid:process.pid,project:id,token,started:new Date().toISOString()};fs.writeFileSync(fd,JSON.stringify(owner));fs.closeSync(fd);
function trackChild(pid){if(lockInfo()?.token!==token)throw Error("Lost repository lock");owner.childPid=pid??null;save(lock,owner)}
// State, receipts, and empirical profiles must be read under the repository lock.
if(fs.existsSync(stateFile))state=read(stateFile);
if(fs.existsSync(reflectionFile))reflection=read(reflectionFile);
if(fs.existsSync(receiptsFile))receipts=read(receiptsFile);
if(fs.existsSync(profilesFile))e2eProfiles=read(profilesFile);
let child=null,stopping=false,returnFromRun=false;
function kill(signal){if(child?.pid){try{if(process.platform==="win32")child.kill(signal);else process.kill(-child.pid,signal)}catch(e){if(e.code!=="ESRCH")throw e}}}
function onStop(){stopping=true;kill("SIGTERM")}
process.on("SIGINT",onStop);process.on("SIGTERM",onStop);
const started=Date.now(),stopReason=()=>stopping||fs.existsSync(stopFile)?"stopped":Date.now()-started>=maxMs?"run_budget":null;
function persist(status,extra={}){if(["idle","running","checking","queue_complete"].includes(status)){state.failedGate=null;state.brief=null}Object.assign(state,{status,project:id,updatedAt:new Date().toISOString(),...extra});save(stateFile,state)}
const eventsFile=path.join(dir,"events.ndjson");
if(!fs.existsSync(eventsFile))fs.writeFileSync(eventsFile,state.history.map(e=>JSON.stringify(e)).join("\n")+(state.history.length?"\n":""),{mode:0o600});
state.history=state.history.slice(-32);
function event(v){const e={...v,at:new Date().toISOString()};fs.appendFileSync(eventsFile,JSON.stringify(e)+"\n");state.history=[...state.history,e].slice(-32)}
function reflect(v){observe(reflection,v);save(reflectionFile,reflection)}
function requiredGates(){return [...(cfg.deliveryLayout?[local("scripts/packages.mjs"),local("platform.lock"),local(".github/workflows/check.yml"),local(".github/workflows/release.yml")]:[]),...(cfg.batchArtifacts??[]).map(p=>local(p)),...((cfg.fieldAudits??[]).length?[local("scripts/package-field-audit.mjs"),...cfg.fieldAudits.map(p=>local(p))]:[]),fileURLToPath(import.meta.url),local("scripts/package-loop-quality.mjs"),configFile,taskFile,local(cfg.protocol),rulesFile,local("scripts/package-loop-reflect.mjs"),...queue.tasks.filter(t=>t.probe).map(t=>local(t.probe)),...(navigationContracts.length?[local("scripts/package-navigation.mjs"),...navigationContracts.map(x=>local(x.path)),...(cfg.navigationIndex?[local(cfg.navigationIndex)]:[])]:[]),...(cfg.quality?[local(cfg.quality.coverage),local(cfg.quality.productGates),local(cfg.quality.blockers),local(cfg.quality.capabilities)]:[])]}
function gatePaths(){return [...requiredGates(),...new Set(queue.tasks.flatMap(t=>t.packages).map(p=>local("packages/"+p+"/try.yaml")).filter(p=>fs.existsSync(p)))]}
function snapshot(){return Object.fromEntries([...new Set(gatePaths())].sort().map(p=>[path.relative(root,p),hash(p)]))}
function taskSignatures(files){
 const excluded=new Set([path.relative(root,taskFile),...queue.tasks.filter(t=>t.probe).map(t=>t.probe),...queue.tasks.flatMap(t=>t.packages.map(p=>"packages/"+p+"/try.yaml"))]);
 const globals=Object.entries(files).filter(([p])=>!excluded.has(p));
 // Descriptive batch artifacts and source audit inventories are separately frozen and checked at freeze.
 // They do not alter the runtime command, executable probe, navigation gate or package.
 const researchOnly=new Set([...(cfg.batchArtifacts??[]),...(cfg.fieldAudits??[])]);
 return Object.fromEntries(queue.tasks.map(t=>[t.id,digest([t.kind==="study"?globals:globals.filter(([p])=>!researchOnly.has(p)),t,t.probe?files[t.probe]:null,t.packages.map(p=>[p,files["packages/"+p+"/try.yaml"]??null])])]));
}
let frozen,controllerHash=hash(fileURLToPath(import.meta.url)),toolHash;
function verifyFrozen(){if(requiredGates().some(p=>!Object.hasOwn(frozen,path.relative(root,p)))||Object.entries(frozen).some(([p,h])=>!fs.existsSync(local(p))||hash(local(p))!==h))throw Error("Frozen gates changed; maintainer review and explicit freeze required");if(hash(fileURLToPath(import.meta.url))!==controllerHash)throw Error("Controller modified during run");if(toolHash&&hash(pkg)!==toolHash)throw Error("Verifier binary changed during run")}
function fingerprint(task){if(task.kind==="study")return hash(local(cfg.quality.evidence));return packageFingerprint(task)}
function packageFingerprint(task){const h=createHash("sha256");function walk(p){if(!fs.existsSync(p)){h.update("missing:"+path.relative(root,p));return}for(const n of fs.readdirSync(p).sort()){const x=path.join(p,n),s=fs.lstatSync(x);if(s.isSymbolicLink())continue;if(s.isDirectory())walk(x);else if(!/^(try\.yaml|package\.lock\.json|CHANGELOG\.md|README\.md|DESIGN\.md)$/.test(n)&&!n.endsWith(".log")){h.update(path.relative(root,x));h.update(fs.readFileSync(x))}}}for(const p of task.packages)walk(local("packages/"+p));return h.digest("hex")}
function command(bin,argv,label,limit,stdin=""){
  return new Promise(resolve=>{
    const name=Date.now()+"-"+randomUUID().slice(0,8)+"-"+label+".log",log=path.join(dir,name);
    const logfd=fs.openSync(log,"wx",0o600);
    let tail="",why=stopReason(),stopAt=0,err=null,settled=false,timer;
    const finish=(code,signal)=>{if(settled)return;settled=true;clearInterval(timer);child=null;trackChild(null);fs.closeSync(logfd);resolve({code,signal,reason:why|| (err?"spawn_error":signal?"signal":code===0?"passed":"failed"),error:err,log:name,tail})};
    if(why){finish(null,null);return}
    try{child=spawn(bin,argv,{cwd:root,detached:process.platform!=="win32",stdio:["pipe","pipe","pipe"],env:process.env})}catch(e){err=e.message;finish(null,null);return}
    trackChild(child.pid??null);child.stdin.on("error",()=>{});child.stdin.end(stdin);
    for(const s of [child.stdout,child.stderr])s.on("data",b=>{fs.writeSync(logfd,b);tail=(tail+b.toString()).slice(-6000)});
    const began=Date.now();
    timer=setInterval(()=>{const now=Date.now();if(!stopAt){why=stopReason()||(now-began>=limit?"command_timeout":null);if(why){stopAt=now;kill("SIGTERM")}}else if(now-stopAt>3000)kill("SIGKILL")},200);
    child.once("error",e=>{err=e.message});
    child.once("close",(code,signal)=>{why=why||stopReason();finish(code,signal)});
  });
}
function receiptKey(t,argv,content){return digest([taskSignatures(frozen)[t.id],argv,content,toolHash,environmentHash])}
function receiptSlot(t,label){return t.id+":"+label}
function gateCommands(t){const pk=t.packages.map(p=>"packages/"+p);return [...(cfg.deliveryLayout?[["layout",process.execPath,["scripts/packages.mjs","layout",...t.packages]]]:[]),...navigationContracts.filter(n=>t.packages.includes(n.package)).map(n=>["nav-"+n.package,process.execPath,["scripts/package-navigation.mjs",n.path]]),["check",pkg,["check",...pk]],["probe",pkg,["try","-script",t.probe,...pk]]]}
function freshAcceptance(){
 const previous=[...state.completed],verified=[];
 try{
  if(!fs.existsSync(manifestFile))return {verified,stale:previous,reason:"not_frozen"};
  const manifest=read(manifestFile);if(JSON.stringify(manifest.files)!==JSON.stringify(snapshot()))return {verified,stale:previous,reason:"frozen_inputs_changed"};
  const store=path.join(dir,"gate-receipts.json"),entries=fs.existsSync(store)?read(store).entries:{},tool=hash(pkg),env=envFingerprint(),content=gateContent(),signatures=taskSignatures(manifest.files),q=quality([]);
  for(const t of queue.tasks){
   if(deferredIds.has(t.id))continue;
   if(!previous.includes(t.id))break;
   if(t.kind==="study"){if(!t.study.every(id=>q.study(id).status==="evidence_recorded"))break}
   else{if(!t.probe)break;if(!gateCommands(t).every(([label,bin,argv])=>receiptValid(entries[t.id+":"+label],digest([signatures[t.id],argv,content,tool,env]))))break}
   verified.push(t.id)
  }
  return {verified,stale:previous.filter(x=>!verified.includes(x))}
 }catch(e){return {verified:[],stale:previous,reason:String(e.message).slice(0,200)}}
}

async function gate(task){
  verifyFrozen();
  const ordered=[...queue.tasks.filter(t=>!deferredIds.has(t.id)&&state.completed.includes(t.id)&&(t.probe||t.kind==="study")&&t.id!==task.id),task];
  for(const t of ordered){
    if(t.kind==="study"){
      if(!cfg.quality||!Array.isArray(t.study)||!t.study.length)throw Error("Study task requires a frozen feature list");
      const q=quality(), findings=t.study.map(id=>q.study(id));
      const ok=findings.every(e=>e.status==="evidence_recorded");
      const log=Date.now()+"-"+randomUUID().slice(0,8)+"-"+t.id+"-study.json";save(path.join(dir,log),findings);
      const result={code:ok?0:1,reason:ok?"passed":"failed",gateTask:t.id,gateKind:"study",log,tail:JSON.stringify(findings).slice(-6000)};
      if(!ok||t.id===task.id)return result;continue;
    }
    if(!t.probe)throw Error("No independent acceptance gate: "+t.id);
    for(const [label,bin,argv] of gateCommands(t)){
      const before=gateContent(),key=receiptKey(t,argv,before),slot=receiptSlot(t,label);
      const commonKey=digest([argv,before,toolHash,environmentHash,label==="probe"?t.probeRefusals??null:null]);
      const cached=runGateCache.get(commonKey)??verifiedReceipt(slot,key);let r=cached??await command(bin,argv,t.id+"-"+label,gateMs);verifyFrozen();
      if(gateContent()!==before)throw Error("Package changed during verification: "+t.id);
      if(pass(r)&&label==="probe"&&t.probeRefusals){const failures=checkProbeRefusals(fs.readFileSync(path.join(dir,r.log),"utf8"),t.probeRefusals);if(failures.length)r={...r,code:1,reason:"failed",tail:"Probe refusal mismatch: "+JSON.stringify(failures).slice(0,5000)}}
      if(pass(r)){runGateCache.set(commonKey,r);if(!verifiedReceipt(slot,key))cacheReceipt(slot,key,r)}else if(receipts.entries[slot]){delete receipts.entries[slot];save(receiptsFile,receipts)}
      if(!pass(r))return {...r,gateTask:t.id,gateKind:label};
      if(t.id===task.id&&label==="probe")return {...r,gateTask:t.id,gateKind:label};
    }
  }
}
function finishFailure(r,task){const paused=["stopped","run_budget","command_timeout","spawn_error","signal"].includes(r.reason);persist(paused?"paused":"blocked",{current:task.id,reason:r.reason,lastGate:r.log,failedGate:r.gateTask??task.id});if(!paused)process.exitCode=1}
try{
  if(mode==="wave"){
    const startedAt=Date.now(),stages=[];
    const runStage=async(name,fn)=>{const t0=Date.now();const detail=await fn();stages.push({stage:name,elapsedMs:Date.now()-t0,...detail})};
    const pkgFilter=opt("--packages","")?opt("--packages","").split(",").map(s=>s.trim()).filter(Boolean):[];
    for(const p of pkgFilter)if(!safeId(p))throw Error("Invalid package in --packages: "+p);
    const suiteOpt=opt("--suites",pkgFilter.length?"affected":"all");
    const waveBudgetMs=parseWaveBudgetMs();
    const batchSpec=parseBatchSpec();
    const rebaseline=args.includes("--rebaseline-inflight");
    const useE2ECache=!args.includes("--no-e2e-cache");
    const {lintPackage}=await import("./package-scaffold.mjs");
    await runStage("lint",async()=>{
      const dirs=pkgFilter.length?pkgFilter.map(p=>local("packages/"+p)):fs.readdirSync(local("packages")).map(n=>path.join(local("packages"),n)).filter(p=>fs.statSync(p).isDirectory()&&fs.existsSync(path.join(p,"package.yaml")));
      const res=dirs.map(d=>lintPackage(d));
      return {packages:res.length,objects:res.reduce((s,x)=>s+x.checkedObjects,0)};
    });
    if(navigationContracts.length){
      await runStage("navigation",async()=>{
        const {run:runNav}=await import("./package-navigation.mjs");
        for(const n of navigationContracts)runNav(local(n.path),pkg);
        return {contracts:navigationContracts.length};
      });
    }
    if(cfg.deliveryLayout){
      await runStage("delivery_static",async()=>{
        const l=await command(process.execPath,["scripts/packages.mjs","layout"],"wave-layout",gateMs);if(!pass(l))throw Error("layout failed: "+l.tail);
        if(args.includes("--sync-catalog")){const sc=await command(process.execPath,["scripts/packages.mjs","catalog","--pkg="+pkg],"wave-catalog-sync",gateMs);if(!pass(sc))throw Error("catalog sync failed: "+sc.tail)}
        const cc=await command(process.execPath,["scripts/packages.mjs","catalog","--check","--pkg="+pkg],"wave-catalog-check",gateMs);if(!pass(cc))throw Error("catalog check failed: "+cc.tail);
        const pc=await command(pkg,["check","-install=false","-packages","packages"],"wave-pkg-check",gateMs);if(!pass(pc))throw Error("pkg check failed: "+pc.tail);
        if(pkgFilter.length){const rp=await command(process.execPath,["scripts/packages.mjs","reproducible","--pkg="+pkg,...pkgFilter],"wave-reproducible",gateMs);if(!pass(rp))throw Error("reproducible failed: "+rp.tail)}
        return {reproducibleChecked:pkgFilter.length};
      });
    }
    const baseSelected=selectConfiguredSuites(pkgFilter,suiteOpt);
    let targetSuites=baseSelected,shardMeta=null;
    if(batchSpec&&baseSelected.length){
      const statelessEntries=buildSuitePlanEntries(baseSelected,{rebaseline,useCache:false,ignoreEmpirical:true});
      const shards=planE2EShards(statelessEntries.map(e=>({...e,effectiveMs:e.unfilteredEffectiveMs})),batchSpec.count);
      const chosenShard=shards[batchSpec.index-1];
      const byId=new Map(baseSelected.map(s=>[s.id,s]));
      targetSuites=chosenShard.suites.map(sid=>byId.get(sid)).filter(Boolean);
      shardMeta={batch:chosenShard.label,suites:chosenShard.suites,estimatedSeconds:Math.round(chosenShard.estimatedTotalMs/1000)};
    }
    let deferredSuites=[],unverifiedSiblingSuites=[];
    if(targetSuites.length){
      await runStage("e2e",async()=>{
        const contentHash=gateContent(),pkgHash=fs.existsSync(pkg)?hash(pkg):"missing";
        const planMap=new Map(buildSuitePlanEntries(targetSuites,{rebaseline,useCache:useE2ECache}).map(e=>[e.id,e]));
        let orderedSuites=targetSuites,firstBatchIds=null;
        if(waveBudgetMs!==null){
          const uncached=targetSuites.filter(s=>!planMap.get(s.id)?.cached);
          const plannedBatches=planE2EBatches(uncached.map(s=>planMap.get(s.id)),waveBudgetMs,{staticOverheadMs:Math.min(waveBudgetMs-1000,Math.max(1000,Date.now()-startedAt))});
          firstBatchIds=new Set(plannedBatches[0]?.suites??[]);
          const plannedOrder=plannedBatches.flatMap(b=>b.suites);
          const byId=new Map(targetSuites.map(s=>[s.id,s]));
          orderedSuites=[...targetSuites.filter(s=>planMap.get(s.id)?.cached),...plannedOrder.map(sid=>byId.get(sid)).filter(Boolean)];
        }
        const passedSuites=[],cachedSuites=[],timings=[];
        let executedLive=0;
        const freezeReserveMs=args.includes("--freeze")?4000:500;
        for(const s of orderedSuites){
          const slot=e2eReceiptSlot(s),initKey=e2eReceiptKey(s,contentHash,pkgHash);
          const hit=useE2ECache?verifiedReceipt(slot,initKey):null;
          if(hit){
            passedSuites.push(s.id);cachedSuites.push(s.id);
            timings.push({id:s.id,status:"cached",elapsedMs:0,rebased:false,log:hit.log});
            continue;
          }
          const estMs=planMap.get(s.id)?.effectiveMs??120000;
          if(waveBudgetMs!==null&&executedLive>0&&(!firstBatchIds?.has(s.id)||(Date.now()-startedAt+estMs+freezeReserveMs)>waveBudgetMs)){
            deferredSuites.push(s.id);
            continue;
          }
          const scriptAbs=local(s.script),pkArgs=s.packages.map(p=>"packages/"+p);
          const tSuite0=Date.now();
          let r=await command(pkg,["try","-script",s.script,...pkArgs],"wave-e2e-"+s.id,gateMs);
          let rebased=false,cleanElapsedMs=Date.now()-tSuite0;
          if(!pass(r)&&rebaseline){
            const fullLog=fs.readFileSync(path.join(dir,r.log),"utf8");
            const m=/step (\d+): read ([a-z0-9_.]+\.inflight)\/(chg-\d+)-([^:\s]+):/.exec(fullLog);
            if(m){
              const oldToken=m[3]+"-"+m[4],suffix="-"+m[4];
              const creates=[...fullLog.slice(0,m.index).matchAll(/"change":"(chg-\d+)"/g)].map(x=>x[1]);
              const postMatch=[...fullLog.slice(0,m.index).matchAll(/\n\d+\. [a-z0-9_.]+\.post [^\n]+\n([\s\S]*?)(?=\n\d+\. |$)/g)].at(-1);
              let candidate=null;
              if(postMatch){
                const cm=/created:\s*\{"at":[^}]*"change":"(chg-\d+)"/.exec(postMatch[1]);
                const chm=/changed:\s*\{"at":[^}]*"by":"app:build","change":"(chg-\d+)"/.exec(postMatch[1]);
                const direct=/changed:\s*\{"at":[^}]*"change":"(chg-\d+)"/.exec(postMatch[1]);
                if(chm&&cm){candidate="chg-"+(Number(chm[1].slice(4))-2)}else if(direct){candidate=direct[1]}
              }
              if(!candidate&&creates.length)candidate=creates.at(-1);
              if(candidate&&candidate+suffix!==oldToken){
                fs.writeFileSync(scriptAbs,fs.readFileSync(scriptAbs,"utf8").replaceAll(oldToken,candidate+suffix));
                const tClean0=Date.now();
                r=await command(pkg,["try","-script",s.script,...pkArgs],"wave-e2e-rebased-"+s.id,gateMs);
                rebased=true;cleanElapsedMs=Date.now()-tClean0;
              }
            }
          }
          const totalSuiteMs=Date.now()-tSuite0;
          if(!pass(r))throw Error("E2E suite "+s.id+" failed ("+r.log+"): "+r.tail.slice(-800));
          const afterContent=gateContent();
          if(afterContent!==contentHash)throw Error("Packages changed during E2E suite: "+s.id);
          cacheReceipt(slot,e2eReceiptKey(s,afterContent,pkgHash),r);
          recordSuiteSample(e2eProfiles,s.id,{elapsedMs:cleanElapsedMs,rebased,rebaseTotalMs:rebased?totalSuiteMs:null,logText:fs.readFileSync(path.join(dir,r.log),"utf8")});
          save(profilesFile,e2eProfiles);
          executedLive++;passedSuites.push(s.id);
          timings.push({id:s.id,status:"passed",elapsedMs:totalSuiteMs,rebased,log:r.log});
        }
        return {suites:passedSuites,cachedSuites,deferredSuites,timings};
      });
    }
    if(batchSpec&&baseSelected.length){
      const postContent=gateContent(),postPkg=fs.existsSync(pkg)?hash(pkg):"missing";
      unverifiedSiblingSuites=baseSelected.filter(s=>!verifiedReceipt(e2eReceiptSlot(s),e2eReceiptKey(s,postContent,postPkg))).map(s=>s.id);
    }
    const freezeDeferred=args.includes("--freeze")&&(deferredSuites.length>0||unverifiedSiblingSuites.length>0);
    if(args.includes("--freeze")&&!freezeDeferred){
      await runStage("freeze",async()=>{
        validateSourceScope(root,cfg);
        if((cfg.fieldAudits??[]).length){const {run}=await import("./package-field-audit.mjs");for(const file of cfg.fieldAudits)run(local(file))}
        if(cfg.navigationIndex){const {checkNavigationIndex}=await import("./package-navigation.mjs");checkNavigationIndex(local(cfg.navigationIndex),navigationContracts.map(x=>local(x.path)))}
        validateRules(ruleDoc,fs.existsSync(rulesBaseline)?read(rulesBaseline):null);
        const fresh=snapshot();
        save(manifestFile,{version:1,project:id,files:fresh,tasks:taskSignatures(fresh)});save(rulesBaseline,ruleDoc);
        return {frozenInputs:Object.keys(fresh).length};
      });
    }
    const waveStatus=deferredSuites.length>0?"partial":"passed";
    console.log(JSON.stringify({
      project:id,
      mode:"wave",
      status:waveStatus,
      ...(shardMeta?{shard:shardMeta}:{}),
      ...(freezeDeferred?{freezeDeferred:true,remainingSuites:deferredSuites.length?deferredSuites:unverifiedSiblingSuites}:{}),
      totalElapsedMs:Date.now()-startedAt,
      stages
    },null,2));
  }else if(mode==="freeze"){
    validateSourceScope(root,cfg);
    if((cfg.fieldAudits??[]).length){const {run}=await import("./package-field-audit.mjs");for(const file of cfg.fieldAudits)run(local(file))}
    if(cfg.navigationIndex){const {checkNavigationIndex}=await import("./package-navigation.mjs");checkNavigationIndex(local(cfg.navigationIndex),navigationContracts.map(x=>local(x.path)))}
    validateRules(ruleDoc,fs.existsSync(rulesBaseline)?read(rulesBaseline):null);
    const fresh=snapshot();
    if(fs.existsSync(manifestFile)&&JSON.stringify(read(manifestFile).files)!==JSON.stringify(fresh)){
      if(!args.includes("--accept-changes"))throw Error("Gate changes require --accept-changes; affected acceptance receipts will be revalidated");
      const stamp=Date.now();fs.copyFileSync(manifestFile,path.join(dir,"gates-"+stamp+".json"));if(fs.existsSync(stateFile))fs.copyFileSync(stateFile,path.join(dir,"state-"+stamp+".json"));
      const prior=read(manifestFile),sigs=taskSignatures(fresh),previous=[...state.completed];
      // Preserve only the unchanged prefix. Older manifests without task signatures migrate conservatively.
      let retained=[];for(const t of queue.tasks){if(deferredIds.has(t.id))continue;if(!previous.includes(t.id)||prior.tasks?.[t.id]!==sigs[t.id])break;retained.push(t.id)}
      state.completed=retained;state.attempts={};state.stalls={};state.lastRepair=null;
      event({kind:"gate_rebaseline",previousCompleted:previous,retained,invalidated:previous.filter(x=>!retained.includes(x))});persist("idle",{current:next()?.id??null,reason:"gate_rebaseline",lastGate:null,failedGate:null,brief:null});
    }
    save(manifestFile,{version:1,project:id,files:fresh,tasks:taskSignatures(fresh)});save(rulesBaseline,ruleDoc);console.log("Frozen "+Object.keys(fresh).length+" gate inputs");
  }else{
    if(fs.existsSync(stopFile)){if(!args.includes("--resume"))throw Error("Stopped; use --resume");fs.unlinkSync(stopFile)}
    if(!fs.existsSync(manifestFile))throw Error("Run freeze first");
    frozen=read(manifestFile).files;toolHash=hash(pkg);verifyFrozen();
    if(mode==="verify"){
      const task=queue.tasks.find(t=>t.id===opt("--task",next()?.id));if(!task||(!task.probe&&task.kind!=="study"))throw Error("No verifiable task");
      const r=await gate(task);console.log(JSON.stringify(r));if(!pass(r))process.exitCode=1;
    }else{
      event({kind:"run_started",verifierHash:toolHash});persist("running",{current:next()?.id??null,reason:null});
      let steps=0;
      // Even when the queue ends or the next task lacks a gate, revalidate accepted work.
      const lastAccepted=queue.tasks.filter(t=>!deferredIds.has(t.id)&&state.completed.includes(t.id)).at(-1);
      if(lastAccepted){const check=await gate(lastAccepted);if(!pass(check)){reflect({task:lastAccepted.id,phase:"gate",reason:check.reason==="failed"?"regression_failed":check.reason,log:check.log});finishFailure({...check,reason:check.reason==="failed"?"regression_failed":check.reason},lastAccepted);returnFromRun=true}}
      while(!returnFromRun&&!stopReason()){
        if(steps>=maxSteps){persist("paused",{current:next()?.id??null,reason:"step_budget"});break}
        const task=next();if(!task){const q=quality(state.completed.filter(id=>!deferredIds.has(id)));const pending=deferred.length>0;persist(pending||q&&!q.summary.productReady?"blocked":"queue_complete",{current:null,reason:pending?"deferred_tasks":q&&!q.summary.productReady?"product_scope_incomplete":null,productReady:!pending&&(q?.summary.productReady??false)});break}
        if(!task.probe&&task.kind!=="study"){persist("blocked",{current:task.id,reason:"missing_gate",failedGate:task.id,brief:null});break}
        if(state.lastRepair?.task===task.id){const now=task.kind==="study"?JSON.stringify(task.study.map(id=>quality().study(id).status)):fingerprint(task);const exhausted=(state.attempts[task.id]||0)>=maxAttempts;const stalled=(state.stalls[task.id]||0)>=maxStalls&&state.lastRepair.fingerprint===now;if((exhausted||stalled)&&!args.includes("--retry-review")){persist("blocked",{current:task.id,reason:"review_required",failedGate:task.id,brief:"next-task.md"});break}if(args.includes("--retry-review")){delete state.stalls[task.id];delete state.attempts[task.id];state.lastRepair=null;event({kind:"review_override",task:task.id})}}
        persist("checking",{current:task.id,reason:null});
        const initial=await gate(task);
        if(pass(initial)){state.completed.push(task.id);state.lastRepair=null;delete state.attempts[task.id];delete state.stalls[task.id];steps++;event({kind:"gate_passed",task:task.id,log:initial.log,verifierHash:toolHash,cached:!!initial.cached});persist("running",{current:next()?.id??null,reason:null,lastGate:initial.log});continue}
        reflect({task:task.id,phase:"gate",reason:initial.gateTask!==task.id?"regression_failed":initial.reason,log:initial.log});
        if(initial.reason!=="failed"){finishFailure(initial,task);break}
        if(initial.gateTask!==task.id){persist("blocked",{current:task.id,reason:"regression_failed",failedGate:initial.gateTask,lastGate:initial.log});break}
        const study=task.kind==="study", q=study?quality():null;
        const pending=study?task.study.filter(id=>q.study(id).status!=="evidence_recorded"):[];
        const batch=study?pending.slice(0,reflection.adaptive?.studyBatch||LIMITS.studyBatch):[];
        const coverage=study?read(local(cfg.quality.coverage)):null;
        const selected=study?coverage.features.filter(f=>batch.includes(f.id)).map(f=>({...f,source:{...f.source,...coverage.sources[f.source.repo]}})):[];
        const relevant=cfg.quality?read(local(cfg.quality.evidence)).findings.filter(f=>study?task.study.includes(f.feature):(task.features||[]).includes(f.feature)):[];
        const fingerprintNow=study?JSON.stringify(task.study.map(id=>q.study(id).status)):fingerprint(task);
        const last=state.lastRepair;
        const changed=!last||last.task!==task.id||last.fingerprint!==fingerprintNow;
        if(last&&last.task===task.id){reflect({task:task.id,phase:"repair",reason:"failed",changed,log:initial.log});state.stalls[task.id]=changed?0:(state.stalls[task.id]||0)+1;if(changed)state.attempts[task.id]=(state.attempts[task.id]||0)+1}else state.attempts[task.id]=1;
        state.lastRepair={task:task.id,fingerprint:fingerprintNow};
        const nextBrief=brief({id,cfg,task:study?{...task,study:batch}:task,initial,ruleDoc,report:reflection,features:selected,findings:relevant,schema:study?"Record feature, intent, observation, design, counterexample, anchors [{repo,path,start,end,symbol}], unknowns [{question,probe,severity,status}]. Only the listed batch.":"Repair only assigned candidate packages using the failing gate."});
        fs.writeFileSync(path.join(dir,"next-task.md"),nextBrief+"\n",{mode:0o600});
        event({kind:"repair_requested",task:task.id,log:initial.log,changed});
        const review=(state.stalls[task.id]||0)>=maxStalls||(state.attempts[task.id]||0)>=maxAttempts;
        persist(review?"blocked":"awaiting_work",{current:task.id,reason:review?"review_required":"manual_repair_required",lastGate:initial.log,failedGate:task.id,brief:"next-task.md"});
        break;

      }
      if(["running","checking","executing"].includes(state.status))persist("paused",{reason:stopReason()||"run_budget"});
      console.log(JSON.stringify({...state,history:args.includes("--verbose")?state.history:state.history.slice(-4),next:next()?.id??null,deferred},null,2));
    }
  }
}catch(e){if(mode==="run")persist("blocked",{reason:e.message,failedGate:null,brief:null});console.error(e.message);process.exitCode=1}
finally{if(lockInfo()?.token===token)fs.unlinkSync(lock)}
