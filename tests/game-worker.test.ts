import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {gameActions} from "../apps/panel/api/game-worker.ts";

test("owner game adapter rejects path injection and arbitrary operations",async()=>{
 const act=gameActions(async()=>assert.fail("unexpected request"));
 for(const body of [{operation:"exec"},{operation:"list",command:"docker"},{operation:"control",game:"../admin",id:randomUUID(),action:"start"}])
  await assert.rejects(act(body));
});

test("task, relay and mod operations map to fixed local adapter routes",async()=>{
 const owner=randomUUID(),calls:{path:string;body?:any}[]=[];
 const act=gameActions(async(path,body)=>{calls.push({path,body});return {ok:true,tasks:[]};});
 await act({operation:"relay",game:"openmp",id:owner,port:22000,protocol:"udp",action:"add",address:"x.playit.gg:41000"});
 assert.deepEqual(calls.at(-1),{path:"local-relay",body:{kind:"openmp",owner,port:22000,protocol:"udp",operation:"add",address:"x.playit.gg:41000"}});
 await act({operation:"schedule",game:"openmp",id:owner,schedule:{type:"interval",minutes:60},action:"restart"});
 assert.deepEqual(calls.at(-1),{path:"my-servers/openmp/"+owner+"/automation",body:{action:"create",schedule:{type:"interval",minutes:60},steps:[{action:"restart"}]}});
 await act({operation:"schedule",game:"openmp",id:owner,schedule:{type:"daily",time:"04:30",days:[1,3]},action:"command",command:"say backup"});
 assert.deepEqual(calls.at(-1)?.body?.steps,[{action:"command",command:"say backup"}]);
 await act({operation:"task",game:"openmp",id:owner,task:randomUUID(),action:"disable"});
 assert.equal(calls.at(-1)?.body.action,"disable");
 await act({operation:"modId",game:"ark-se",id:owner,modId:"123456"});
 assert.equal(calls.at(-1)?.path,"my-servers/ark-se/"+owner+"/mods?action=add-id");
 await act({operation:"modRemove",game:"ark-se",id:owner,name:"123456"});
 assert.equal(calls.at(-1)?.path,"my-servers/ark-se/"+owner+"/mods?action=remove&name=123456");
 await assert.rejects(act({operation:"relay",game:"openmp",id:owner,port:22000,protocol:"tcp",action:"add",address:""}));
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