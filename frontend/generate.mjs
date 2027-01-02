import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const text=readFileSync("backend/openapi.json","utf8").replaceAll('\r\n','\n');
const {paths,components}=JSON.parse(text);
const lines=[`// Generated from OpenAPI: ${createHash('sha256').update(text).digest('hex')}`];
for(const [name,s] of Object.entries(components.schemas)){
  const fields=Object.entries(s.properties).map(([field,p])=>{
    const type=p.type==="object"&&p.additionalProperties?.type==="string"?"Record<string,string>":p.type==="array"?`${p.items.$ref?.split("/").at(-1)??p.items.type}[]`:
      p.type==="integer"?"number":
      Array.isArray(p.type)?p.type.map(v=>v==="integer"?"number":v).join("|"):
      p.enum?.map(x=>JSON.stringify(x)).join('|')||p.type;
    return `${field}${s.required.includes(field)?'':'?'}:${type}`;
  });
  lines.push(`export type ${name}={${fields.join(';')}};`);
}
lines.push(`async function get<T>(path:string):Promise<T>{
  const r=await fetch(path,{signal:AbortSignal.timeout(5000),cache:"no-store",redirect:"error"});
  const body=await r.json();
  if(!r.ok)throw body as Failure;
  return body;
}`);
for(const [path,ops] of Object.entries(paths)){
  if(ops.post){
    const request=ops.post.requestBody.content["application/json"].schema.$ref.split("/").at(-1);
    const response=ops.post.responses[200].content["application/json"].schema.$ref.split("/").at(-1);
    lines.push(`export async function ${ops.post.operationId}(body:${request},csrf=""):Promise<${response}>{
  const r=await fetch(${JSON.stringify(path)},{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":csrf},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(${request==="GameRequest"?3600000:5000})});
  if(!r.ok)throw Error(${request==="GameRequest"?'(await r.json()).error??"failed"':'"denied"'});
  return r.json();
}`);
    continue;
  }
  if(ops.get.responses[200].content?.["text/event-stream"]){
    lines.push(`export const ${ops.get.operationId}=()=>new EventSource(${JSON.stringify(path)});`);
    continue;
  }
  assert.deepEqual(Object.keys(ops),['get']);
  const response=components.responses[ops.get.responses[200].$ref.split("/").at(-1)];
  const type=response.content["application/json"].schema.$ref.split("/").at(-1);
  assert(components.schemas[type]);
  lines.push(`export const ${ops.get.operationId}=()=>get<${type}>(${JSON.stringify(path)});`);
}
const result=lines.join('\n')+'\n',out='frontend/client.ts';
if(process.argv.includes('--check'))assert.equal(readFileSync(out,'utf8').replaceAll('\r\n','\n'),result);
else writeFileSync(out,result);
