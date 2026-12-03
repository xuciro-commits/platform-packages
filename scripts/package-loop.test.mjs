import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync,execFileSync} from "node:child_process";
import {loadQuality,validateSourceScope,checkProbeRefusals,validateProbeRefusals} from "./package-loop-quality.mjs";
import {LIMITS,validateRules,observe,brief,parseGoDurationMs,extractSuiteLogMetrics,recordSuiteSample,estimateSuiteMs,planE2EBatches,planE2EShards} from "./package-loop-reflect.mjs";
import {fileURLToPath} from "node:url";
import {test} from "node:test";
const runner=fileURLToPath(new URL("./package-loop.mjs",import.meta.url));
function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"package-loop-test-"));
 const write=(n,s,mode=0o600)=>{const p=path.join(root,n);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s,{mode})};
 const json=(n,j)=>write(n,JSON.stringify(j));
 write("scripts/package-loop.mjs",fs.readFileSync(runner));
 write("scripts/package-loop-quality.mjs",fs.readFileSync(new URL("./package-loop-quality.mjs",import.meta.url)));
 write("scripts/package-loop-reflect.mjs",fs.readFileSync(new URL("./package-loop-reflect.mjs",import.meta.url)));
 write("scripts/package-scaffold.mjs",fs.readFileSync(new URL("./package-scaffold.mjs",import.meta.url)));
 write("loop/rules.json",JSON.stringify({version:1,rules:[{id:"scope",text:"Preserve the gate."}]}));
 const cfg={version:1,id:"demo",queue:"docs/queue.json",protocol:"docs/protocol.md",plan:"docs/plan.md",checkpoint:"docs/checkpoint.json",evidenceDir:"docs",budgets:{maxTurns:3,maxAttempts:2,maxStalls:2}};
 json("loop/projects/demo.json",cfg);
 json("docs/queue.json",{version:1,tasks:[{id:"A",intent:"A",packages:["demo"],probe:"docs/a.yaml"},{id:"B",intent:"B",packages:["demo"],probe:"docs/b.yaml"},{id:"C",intent:"C",packages:["demo"],probe:null}]});
 for(const n of ["docs/protocol.md","docs/plan.md","docs/checkpoint.json","docs/a.yaml","docs/b.yaml","packages/demo/try.yaml"])write(n,"fixture\n");
 write("packages/demo/model.yaml","initial");
 write("fake-pkg", "#!"+process.execPath+"\n"+'const f=require("fs");const a=process.argv.slice(2);if(a[0]==="check")process.exit(0);const n=a[2].includes("a.yaml")?"A":"B";process.exit(f.existsSync("packages/demo/"+n)?0:1);\n',0o700);
 write("fake-agent", "#!"+process.execPath+"\n"+'const f=require("fs");f.mkdirSync("packages/demo",{recursive:true});if(process.env.FAKE_NO_CHANGE)process.exit(0);if(!f.existsSync("packages/demo/A"))f.writeFileSync("packages/demo/A","ok");else {f.writeFileSync("packages/demo/B","ok");if(process.env.FAKE_REGRESSION)f.unlinkSync("packages/demo/A")}\n',0o700);
 const env={...process.env,PACKAGE_LOOP_DIR:path.join(root,"runtime"),PACKAGE_LOOP_PKG:path.join(root,"fake-pkg"),PACKAGE_LOOP_CODEX:path.join(root,"fake-agent")};
 const run=(mode,extra=[],e={})=>spawnSync(process.execPath,[path.join(root,"scripts/package-loop.mjs"),mode,"--project","demo",...extra],{cwd:root,env:{...env,...e},encoding:"utf8",timeout:15000});
 const state=()=>JSON.parse(fs.readFileSync(path.join(root,"runtime/demo/state.json"),"utf8"));
 return {root,write,run,state,close:()=>fs.rmSync(root,{recursive:true,force:true})};
}
test("no automatic agent; explicit work resumes and advances",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);assert.equal(x.run("run").status,0);
 assert.equal(x.state().status,"awaiting_work");assert.deepEqual(x.state().completed,[]);
 assert.equal(fs.existsSync(path.join(x.root,"packages/demo/A")),false);
 x.write("packages/demo/A","ok");assert.equal(x.run("run").status,0);assert.deepEqual(x.state().completed,["A"]);
 x.write("packages/demo/B","ok");assert.equal(x.run("run").status,0);assert.deepEqual(x.state().completed,["A","B"]);assert.equal(x.state().reason,"missing_gate");
}finally{x.close()}});
test("freeze detects modified gate and resets acceptance only explicitly",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);x.write("packages/demo/A","ok");assert.equal(x.run("run").status,0);
 x.write("docs/a.yaml","changed");assert.notEqual(x.run("run").status,0);assert.notEqual(x.run("freeze").status,0);
 assert.equal(x.run("freeze",["--accept-changes"]).status,0);assert.deepEqual(x.state().completed,[]);
}finally{x.close()}});
test("historical gate regression blocks progress",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);x.write("packages/demo/A","ok");assert.equal(x.run("run").status,0);
 fs.unlinkSync(path.join(x.root,"packages/demo/A"));x.write("packages/demo/B","ok");
 assert.equal(x.run("run").status,1);assert.equal(x.state().reason,"regression_failed");assert.deepEqual(x.state().completed,["A"]);
}finally{x.close()}});
test("unchanged work creates one clustered reflection instead of appending rules",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);for(let i=0;i<4;i++)assert.equal(x.run("run").status,0);
 const report=JSON.parse(fs.readFileSync(path.join(x.root,"runtime/demo/reflection.json")));
 assert.equal(report.issues.no_progress.count,2);assert.equal(report.proposals.filter(p=>p.trigger==="no_progress").length,1);assert.equal(report.adaptive.studyBatch,1);
}finally{x.close()}});
test("lock and stop retained",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);x.write("runtime/lock",'{"pid":1}');assert.notEqual(x.run("run").status,0);fs.unlinkSync(path.join(x.root,"runtime/lock"));
 assert.equal(x.run("stop").status,0);assert.notEqual(x.run("run").status,0);assert.equal(x.run("run",["--resume"]).status,0);
 assert.equal(x.state().status,"awaiting_work");
}finally{x.close()}});
test("missing package can enter work state without external agent",()=>{const x=fixture();try{
 fs.rmSync(path.join(x.root,"packages/demo"),{recursive:true});assert.equal(x.run("freeze").status,0);assert.equal(x.run("run").status,0);assert.equal(x.state().status,"awaiting_work");
}finally{x.close()}});
test("rule ratchet rejects duplicate and growing rule sets",()=>{const a={version:1,rules:[{id:"a",text:"Keep gates fixed."}]};
 assert.throws(()=>validateRules({version:1,rules:[...a.rules,{id:"b",text:"Keep gates fixed!"}]}));
 assert.throws(()=>validateRules({version:1,rules:[...a.rules,{id:"b",text:"New rule."}]},a));
 assert.doesNotThrow(()=>validateRules({version:1,rules:[{id:"a",text:"Keep gates."}]},a));
});
test("brief remains bounded with huge history and findings",()=>{const ruleDoc={version:1,rules:[{id:"a",text:"Keep gates."}]};
 const s=brief({id:"x",cfg:{},task:{id:"a",intent:"test",packages:["x"]},initial:{tail:"x".repeat(100000)},ruleDoc,report:{recent:Array.from({length:1000},()=>({task:"a",reason:"failed",log:"log"}))},findings:Array.from({length:100},()=>({observation:"证据".repeat(10000)}))});
 assert.ok(Buffer.byteLength(s)<=LIMITS.promptBytes);
});
test("historical token pressure shrinks batch and deduplicates proposals",()=>{let r={};for(let i=0;i<10;i++)observe(r,{task:"A",phase:"agent",reason:"passed",usage:{input_tokens:2100000,cached_input_tokens:2000000},bytes:600000,log:"log"+i});
 assert.equal(r.issues.context_pressure.count,10);assert.equal(r.proposals.length,1);assert.equal(r.adaptive.studyBatch,1);assert.equal(r.recent.length,4);
});
test("learning requires anchored evidence and product cannot pass on a narrow queue",()=>{const x=fixture();try{
 const repo=path.join(x.root,"source");fs.mkdirSync(repo);execFileSync("git",["init","-q",repo]);fs.writeFileSync(path.join(repo,"report.txt"),"report definition\nfilter rules\n");
 execFileSync("git",["-C",repo,"add","report.txt"]);execFileSync("git",["-C",repo,"-c","user.name=Test","-c","user.email=test@example.invalid","commit","-qm","fixture"]);
 const sha=execFileSync("git",["-C",repo,"rev-parse","HEAD"],{encoding:"utf8"}).trim();
 const cfg={quality:{coverage:"docs/coverage.json",evidence:"docs/evidence.json",productGates:"docs/product.json",blockers:"docs/blockers.json",capabilities:"docs/caps.json"}};
 const put=(n,v)=>x.write("docs/"+n+".json",JSON.stringify({version:1,...v}));
 const queue={tasks:[{id:"A",probe:"docs/a.yaml"}]};
 put("coverage",{sources:{src:{root:"source",commit:sha}},features:[{id:"report",source:{repo:"src",path:"report.txt"},required:true}]});
 assert.deepEqual(validateSourceScope(x.root,cfg),{features:1});
 put("coverage",{sources:{src:{root:"source",commit:sha}},features:[],discovery:[{id:"report-files",repos:["src"],pathPattern:"^report[.]txt$"}]});
 assert.throws(()=>validateSourceScope(x.root,cfg),/Unindexed frozen source paths/);
 put("coverage",{sources:{src:{root:"source",commit:sha}},features:[{id:"report",source:{repo:"src",path:"report.txt"},required:true}],discovery:[{id:"report-files",repos:["src"],pathPattern:"^report[.]txt$"}]});
 assert.deepEqual(validateSourceScope(x.root,cfg),{features:1});
 put("coverage",{sources:{src:{root:"source",commit:sha}},features:[{id:"report",source:{repo:"src",path:"missing.txt"},required:true}]});
 assert.throws(()=>validateSourceScope(x.root,cfg),/Unresolvable frozen source paths/);
 put("coverage",{sources:{src:{root:"source",commit:sha}},features:[{id:"report",source:{repo:"src",path:"report.txt"},required:true}]});
 put("product",{gates:[{id:"report-gate",required:true,tasks:["A"]},{id:"print-gate",required:true,tasks:[]}]});
 put("blockers",{blockers:[{id:"print",gate:"print-gate",status:"open",innerBox:"IB-1"}]});put("caps",{capabilities:[]});
 put("evidence",{findings:[]});
 assert.equal(loadQuality(x.root,cfg,queue,["A"]).summary.evidenceRecorded,0);
 const e={feature:"report",intent:"period totals",observation:"filters",design:"typed query",counterexample:"wrong period",anchors:[{repo:"src",path:"report.txt",start:1,end:99,symbol:"report"}],unknowns:[]};
 put("evidence",{findings:[e]});assert.equal(loadQuality(x.root,cfg,queue,["A"]).summary.invalid,1);
 e.anchors[0].end=2;e.unknowns=[{question:"permission",probe:"deny unauthorized",severity:"critical",status:"open"}];put("evidence",{findings:[e]});
 put("coverage",{sources:{src:{root:"source",commit:sha}},features:[{id:"report",source:{repo:"src",path:"report.txt"},required:true,requiredAnchors:[{repo:"src",path:"missing.py"}]}]});
 assert.throws(()=>validateSourceScope(x.root,cfg),/Unresolvable frozen source paths/);
 assert.equal(loadQuality(x.root,cfg,queue,["A"]).summary.invalid,1);
 put("coverage",{sources:{src:{root:"source",commit:sha}},features:[{id:"report",source:{repo:"src",path:"report.txt"},required:true,requiredAnchors:[{repo:"src",path:"report.txt"}]}]});
 const q=loadQuality(x.root,cfg,queue,["A"]);assert.equal(q.summary.evidenceRecorded,1);assert.equal(q.summary.criticalUnknowns,1);assert.equal(q.summary.verifiedGates,1);assert.equal(q.summary.blockedGates,1);assert.equal(q.summary.productReady,false);
 }finally{x.close()}});

