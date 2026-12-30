import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const text=readFileSync("backend/openapi.json","utf8").replaceAll('\r\n','\n');
const {paths,components}=JSON.parse(text);
const lines=[`// Generated from OpenAPI: ${createHash('sha256').update(text).digest('hex')}`];
for(const [name,s] of Object.entries(components.schemas)){
  const fields=Object.entries(s.properties).map(([field,p])=>{
    assert.equal(p.type,'string');
    return `${field}${s.required.includes(field)?'':'?'}:${p.enum?.map(x=>JSON.stringify(x)).join('|')||'string'}`;
  });
  lines.push(`export type ${name}={${fields.join(';')}};`);
}
lines.push(`async function get(path:string):Promise<Health>{
  const r=await fetch(path,{signal:AbortSignal.timeout(5000),cache:"no-store",redirect:"error"});
  const body=await r.json();
  if(!r.ok)throw body as Failure;
  return body;
}`);
for(const [path,ops] of Object.entries(paths)){
  assert.deepEqual(Object.keys(ops),['get']);
  assert.equal(ops.get.responses[200].$ref,'#/components/responses/Health');
  lines.push(`export const ${ops.get.operationId}=()=>get(${JSON.stringify(path)});`);
}
const result=lines.join('\n')+'\n',out='frontend/client.ts';
if(process.argv.includes('--check'))assert.equal(readFileSync(out,'utf8').replaceAll('\r\n','\n'),result);
else writeFileSync(out,result);
