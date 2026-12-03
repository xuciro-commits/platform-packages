import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verify} from './package-navigation.mjs';
const fixture=()=>({
 c:{package:'demo',module:'demo',entries:[{reference:'Dashboard',kind:'page',implementation:'dashboard',target:'dashboard'},{reference:'Reports',kind:'group'},{reference:'Missing',kind:'page',implementation:'pending',target:'demo.missing'}],additional:[],groups:[{title:'Overview',pages:[]},{title:'Reports',pages:['demo.missing']},{title:'Additional operations',pages:[]}]},
 raw:[{label:'Dashboard',type:'Link'},{label:'Reports',type:'Section Break'},{label:'Missing',type:'Link'}],
 a:{blueprint:{assets:[{ref:{kind:'app',name:'demo'},body:{pages:['demo.missing'],groups:[{title:'Overview',pages:[]},{title:'Reports',pages:['demo.missing']},{title:'Additional operations',pages:[]}],dashboard:[{}]}},{ref:{kind:'object',name:'demo.navpending'},body:{access:[{role:'user',read:'all'}]}},{ref:{kind:'page',name:'demo.missing'},body:{title:'[Pending] Missing',description:'Not implemented: missing',object:{name:'demo.navpending'},actionTriggers:[]}}]}}
});
test('source links, folded groups and explicit placeholders counted separately',()=>{const {c,raw,a}=fixture();assert.deepEqual(verify(c,raw,a),{module:'demo',links:2,groups:1,placeholders:1,additional:0,browserVerified:false})});
test('reject dropped links, lost group members, writable placeholder and false completion',()=>{for(const m of [x=>x.raw.push({label:'Extra',type:'Link'}),x=>x.a.blueprint.assets[0].body.groups[1].pages.pop(),x=>x.a.blueprint.assets[1].body.access[0].create=true,x=>x.a.blueprint.assets[2].body.title='Missing',x=>x.c.entries[2].implementation='partial']){const x=fixture();m(x);assert.throws(()=>verify(x.c,x.raw,x.a))}});

test('supplemental screenshot entries cannot disappear',()=>{const {c,raw,a}=fixture();c.supplemental=[{reference:'Extra',kind:'page',group:'Reports',target:'demo.extra',implementation:'pending'}];c.groups[1].pages.push('demo.extra');a.blueprint.assets[0].body.groups[1].pages.push('demo.extra');a.blueprint.assets[0].body.pages.push('demo.extra');a.blueprint.assets.push({ref:{kind:'page',name:'demo.extra'},body:{title:'[Pending] Extra',description:'Not implemented: extra',object:{name:'demo.navpending'},actionTriggers:[]}});assert.equal(verify(c,raw,a).supplemental,1);a.blueprint.assets.pop();assert.throws(()=>verify(c,raw,a));});

test('an existing object report is linked through its visible page and keeps supplemental order', () => {
 const {c,raw,a}=fixture();
 c.entries.push({reference:'Balance',kind:'page',implementation:'report',target:'demo.ledger--balance'});
 raw.push({label:'Balance',type:'Link'});
 c.supplemental=[{kind:'page',group:'Reports',target:'demo.ledger',before:'demo.missing',implementation:'partial'}];
 c.groups[1].pages.unshift('demo.ledger');
 const [app]=a.blueprint.assets;
 app.body.pages.unshift('demo.ledger');
 app.body.groups[1].pages.unshift('demo.ledger');
 const reports=[{name:'balance'}];
 a.blueprint.assets.push(
  {ref:{kind:'object',name:'demo.ledger'},body:{view:{reports}}},
  {ref:{kind:'page',name:'demo.ledger'},body:{title:'Ledger',object:{name:'demo.ledger'}}},
 );
 assert.equal(verify(c,raw,a).links,3);
 c.supplemental[0].before='demo.unknown';
 assert.throws(()=>verify(c,raw,a),/unknown supplemental position/);
 c.supplemental[0].before='demo.missing';
 reports.pop();
 assert.throws(()=>verify(c,raw,a),/report absent/);
});

test('a shared navigation entry reaches an implemented page of its owning application', () => {
 const {c,raw,a}=fixture();
 const body='[Open receipts](/buying/purchase.receipts)';
 const e={reference:'Receipts',kind:'page',implementation:'shared',target:'receipts',title:'Receipts',body,destination:{package:'purchase',app:'buying',page:'purchase.receipts'}};
 c.entries.push(e);
 raw.push({label:'Receipts',type:'Link'});
 const note={kind:'note',id:'receipts',title:'Receipts',body};
 c.groups[1].entries=[note];
 a.blueprint.assets[0].body.groups[1].entries=[note];
 const pages=['purchase.receipts'];
 const page={title:'Receipts',object:{name:'purchase.receipt'}};
 const other={blueprint:{assets:[{ref:{kind:'app',name:'buying'},body:{pages}},{ref:{kind:'page',name:'purchase.receipts'},body:page}]}};
 const shared=new Map([['purchase',other]]);
 assert.equal(verify(c,raw,a,shared).links,3);
 assert.throws(()=>verify(c,raw,a),/shared destination absent/);
 page.object.name='purchase.navpending';
 assert.throws(()=>verify(c,raw,a,shared),/shared destination absent/);
});

test('product navigation excludes pending links without erasing source coverage',()=>{
 const {c,raw,a}=fixture();
 c.navigationMode='implemented-only';
 c.groups=[];
 const app=a.blueprint.assets[0].body;
 app.pages=[];app.groups=[];
 assert.equal(verify(c,raw,a).placeholders,1);
 app.pages=['demo.missing'];
 assert.throws(()=>verify(c,raw,a),/application pages differ/);
 app.pages=[];
 c.entries.pop();
 assert.throws(()=>verify(c,raw,a),/source navigation omitted/);
});

test('workspace and platform-native boundaries validate dashboard and kernel isolation',()=>{
 const {c,raw,a}=fixture();
 c.navigationMode='implemented-only';
 c.entries=[
  {reference:'Home',kind:'page',sourceType:'Workspace',implementation:'workspace',target:'demo.home'},
  {reference:'Users',kind:'page',sourceType:'DocType',implementation:'platform-native',target:'demo.users',reason:'Managed by Platform tenant IAM.'}
 ];
 raw.length=0;
 raw.push({label:'Home',type:'Link',link_type:'Workspace'},{label:'Users',type:'Link',link_type:'DocType'});
 c.groups=[];
 const app=a.blueprint.assets[0].body;
 app.pages=[];app.groups=[];
 a.blueprint.assets.length=1;
 assert.deepEqual(verify(c,raw,a),{module:'demo',links:2,groups:0,placeholders:0,additional:0,browserVerified:false});
 delete c.entries[1].reason;
 assert.throws(()=>verify(c,raw,a),/invalid platform-native boundary/);
 c.entries[1].reason='Managed by Platform tenant IAM.';
 app.dashboard=[];
 assert.throws(()=>verify(c,raw,a),/workspace dashboard absent/);
});