test("append-only queue and unrelated future probe keep accepted prefix and reuse exact receipts",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);x.write("packages/demo/A","ok");assert.equal(x.run("run",["--max-steps","1"]).status,0);
 assert.deepEqual(x.state().completed,["A"]);assert.equal(x.state().reason,"step_budget");
 const status=()=>JSON.parse(x.run("status").stdout);
 assert.deepEqual(status().acceptance.verified,["A"]);
 const before=JSON.parse(fs.readFileSync(path.join(x.root,"runtime/demo/gate-receipts.json"))).entries["A:probe"];
 x.write("docs/b.yaml","new future probe");assert.equal(x.run("freeze",["--accept-changes"]).status,0);assert.deepEqual(x.state().completed,["A"]);
 assert.equal(x.run("run").status,0);
 const after=JSON.parse(fs.readFileSync(path.join(x.root,"runtime/demo/gate-receipts.json"))).entries["A:probe"];
 assert.deepEqual(after,before);
 x.write("packages/demo/model.yaml","changed");assert.deepEqual(status().acceptance.verified,[]);assert.deepEqual(status().acceptance.stale,["A"]);
 assert.equal(x.run("run").status,0);assert.deepEqual(status().acceptance.verified,["A"]);
 const changed=JSON.parse(fs.readFileSync(path.join(x.root,"runtime/demo/gate-receipts.json"))).entries["A:probe"];assert.notEqual(changed.key,before.key);
 }finally{x.close()}});
