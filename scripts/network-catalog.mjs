import {readFileSync,readdirSync,writeFileSync} from "node:fs";
import {parse} from "yaml";
import assert from "node:assert/strict";

const roles={
 game:"game","game-tcp":"game","game-udp":"game","game-udp-1":"game","game-udp-2":"game","game-udp-3":"game",
 peer:"game",master:"game",caves:"game",direct:"game",reliable:"game",blob:"game",
 query:"query","game-query":"query",pinger:"query",voice:"voice",rcon:"management",
 steam:"service","steam-extra":"service",battleye:"service",harmony:"service",signaling:"service",
 "master-steam":"service","caves-steam":"service","master-auth":"service","caves-auth":"service"
};
const result={};
for(const name of readdirSync("templates").filter(x=>x.endsWith(".yaml")).sort()){
 const template=parse(readFileSync("templates/"+name,"utf8"));
 if(!template.ports){assert.equal(name,"minecraft.yaml");continue}
 result[name.slice(0,-5)]=template.ports.map(({id,container,protocol,hostOffset=0})=>{
  const role=roles[id];
  assert.equal(typeof role,"string",id);
  return {role,protocol,internal:container,offset:hostOffset,count:1,mutable:true,
    required:role==="game"||role==="query",publishable:["game","query","voice"].includes(role)};
 });
}
result.minecraft=result.paper;
const path="backend/internal/network/catalog.json",data=JSON.stringify(result,null,2)+"\n";
if(process.argv.includes("--check"))assert.equal(readFileSync(path,"utf8").replaceAll("\r\n","\n"),data);
else writeFileSync(path,data);
