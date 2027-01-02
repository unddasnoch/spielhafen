import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {gameActions} from "../apps/panel/api/game-worker.ts";

test("owner game adapter rejects path injection and arbitrary operations",async()=>{
 const act=gameActions(async()=>assert.fail("unexpected request"));
 for(const body of [{operation:"exec"},{operation:"list",command:"docker"},{operation:"control",game:"../admin",id:randomUUID(),action:"start"}])
  await assert.rejects(act(body));
});

test("installation needs exact reviewed terms; single use and no secret in review",async()=>{
 const owner=randomUUID(),revision="a".repeat(64),calls:string[]=[];
 const act=gameActions(async(path,body)=>{
  calls.push(path);
  if(path==="port-check")return {ok:true};
  assert.equal(path,"game/valheim");
  if(!body)return {pending:{owner}};
  if("action" in body&&body.action==="prepare")return {terms:[{label:"terms",url:"https://example.org/",revision}]};
  assert.deepEqual(body,{action:"install",owner,revisions:[revision],creation:{password:"private"}});
  return {ok:true};
 });
 const review=await act({operation:"prepare",game:"valheim",variant:"valheim",port:2456,name:"Test",exposure:"local"});
 assert(!JSON.stringify(review).includes(owner));
 const install={operation:"install",ticket:review.ticket,values:{password:"private"}};
 await assert.rejects(act({...install,accepted:[]}),/review/);
 await assert.rejects(act({...install,accepted:["b".repeat(64)]}),/review/);
 await act({...install,accepted:[revision]});
 await assert.rejects(act({...install,accepted:[revision]}),/review/);
 assert.equal(calls.length,4);
});