test("completed work revalidates even with missing next gate and rejects corrupted logs",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);x.write("packages/demo/A","ok");x.write("packages/demo/B","ok");assert.equal(x.run("run").status,0);
 const store=JSON.parse(fs.readFileSync(path.join(x.root,"runtime/demo/gate-receipts.json")));
 x.write("runtime/demo/"+store.entries["A:probe"].log,"corrupt");
 assert.deepEqual(JSON.parse(x.run("status").stdout).acceptance.verified,[]);
 assert.equal(x.run("run").status,0);
 fs.unlinkSync(path.join(x.root,"packages/demo/A"));assert.equal(x.run("run").status,1);
 assert.equal(x.state().failedGate,"A");assert.deepEqual(JSON.parse(x.run("status").stdout).acceptance.verified,[]);
 }finally{x.close()}});
test("review limit stops repeat polling; changed work or explicit review override can resume",()=>{const x=fixture();try{
 assert.equal(x.run("freeze").status,0);for(let i=0;i<3;i++)assert.equal(x.run("run").status,0);
 assert.equal(x.state().reason,"review_required");const old=x.state().history.filter(e=>e.kind==="repair_requested").length;
 assert.equal(x.run("run").status,0);assert.equal(x.state().history.filter(e=>e.kind==="repair_requested").length,old);
 x.write("packages/demo/A","ok");assert.equal(x.run("run").status,0);assert.deepEqual(x.state().completed,["A"]);
 }finally{x.close()}});
