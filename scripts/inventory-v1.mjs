// Generate from the pinned 1.x checkout. No production DB or environment reads.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
// Install typescript@5.9.3 outside the checkout and pass its directory in TS_API.
const ts=createRequire(import.meta.url)(process.env.TS_API||'typescript');
assert.equal(ts.version,'5.9.3');
import {parse} from 'yaml';
import {MANAGED_KINDS,originalVolume,managedConfigSpecs} from '../packages/docker/management.ts';
import {DIRECT_IDS} from '../packages/docker/direct-games.ts';
import {GAME_IDS} from '../packages/docker/steam-games.ts';
import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(p,'utf8');
const files=p=>fs.readdirSync(p).sort();
const api='apps/panel/api/server.ts',src=read(api);
const goals=[
  [/agent|nodes|fleet/,'22','Hostbindung und Widerruf'],
  [/members?|member\//,'18','Rollen und Zuweisung'],
  [/login|auth|logout|account|credential|secrets|vault/,'04','Authentifizierung und Geheimnisschutz'],
  [/vps|relay|vpn|tunnel/,'11','Tunnel und VPN'],
  [/setup|first-run/,'20','Ersteinrichtung'],
  [/storage/,'07','Speicherwechsel und Integrität'],
  [/backup/,'16','Konsistente Sicherung und Restore'],
  [/update|cleanup/,'17','Aktualisierung und Rückkehr'],
  [/port-check|\/ports|network/,'09','Bindung und Konflikte'],
  [/resources|overview|system/,'06','Systemwerte und Grenzen'],
  [/creation|plans|blueprint|catalog/,'12','Vorlagen und Validierung'],
  [/install|packs?|import|draft|action|overlay|upload|versions|contact/,'13','Installation und Abbruch'],
  [/activity|automation/,'08','Auftragszustand und Zeitplan'],
  [/game\/|dune|terraria|venice|openmp|fivem|enshrouded|software|cs2|direct-game/,'14','Adapter und Spielkonfiguration'],
  [/servers|status|console|manage|players|database|file|mods|logs|extension|\/live/,'15','Verwaltung und Livezustand']
];
const target=s=>goals.find(([re])=>re.test(s))?.slice(1)??['19','Oberfläche und Navigation'];
const access=name=>new Set([...src.split(`const ${name}=new Set([`)[1].split(']);')[0].matchAll(/"([^"]+)"/g)].map(m=>m[1]));
const pub=access('publicRoutes'),member=access('memberRoutes');
const routes=[],settings=new Set(),jobs=[],ui=[],tables=new Set();
function record(id,entry,source,data,rights,goal=target(entry)){
  return {id,entry,source,data,rights,goal:goal[1],test:`T${goal[0]}.contract.${id}`,status:'offen'};
}
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
function inspect(file){
  const text=read(file),tree=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
  const at=node=>`${file}:${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1}`;
  const actions=new Set(),requests=new Set();
  function visit(node){
    if(ts.isCallExpression(node)){
      const name=node.expression.getText(tree),arg=node.arguments[0]?.getText(tree)??'';
      if(file===api&&['get','set'].includes(name)&&arg)settings.add(arg);
      if(name==='api'||name==='fetch')requests.add(arg);
      if(['setTimeout','setInterval'].includes(name))jobs.push([at(node),name,node.arguments[1]?.getText(tree),arg.slice(0,72)]);
      if(file===api&&/^app\.(get|post|delete|patch|put)$/.test(name)){
        const method=name.slice(4).toUpperCase();
        const paths=arg==='route'?DIRECT_IDS.map(id=>'/api/'+id):arg==='"/api/"+key'?['/api/cs2','/api/enshrouded']:
          arg.includes('ext}')?['/app.js','/app.css']:arg.includes('name}')?['/brands/:name']:
          [arg.replaceAll('`','').replaceAll('"','').replace(/\$\{(\w+)\}/,'$1').replace('databaseRoute','/api/my-servers/:kind/:owner/database').replace('moveRoute','/api/my-servers/:kind/:owner/storage')];
        const body=node.getText(tree);
        const data=[...new Set([...body.matchAll(/\b(?:get|set)(?:<[^;\n]+?>)?\((["'`][^"'`]+["'`])|action:\s*z\.literal\("([^"]+)"\)/g)].map(m=>m[1]||m[2]))];
        for(const path of paths){
          assert(path.startsWith('/'),arg);
          const entry=method+' '+path;
          const rights=pub.has(entry)?'public':member.has(entry)?'session':path.includes('/agent/')?'agent':path.endsWith('/member/servers/control')?'operator':'admin';
          routes.push(record(hash(entry),entry,at(node),data.length?data:[path.split('/')[2]||'static'],rights,arg==='route'?['14','Direktadapter']:target(path)));
        }
      }
    }
    if(ts.isJsxAttribute(node)&&/^on[A-Z]/.test(node.name.getText(tree)))actions.add(`${at(node)} ${node.name.getText(tree)}`);
    ts.forEachChild(node,visit);
  }
  visit(tree);
  if(file.endsWith('tsx'))ui.push(record(hash(file),file,file,{calls:[...requests],actions:[...actions]},'serverseitige Route maßgeblich'));
}
inspect(api);
for(const name of files('apps/panel/web').filter(x=>/\.tsx?$/.test(x)))inspect('apps/panel/web/'+name);
for(const path of [api,...files('packages/secrets').filter(x=>x.endsWith('.ts')).map(x=>'packages/secrets/'+x)]){
  for(const m of read(path).matchAll(/CREATE TABLE IF NOT EXISTS (\w+)\(([^;`"]+)/g))tables.add(m[1]+'('+m[2]);
}
const games=MANAGED_KINDS.map(kind=>({kind,...originalVolume(kind,'{owner}'),configs:managedConfigSpecs(kind).map(s=>[s.path,s.format,s.options.map(o=>o.key.join('.'))]),test:`T14.${kind}`,status:'offen'}));
const templates=files('templates').filter(n=>n.endsWith('.yaml')).map(name=>{
  const t=parse(read('templates/'+name));
  return {name,ports:t.ports,requirements:t.requirements?.map(r=>r.id),options:t.configs?.flatMap(s=>s.options??[]).length};
});
const entries=new Set(routes.map(r=>r.entry));
assert.equal(routes.length,entries.size);
assert.equal(routes.length,183);
assert.equal(tables.size,5);
assert.equal(ui.length,51);
assert.equal(jobs.length,55);
assert.equal([...src.matchAll(/\bapp\.(?:get|post|put|delete|patch)\(/g)].length,164);
const staticCalls=new Set(ui.flatMap(row=>row.data.calls).filter(c=>/^"[\w/-]+"$/.test(c)).map(c=>c.slice(1,-1)).map(c=>c.startsWith('/')?c:'/api/'+c));
for(const path of staticCalls)assert(routes.some(r=>r.entry.endsWith(' '+path)),path);
for(const k of [...pub,...member])assert(entries.has(k),k);
for(const id of MANAGED_KINDS)assert(templates.some(t=>t.name===id+'.yaml'),id);
for(const id of GAME_IDS)assert(games.some(g=>g.kind===id));
assert.equal(games.length,39);
assert.equal(templates.length,40);
const inventory={reference:'7272a7d',routes,ui,settingsExpressions:[...settings].sort(),tables:[...tables],timers:jobs,games,templates,images:files('images'),deploy:files('deploy'),tests:files('tests'),scripts:files('scripts').filter(x=>!x.endsWith('-v1.mjs'))};
console.log(routes.length,ui.length,games.length,templates.length,tables.size,jobs.length);
fs.writeFileSync('tests/inventory-v1.json',JSON.stringify(inventory,null,2)+'\n');
