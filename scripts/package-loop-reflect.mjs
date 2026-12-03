import {createHash} from "node:crypto";
export const LIMITS=Object.freeze({rules:10,ruleBytes:2600,promptBytes:12000,studyBatch:2,history:4,findings:4,issues:24});
const size=x=>Buffer.byteLength(typeof x==="string"?x:JSON.stringify(x),"utf8");
const clip=(v,n)=>{let s=String(v??"");while(size(s)>n)s=s.slice(0,Math.max(0,Math.floor(s.length*.8)));return s};
const digest=v=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function validateRules(doc,previous=null){
 if(doc.version!==1||!Array.isArray(doc.rules)||!doc.rules.length||doc.rules.length>LIMITS.rules||size(doc.rules)>LIMITS.ruleBytes)throw Error("Rule capacity exceeded");
 const keys=new Set(),texts=new Set();
 for(const r of doc.rules){if(!/^[a-z][a-z0-9-]*$/.test(r.id)||typeof r.text!=="string"||!r.text.trim()||keys.has(r.id))throw Error("Invalid or duplicate rule");const t=r.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");if(!t||texts.has(t))throw Error("Duplicate rule text");keys.add(r.id);texts.add(t)}
 if(previous&&(doc.rules.length>previous.rules.length||size(doc.rules)>size(previous.rules)))throw Error("Rule ratchet: consolidate or replace before growing");
 return doc;
}
export function observe(report,{task,phase,reason,changed,usage,bytes,log}){
 report.version=1;report.issues??={};report.recent??=[];report.totals??={turns:0,inputTokens:0,cachedTokens:0,outputTokens:0};
 const u=usage||{};if(phase==="agent"){report.totals.turns++;report.totals.inputTokens+=u.input_tokens||0;report.totals.cachedTokens+=u.cached_input_tokens||0;report.totals.outputTokens+=u.output_tokens||0}
 const codes=[];
 if(["command_timeout","stopped","run_budget","output_budget"].includes(reason))codes.push(reason);
 if(phase==="repair"&&changed===false)codes.push("no_progress");
 if((u.input_tokens||0)>1000000||bytes>500000)codes.push("context_pressure");
 if(phase==="gate"&&reason==="failed")codes.push("gate_failed");
 if(phase==="gate"&&reason==="regression_failed")codes.push("regression_failed");
 for(const code of codes){
   const key=code;const e=report.issues[key]??{count:0,examples:[]};e.count++;e.lastTask=task;
   if(log&&!e.examples.includes(log))e.examples=[...e.examples,log].slice(-3);
   report.issues[key]=e;
 }
 report.recent=[...report.recent,{task,phase,reason,changed,log,usage,bytes}].slice(-LIMITS.history);
 report.adaptive={studyBatch:report.issues.context_pressure||report.issues.no_progress?.count>=2?1:LIMITS.studyBatch,gateTailBytes:report.issues.context_pressure?1200:2400};
 const proposals={context_pressure:["batch-and-budget","Reduce study batch and log tail; compare accepted findings per input token."],no_progress:["semantic-progress","Compare accepted evidence or executable gate results instead of file churn."],regression_failed:["regression-isolation","Identify first failing historical gate and add a minimal reproduction."],command_timeout:["checkpoint-granularity","Use smaller independently saved units; keep timeout separate from semantic failure."],output_budget:["bounded-tool-output","Read targeted source ranges and persist intermediate findings."]};
 report.proposals=Object.entries(report.issues).filter(([k,v])=>proposals[k]&&(v.count>=2||k==="context_pressure")).map(([k,v])=>({id:proposals[k][0],trigger:k,observations:v.count,examples:v.examples,proposal:proposals[k][1],status:"candidate"})).slice(0,LIMITS.issues);
 return report;
}
export function brief({id,cfg,task,initial,ruleDoc,report,features=[],findings=[],schema=""}){
 validateRules(ruleDoc);
 const study=task.kind==="study";
 const core={project:id,task:{id:task.id,title:task.title,intent:task.intent,packages:task.packages,probe:task.probe,study:task.study},sources:features,paths:{protocol:cfg.protocol,plan:cfg.plan,checkpoint:cfg.checkpoint,evidence:cfg.quality?.evidence,feedback:cfg.feedbackDir},rules:ruleDoc.rules};
 const header="Execute ONE bounded task. Read only relevant ranges using the paths below; do not load entire plans, coverage, checkpoint or logs. Persist each finished finding immediately. Do not self-approve.\n"+JSON.stringify(core)+"\n"+schema;
 const tail="\nIndependent gate failure: "+clip(initial.tail,report?.adaptive?.gateTailBytes||2400)+"\nRelevant findings (bounded): "+JSON.stringify(findings.slice(0,LIMITS.findings).map(x=>({feature:x.feature,observation:clip(x.observation,480),unknowns:(x.unknowns||[]).filter(u=>u.status==="open").slice(0,2).map(u=>({question:clip(u.question,240),probe:clip(u.probe,240)}))})))+"\nRecent related outcomes: "+JSON.stringify((report?.recent||[]).filter(x=>x.task===task.id).slice(-LIMITS.history).map(({phase,reason,log})=>({phase,reason,log})));
 if(size(header)>LIMITS.promptBytes)throw Error("Task brief exceeds context budget; split task");
 return header+clip(tail,LIMITS.promptBytes-size(header));
}
export function readUsage(line){try{const x=JSON.parse(line);if(x.type==="turn.completed"&&x.usage)return x.usage}catch{}return null}
export const ruleDigest=digest;

// PL-027: E2E suite telemetry parser, EMA self-calibration, and budget/shard batch planner.
export function parseGoDurationMs(raw){
 if(typeof raw!=="string")return null;
 const s=raw.trim();if(!s)return null;
 const m=/^(?:(\d+)h)?(?:(\d+)m(?!s))?(?:(\d+(?:\.\d+)?)s)?(?:(\d+(?:\.\d+)?)ms)?$/.exec(s);
 if(!m||!m[1]&&!m[2]&&!m[3]&&!m[4])return null;
 const ms=(Number(m[1]||0)*3600000)+(Number(m[2]||0)*60000)+(Number(m[3]||0)*1000)+Number(m[4]||0);
 return Math.round(ms);
}

export function extractSuiteLogMetrics(logText){
 if(typeof logText!=="string"||!logText)return {stepsPassed:null,packagesInstalled:0,resourcesInstalled:0,installElapsedMs:0,slowestPackages:[]};
 const stepMatch=/\.try\.yaml:\s*(\d+)\s*steps passed/.exec(logText);
 const installs=[];
 for(const m of logText.matchAll(/installed ([^\s]+) \((\d+) resources\) in ([^\n]+)/g)){
   const durationMs=parseGoDurationMs(m[3])??0;
   installs.push({pkg:m[1],resources:Number(m[2]),durationMs});
 }
 const slowestPackages=[...installs].sort((a,b)=>b.durationMs-a.durationMs).slice(0,3);
 return {
   stepsPassed:stepMatch?Number(stepMatch[1]):null,
   packagesInstalled:installs.length,
   resourcesInstalled:installs.reduce((s,x)=>s+x.resources,0),
   installElapsedMs:installs.reduce((s,x)=>s+x.durationMs,0),
   slowestPackages
 };
}

export function recordSuiteSample(store,suiteId,{elapsedMs,rebased=false,rebaseTotalMs=null,logText="",at=new Date().toISOString()}={}){
 store.version=1;store.suites??={};
 const sampleMs=Math.max(1,Math.round(Number(elapsedMs)||0));
 const cur=store.suites[suiteId]??{runs:0};
 cur.runs=(cur.runs||0)+1;
 cur.lastElapsedMs=sampleMs;
 cur.emaElapsedMs=cur.emaElapsedMs?Math.round(cur.emaElapsedMs*0.7+sampleMs*0.3):sampleMs;
 if(rebased&&Number(rebaseTotalMs)>0)cur.lastRebaseTotalMs=Math.round(Number(rebaseTotalMs));
 const metrics=extractSuiteLogMetrics(logText);
 if(metrics.stepsPassed!==null)cur.stepsPassed=metrics.stepsPassed;
 if(metrics.packagesInstalled>0){
   cur.packagesInstalled=metrics.packagesInstalled;
   cur.resourcesInstalled=metrics.resourcesInstalled;
   cur.installElapsedMs=metrics.installElapsedMs;
   cur.slowestPackages=metrics.slowestPackages;
 }
 cur.updatedAt=at;
 store.suites[suiteId]=cur;
 return cur;
}

export function estimateSuiteMs(suite,profileEntry=null,{rebaseline=false,hasInflightCursor=false}={}){
 const empirical=Number(profileEntry?.emaElapsedMs)>0?Number(profileEntry.emaElapsedMs):null;
 const configured=Number(suite?.estimatedSeconds)>0?Math.round(Number(suite.estimatedSeconds)*1000):null;
 const baseMs=empirical??configured??120000;
 let effectiveMs=baseMs;
 if(rebaseline&&hasInflightCursor){
   const recordedRebase=Number(profileEntry?.lastRebaseTotalMs)>0?Number(profileEntry.lastRebaseTotalMs):null;
   const configuredRebase=Number(suite?.rebaselineSeconds)>0?Math.round(Number(suite.rebaselineSeconds)*1000):null;
   effectiveMs=Math.max(baseMs,recordedRebase??configuredRebase??Math.round(baseMs*1.85));
 }
 return {baseMs,effectiveMs,source:empirical?"empirical":configured?"configured":"default"};
}

export function planE2EBatches(suites,budgetMs,{staticOverheadMs=15000,freezeOverheadMs=2000}={}){
 if(!Number.isFinite(budgetMs)||budgetMs<=0)throw Error("Invalid wave budget");
 const active=suites.map((s,order)=>({...s,order,effectiveMs:Math.max(0,Math.round(Number(s.effectiveMs)||0))})).filter(s=>s.effectiveMs>0);
 if(!active.length)return [];
 const netBudgetMs=Math.max(1000,Math.round(budgetMs-staticOverheadMs));
 const desc=[...active].sort((a,b)=>b.effectiveMs-a.effectiveMs||a.order-b.order);
 const ffd=[];
 for(const item of desc){
   const over=item.effectiveMs>netBudgetMs;
   const bin=over?null:ffd.find(b=>!b.oversize&&b.loadMs+item.effectiveMs<=netBudgetMs);
   if(bin){bin.items.push(item);bin.loadMs+=item.effectiveMs}
   else ffd.push({items:[item],loadMs:item.effectiveMs,oversize:over});
 }
 const k=ffd.length;
 const lpt=Array.from({length:k},()=>({items:[],loadMs:0,oversize:false}));
 let lptValid=true;
 for(const item of desc){
   const over=item.effectiveMs>netBudgetMs;
   const candidates=lpt.filter(b=>over?b.items.length===0:(!b.oversize&&(b.items.length===0||b.loadMs+item.effectiveMs<=netBudgetMs)));
   if(!candidates.length){lptValid=false;break}
   candidates.sort((a,b)=>a.loadMs-b.loadMs);
   candidates[0].items.push(item);candidates[0].loadMs+=item.effectiveMs;if(over)candidates[0].oversize=true;
 }
 const chosen=(lptValid&&lpt.every(b=>b.items.length>0)?lpt:ffd).map(b=>({...b,items:[...b.items].sort((a,c)=>a.order-c.order)})).sort((a,b)=>b.loadMs-a.loadMs||a.items[0].order-b.items[0].order);
 return chosen.map((b,i)=>({
   index:i+1,
   count:chosen.length,
   label:`${i+1}/${chosen.length}`,
   suites:b.items.map(x=>x.id),
   e2eMs:b.loadMs,
   estimatedTotalMs:b.loadMs+staticOverheadMs+(i===chosen.length-1?freezeOverheadMs:0),
   oversize:b.oversize
 }));
}

export function planE2EShards(suites,shardCount,{staticOverheadMs=15000,freezeOverheadMs=2000}={}){
 if(!Number.isInteger(shardCount)||shardCount<1)throw Error("Invalid shard count");
 const active=suites.map((s,order)=>({...s,order,effectiveMs:Math.max(1,Math.round(Number(s.effectiveMs)||1000))}));
 const bins=Array.from({length:shardCount},(_,idx)=>({idx,items:[],loadMs:0}));
 for(const item of [...active].sort((a,b)=>b.effectiveMs-a.effectiveMs||a.order-b.order)){
   bins.sort((a,b)=>a.loadMs-b.loadMs||a.idx-b.idx);
   bins[0].items.push(item);bins[0].loadMs+=item.effectiveMs;
 }
 bins.sort((a,b)=>a.idx-b.idx);
 return bins.map((b,i)=>({
   index:i+1,
   count:shardCount,
   label:`${i+1}/${shardCount}`,
   suites:[...b.items].sort((a,c)=>a.order-c.order).map(x=>x.id),
   e2eMs:b.loadMs,
   estimatedTotalMs:b.items.length?b.loadMs+staticOverheadMs+(i===shardCount-1?freezeOverheadMs:0):0
 }));
}