test("recover refuses live owner and archives dead lock",()=>{const x=fixture();try{
 x.write("runtime/lock",JSON.stringify({pid:process.pid,project:"demo"}));assert.notEqual(x.run("recover").status,0);
 x.write("runtime/lock",JSON.stringify({pid:2147483647,project:"demo"}));assert.equal(x.run("recover").status,0);
 assert.equal(fs.existsSync(path.join(x.root,"runtime/lock")),false);
 assert.equal(x.run("freeze").status,0);assert.equal(x.run("run").status,0);
 }finally{x.close()}});

test("explicit external deferral permits independent work but never completes or releases the deferred task",()=>{const x=fixture();try{
 const cfg=JSON.parse(fs.readFileSync(path.join(x.root,"loop/projects/demo.json")));cfg.feedbackDir="feedback";x.write("loop/projects/demo.json",JSON.stringify(cfg));
 const q=JSON.parse(fs.readFileSync(path.join(x.root,"docs/queue.json")));q.tasks[0].defer={reason:"external capability",feedback:"IB-DEMO-0001"};q.tasks[2].defer={reason:"same missing capability",feedback:"IB-DEMO-0001"};x.write("docs/queue.json",JSON.stringify(q));
 assert.notEqual(x.run("freeze").status,0);
 x.write("feedback/IB-DEMO-0001.json",JSON.stringify({id:"IB-DEMO-0001",status:"reported"}));
 assert.equal(x.run("freeze").status,0);x.write("packages/demo/B","ok");
 assert.equal(x.run("run").status,0);assert.deepEqual(x.state().completed,["B"]);assert.equal(x.state().reason,"deferred_tasks");assert.equal(x.state().productReady,false);
 const status=JSON.parse(x.run("status").stdout);assert.deepEqual(status.acceptance.verified,["B"]);assert.deepEqual(status.deferred.map(x=>x.task),["A","C"]);
 assert.equal(x.run("verify",["--task","A"]).status,1);assert.deepEqual(x.state().completed,["B"]);
 delete q.tasks[0].defer;x.write("docs/queue.json",JSON.stringify(q));assert.equal(x.run("freeze",["--accept-changes"]).status,0);assert.equal(x.run("run").status,0);assert.equal(x.state().current,"A");assert.equal(x.state().status,"awaiting_work");
 }finally{x.close()}});

test("descriptive batch notes require explicit freeze but retain runtime receipts",()=>{const x=fixture();try{
 const cfg=JSON.parse(fs.readFileSync(path.join(x.root,"loop/projects/demo.json")));cfg.batchArtifacts=["docs/batch.json"];x.write("loop/projects/demo.json",JSON.stringify(cfg));x.write("docs/batch.json",'{"status":"draft"}');
 assert.equal(x.run("freeze").status,0);x.write("packages/demo/A","ok");assert.equal(x.run("run",["--max-steps","1"]).status,0);
 const file=path.join(x.root,"runtime/demo/gate-receipts.json");const before=JSON.parse(fs.readFileSync(file)).entries["A:probe"];
 x.write("docs/batch.json",'{"status":"reviewed"}');assert.notEqual(x.run("run").status,0);assert.notEqual(x.run("freeze").status,0);
 assert.equal(x.run("freeze",["--accept-changes"]).status,0);assert.deepEqual(x.state().completed,["A"]);
 assert.equal(x.run("run").status,0);assert.deepEqual(JSON.parse(fs.readFileSync(file)).entries["A:probe"],before);
 x.write("packages/demo/model.yaml","changed");assert.deepEqual(JSON.parse(x.run("status").stdout).acceptance.verified,[]);
 assert.equal(x.run("run").status,0);assert.notEqual(JSON.parse(fs.readFileSync(file)).entries["A:probe"].key,before.key);
 }finally{x.close()}});

test("typed probe refusals require exact step action error and message",()=>{
 const expected=[{step:2,action:"sample.order.approve",code:"ERROR_CODE_INVALID_ARGUMENT",message:"Inactive item."}];
 const log="1. sample.order.create X\n2. sample.order.approve X\n  refused as expected: ERROR_CODE_INVALID_ARGUMENT: Inactive item.\n3. read X\n";
 assert.deepEqual(checkProbeRefusals(log,expected),[]);
 assert.equal(checkProbeRefusals(log.replace("ERROR_CODE_INVALID_ARGUMENT","ERROR_CODE_POLICY_DENIED"),expected).length,1);
 assert.equal(checkProbeRefusals(log.replace("Inactive item.","Wrong reason."),expected).length,1);
 assert.equal(checkProbeRefusals(log.replace("2. sample.order.approve","4. sample.order.approve"),expected).length,1);
 assert.equal(checkProbeRefusals(log.replace("2. sample.order.approve","2. sample.order.cancel"),expected).length,1);
 assert.throws(()=>validateProbeRefusals([...expected,...expected]));
});

test("Loop rejects a successful probe with a wrong business refusal",()=>{const x=fixture();try{
 const q=JSON.parse(fs.readFileSync(path.join(x.root,"docs/queue.json")));q.tasks[0].probeRefusals=[{step:1,action:"demo.order.approve",code:"ERROR_CODE_INVALID_ARGUMENT",message:"Inactive item."}];x.write("docs/queue.json",JSON.stringify(q));
 const fake=code=>"#!"+process.execPath+"\n"+JSON.stringify("unused")+";if(process.argv[2]===\"try\"){console.log(\"1. demo.order.approve X\");console.log(\"  refused as expected: "+code+": Inactive item.\")}\n";
 x.write("fake-pkg",fake("ERROR_CODE_POLICY_DENIED"),0o700);assert.equal(x.run("freeze").status,0);assert.notEqual(x.run("verify",["--task","A"]).status,0);
 const receipts=path.join(x.root,"runtime/demo/gate-receipts.json");assert.equal(JSON.parse(fs.readFileSync(receipts)).entries["A:probe"],undefined);
 x.write("fake-pkg",fake("ERROR_CODE_INVALID_ARGUMENT"),0o700);assert.equal(x.run("verify",["--task","A"]).status,0);
 }finally{x.close()}});

test("backlog classifies operational vs settings pending entries",()=>{const x=fixture();try{
 x.write("docs/nav.json",JSON.stringify({package:"demo",entries:[{reference:"Order",kind:"page",implementation:"partial"},{reference:"POS Invoice",kind:"page",implementation:"pending"},{reference:"Selling Settings",kind:"page",implementation:"pending"}]}));
 const cfg=JSON.parse(fs.readFileSync(path.join(x.root,"loop/projects/demo.json"),"utf8"));
 cfg.navigationContracts=["docs/nav.json"];
 x.write("loop/projects/demo.json",JSON.stringify(cfg));
 const out=x.run("backlog");
 assert.equal(out.status,0);
 const res=JSON.parse(out.stdout);
 assert.equal(res.totalPending,2);
 assert.equal(res.operationalCount,1);
 assert.equal(res.settingsCount,1);
 assert.equal(res.operationalItems[0].reference,"POS Invoice");
}finally{x.close()}});

test("E2E telemetry parser, EMA smoothing, and FFD+LPT budget batch planner",()=>{
 assert.equal(parseGoDurationMs("968ms"),968);
 assert.equal(parseGoDurationMs("25.257s"),25257);
 assert.equal(parseGoDurationMs("1m24.358s"),84358);
 assert.equal(parseGoDurationMs("invalid"),null);
 const sampleLog="installed sales@0.3.1 (52 resources) in 14.5s\ninstalled accounting@0.3.1 (73 resources) in 1m24.358s\nerp-gl-4-7.try.yaml: 64 steps passed\n";
 const metrics=extractSuiteLogMetrics(sampleLog);
 assert.equal(metrics.stepsPassed,64);
 assert.equal(metrics.packagesInstalled,2);
 assert.equal(metrics.resourcesInstalled,125);
 assert.equal(metrics.slowestPackages[0].pkg,"accounting@0.3.1");

 const store={};
 recordSuiteSample(store,"gl-4-7",{elapsedMs:100000,logText:sampleLog});
 recordSuiteSample(store,"gl-4-7",{elapsedMs:90000,rebased:true,rebaseTotalMs:178000,logText:sampleLog});
 assert.equal(store.suites["gl-4-7"].runs,2);
 assert.equal(store.suites["gl-4-7"].emaElapsedMs,97000);
 assert.equal(store.suites["gl-4-7"].lastRebaseTotalMs,178000);
 assert.equal(estimateSuiteMs({estimatedSeconds:100},store.suites["gl-4-7"],{rebaseline:true,hasInflightCursor:true}).effectiveMs,178000);

 const erpSuites=[
  {id:"threshold-1-5",effectiveMs:305000},
  {id:"sales-4-6",effectiveMs:105000},
  {id:"gl-4-7",effectiveMs:180000},
  {id:"mrp-4-8",effectiveMs:145000},
  {id:"cashflow-bank",effectiveMs:115000},
  {id:"pos-shopfloor",effectiveMs:110000}
 ];
 const batches=planE2EBatches(erpSuites,450000,{staticOverheadMs:15000});
 assert.equal(batches.length,3);
 assert.deepEqual(batches.flatMap(b=>b.suites).sort(),erpSuites.map(s=>s.id).sort());
 assert.ok(batches.every(b=>b.estimatedTotalMs<=450000));
 const shards=planE2EShards(erpSuites,2);
 assert.equal(shards.length,2);
 assert.deepEqual(shards.flatMap(s=>s.suites).sort(),erpSuites.map(s=>s.id).sort());
});

test("wave budget batching defers freeze on partial runs, reuses content-addressed E2E receipts, and invalidates on package edit",()=>{const x=fixture();try{
 x.write("packages/demo/package.yaml",'id: "demo"\nversion: "0.1.0"\n');
 x.write("tests/s1.try.yaml","steps: []\n");
 x.write("tests/s2.try.yaml","steps:\n  - read: accounting.journal.inflight/chg-10-gl.post-1\n");
 const cfg=JSON.parse(fs.readFileSync(path.join(x.root,"loop/projects/demo.json"),"utf8"));
 cfg.budgets.waveSeconds=20;
 cfg.e2eSuites=[
  {id:"s1",script:"tests/s1.try.yaml",estimatedSeconds:15,steps:10,packages:["demo"]},
  {id:"s2",script:"tests/s2.try.yaml",estimatedSeconds:15,rebaselineSeconds:25,steps:12,packages:["demo"]}
 ];
 x.write("loop/projects/demo.json",JSON.stringify(cfg));
 x.write("fake-pkg","#!"+process.execPath+"\n"+'const fs=require("fs");const a=process.argv.slice(2);if(a[0]==="try"){const c=fs.existsSync("runs.count")?Number(fs.readFileSync("runs.count","utf8")):0;fs.writeFileSync("runs.count",String(c+1));console.log("installed demo@0.1.0 (5 resources) in 120ms");console.log(a[2]+": 10 steps passed");}\n',0o700);

 const profBefore=JSON.parse(x.run("profile",["--rebaseline-inflight"]).stdout);
 assert.equal(profBefore.suites.find(s=>s.id==="s2").hasInflightCursor,true);
 assert.equal(profBefore.suites.find(s=>s.id==="s2").effectiveSeconds,25);
 assert.equal(profBefore.pendingBatches.length,2);

 // Pass 1 under 20s budget: executes 1 suite, defers the other, and defers freeze
 const w1=x.run("wave",["--wave-budget-seconds","20","--freeze"]);
 assert.equal(w1.status,0,w1.stderr);
 const r1=JSON.parse(w1.stdout);
 assert.equal(r1.status,"partial");
 assert.equal(r1.freezeDeferred,true);
 assert.equal(r1.remainingSuites.length,1);
 assert.equal(fs.existsSync(path.join(x.root,"runtime/demo/gates.json")),false);
 assert.equal(Number(fs.readFileSync(path.join(x.root,"runs.count"),"utf8")),1);

 // Pass 2 with identical command: reuses cached receipt for first suite, runs remaining suite, and freezes!
 const w2=x.run("wave",["--wave-budget-seconds","20","--freeze"]);
 assert.equal(w2.status,0,w2.stderr);
 const r2=JSON.parse(w2.stdout);
 assert.equal(r2.status,"passed");
 assert.equal(fs.existsSync(path.join(x.root,"runtime/demo/gates.json")),true);
 assert.equal(Number(fs.readFileSync(path.join(x.root,"runs.count"),"utf8")),2);
 const e2eStage2=r2.stages.find(s=>s.stage==="e2e");
 assert.equal(e2eStage2.cachedSuites.length,1);

 // Pass 3 with zero changes: both suites hit cache (runs.count stays 2!)
 const w3=x.run("wave",["--wave-budget-seconds","20","--freeze"]);
 assert.equal(w3.status,0,w3.stderr);
 assert.equal(Number(fs.readFileSync(path.join(x.root,"runs.count"),"utf8")),2);

 // Modifying package content invalidates E2E receipts immediately
 x.write("packages/demo/model.yaml","updated-schema");
 const profAfterEdit=JSON.parse(x.run("profile").stdout);
 assert.equal(profAfterEdit.cachedCount,0);
}finally{x.close()}});

test("wave stateless --batch k/n runs balanced shards and defers freeze until all shards pass",()=>{const x=fixture();try{
 x.write("packages/demo/package.yaml",'id: "demo"\nversion: "0.1.0"\n');
 x.write("tests/s1.try.yaml","steps: []\n");
 x.write("tests/s2.try.yaml","steps: []\n");
 const cfg=JSON.parse(fs.readFileSync(path.join(x.root,"loop/projects/demo.json"),"utf8"));
 cfg.e2eSuites=[
  {id:"s1",script:"tests/s1.try.yaml",estimatedSeconds:100,packages:["demo"]},
  {id:"s2",script:"tests/s2.try.yaml",estimatedSeconds:90,packages:["demo"]}
 ];
 x.write("loop/projects/demo.json",JSON.stringify(cfg));
 x.write("fake-pkg","#!"+process.execPath+"\n"+'console.log("installed demo@0.1.0 (3 resources) in 50ms\\nsuite.try.yaml: 5 steps passed");\n',0o700);

 const b1=JSON.parse(x.run("wave",["--batch","1/2","--freeze"]).stdout);
 assert.equal(b1.shard.batch,"1/2");
 assert.equal(b1.freezeDeferred,true);
 assert.equal(fs.existsSync(path.join(x.root,"runtime/demo/gates.json")),false);

 const b2=JSON.parse(x.run("wave",["--batch","2/2","--freeze"]).stdout);
 assert.equal(b2.shard.batch,"2/2");
 assert.equal(b2.freezeDeferred,undefined);
 assert.equal(fs.existsSync(path.join(x.root,"runtime/demo/gates.json")),true);
}finally{x.close()}});
