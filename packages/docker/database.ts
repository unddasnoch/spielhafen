import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {setTimeout as delay} from "node:timers/promises";
import {z} from "zod";
import {createReadStream,createWriteStream} from "node:fs";
import {mkdir,mkdtemp,rm,rmdir,writeFile,rename} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash,randomUUID,randomBytes} from "node:crypto";
import {pipeline} from "node:stream/promises";
import {Transform} from "node:stream";
import {once} from "node:events";

export const engines={mariadb:"mariadb:11.4",mysql:"mysql:8.4"} as const;
export type Engine=keyof typeof engines;
export const sqlUser=z.string().regex(/^[a-z][a-z0-9_]{1,23}$/);
export const sqlRole=z.enum(["read","write","schema"]);
const grants={read:"SELECT",write:"SELECT,INSERT,UPDATE,DELETE",schema:"SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,INDEX,DROP"};
export type SqlBackup={id:string;engine:Engine;hash:string;at:number;imported?:boolean};
export function sqlFile(data:string,owner:string,id:string){
  return join(data,"sql",z.uuid().parse(owner),z.uuid().parse(id)+".sql");
}
async function checksum(file:string){
  const hash=createHash("sha256");
  for await(const chunk of createReadStream(file))hash.update(chunk);
  return hash.digest("hex");
}
const exec=promisify(execFile);
export type SqlImportMode="replace"|"append"|"merge";
export function schemaMigration(sql:string){
  const statement=sql.trim().replace(/;$/, "").trimEnd();
  const table=/^ALTER\s+TABLE\s+(?:`([a-zA-Z0-9_$-]{1,64})`|([a-zA-Z0-9_$-]{1,64}))\s+\S/i.exec(statement);
  if(sql.length>16000||!table||/[;\\\u0000-\u0008\u000b\u000c\u000e-\u001f]|--|#|\/\*|\*\//.test(statement)||
    /(?:^|[\r\n])[\t ]*(?:delimiter|charset)\b/i.test(statement))
    throw Error("Genau eine ALTER-TABLE-Anweisung für eine Tabelle in game eingeben. Kommentare, Backslashes und interne Semikolons sind nicht erlaubt.");
  return {table:table[1]??table[2],statement};
}
async function docker(...args:string[]){
  return (await exec("docker",args,{windowsHide:true,timeout:180000})).stdout.trim();
}
/** Merges with a no-op update on duplicates instead of INSERT IGNORE, so other data errors still fail. */
class MergeInsert extends Transform{
  private pending="";
  private active=false;
  private primary:string;
  constructor(primary:string){super();this.primary=primary;}
  private rewrite(line:string){
    const text=line.endsWith("\r")?line.slice(0,-1):line,cr=line.endsWith("\r")?"\r":"";
    if(!this.active&&text.startsWith("INSERT INTO `")){
      if(text.endsWith(";"))return text.slice(0,-1)+` ON DUPLICATE KEY UPDATE \`${this.primary}\`=\`${this.primary}\`;`+cr;
      this.active=true;return line;
    }
    if(this.active&&text.endsWith(";")){
      this.active=false;
      return text.slice(0,-1)+` ON DUPLICATE KEY UPDATE \`${this.primary}\`=\`${this.primary}\`;`+cr;
    }
    return line;
  }
  override _transform(chunk:Buffer,encoding:BufferEncoding,callback:(error?:Error|null,data?:Buffer|string)=>void){
    const lines=(this.pending+chunk.toString("utf8")).split("\n");
    this.pending=lines.pop()??"";
    for(const line of lines)this.push(this.rewrite(line)+"\n");
    callback();
  }
  override _flush(callback:(error?:Error|null,data?:Buffer|string)=>void){
    if(this.pending)this.push(this.rewrite(this.pending));
    callback();
  }
}
function mergeInserts(primary:string){return new MergeInsert(primary);}
/** Streams one validated table between two owned SQL containers. No temporary SQL file is written. */
async function pipeTable(source:{name:string;password:string},target:{name:string;password:string},engine:Engine,table:string,merge:boolean,primary=""){
  if(!/^[a-zA-Z0-9_$-]{1,64}$/.test(table)||merge&&!/^[a-zA-Z0-9_$-]{1,64}$/.test(primary))throw Error("Ungültiger Tabellenname.");
  const dump=engine==="mysql"?"mysqldump":"mariadb-dump",client=engine==="mysql"?"mysql":"mariadb";
  const select=merge?"--no-create-info --complete-insert":"--skip-add-drop-table --complete-insert";
  const sourceCommand=`${dump} -u game -h 127.0.0.1 --single-transaction --no-tablespaces --hex-blob --skip-lock-tables --skip-triggers --skip-add-locks --no-create-db ${select} game "${table}"`;
  const targetCommand=`${client} --batch --binary-mode --local-infile=0 --default-character-set=utf8mb4 -u game -h 127.0.0.1 game`;
  const to=spawn("docker",["exec","-i",target.name,"sh","-ec",`read -r MYSQL_PWD; export MYSQL_PWD; printf 'PANEL_STDIN_READY\\n' >&2; exec ${targetCommand}`],
    {windowsHide:true,stdio:["pipe","ignore","pipe"],timeout:1800000});
  let raw="",ready=false;
  let acceptReady:()=>void=()=>{},rejectReady:(error:Error)=>void=()=>{};
  const readyPromise=new Promise<void>((resolve,reject)=>{acceptReady=resolve;rejectReady=reject;});
  to.stderr.on("data",(chunk:Buffer)=>{raw+=chunk.toString();if(!ready&&raw.includes("PANEL_STDIN_READY\n")){ready=true;acceptReady();}});
  to.stdin.on("error",()=>{});
  to.once("close",code=>{if(!ready)rejectReady(Error(`Datenbankclient nicht bereit (Exit ${code??"?"}).`));});
  to.stdin.write(target.password+"\n");
  let from:ReturnType<typeof spawn>|undefined;
  const cleanup=()=>{from?.kill();to.kill();};
  try{
    await readyPromise;
    const child=spawn("docker",["exec","-i",source.name,"sh","-ec",`read -r MYSQL_PWD; export MYSQL_PWD; exec ${sourceCommand}`],
      {windowsHide:true,stdio:["pipe","pipe","pipe"],timeout:1800000});
    from=child;
    child.stderr.on("data",(chunk:Buffer)=>{raw+=chunk.toString();});
    child.stdin.on("error",()=>{});
    child.stdin.end(source.password+"\n");
    to.stdin.write(merge?"SET SESSION sql_mode='STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION';\n":"");
    if(merge)child.stdout.pipe(mergeInserts(primary)).pipe(to.stdin);
    else child.stdout.pipe(to.stdin);
    const exited=(child:ReturnType<typeof spawn>)=>new Promise<number>((resolve,reject)=>{
      if(child.exitCode!==null)return resolve(child.exitCode);
      if(child.signalCode!==null)return resolve(-1);
      child.once("error",reject);
      child.once("close",code=>resolve(code??-1));
    });
    const [sourceCode,targetCode]=await Promise.all([exited(from),exited(to)]);
    const errorText=raw.replace(/PANEL_STDIN_READY\r?\n/g,"");
    if(sourceCode!==0||targetCode!==0){
      const reason=/ERROR[^\n]*/i.exec(errorText)?.[0]?.slice(0,240)||errorText.trim().slice(-240);
      throw Error(`Tabellenübernahme fehlgeschlagen (Quelle ${sourceCode}, Ziel ${targetCode})${reason?`: ${reason}`:""}.`);
    }
  }catch(error){
    cleanup();
    if(error instanceof Error&&error.message.startsWith("Tabellenübernahme"))throw error;
    throw Error(`Tabellenübernahme fehlgeschlagen${error instanceof Error?`: ${error.message}`:""}.`);
  }
}
async function input(args:string[],data:string){
  return new Promise<string>((resolve,reject)=>{
    const child=spawn("docker",args,{windowsHide:true,timeout:120000,stdio:["pipe","pipe","ignore"]});
    const chunks:Buffer[]=[];
    let bytes=0;
    child.stdout.on("data",(chunk:Buffer)=>{
      bytes+=chunk.length;
      if(bytes>32*1024*1024)child.kill();
      else chunks.push(chunk);
    });
    const fail=()=>reject(Error("Datenbankoperation fehlgeschlagen oder Größenlimit überschritten."));
    child.on("error",fail);
    child.stdin.on("error",fail);
    child.on("close",code=>code===0&&bytes<=32*1024*1024?resolve(Buffer.concat(chunks).toString()):fail());
    child.stdin.end(data);
  });
}
export function database(owner:string,engine:Engine,password:string,resource=owner){
  z.uuid().parse(owner);
  z.uuid().parse(resource);
  z.enum(["mariadb","mysql"]).parse(engine);
  if(!/^[a-f0-9]{64}$/.test(password))throw Error("Ungültiger Datenbankschlüssel.");
  const name=`spielhafen-db-${resource}`,label="spielhafen.database.owner";
  const client=engine==="mysql"?"mysql":"mariadb";
  const dump=engine==="mysql"?"mysqldump":"mariadb-dump";
  async function check(type:"container"|"network"|"volume"){
    const field=type==="container"?"Config.Labels":"Labels";
    if(await docker(type,"inspect","--format",`{{index .${field} "${label}"}}`,name)!==resource)
      throw Error("Falscher Datenbank-Eigentümer.");
  }
  async function query(sql:string,account="game",secret=password,socket=false){
    await check("container");
    if(!/^[a-z][a-z0-9_]{1,31}$/.test(account)||!/^[a-f0-9]{64}$/.test(secret))throw Error("Ungültiges SQL-Konto.");
    const command=`${client} --batch --skip-column-names --binary-mode --local-infile=0 --default-character-set=utf8mb4`;
    return input(["exec","-i",name,"sh","-ec",
      `read -r MYSQL_PWD; export MYSQL_PWD; exec ${command} -u ${account} ${socket?"--protocol=socket":"-h 127.0.0.1"} game`],secret+"\n"+sql);
  }
  // Existing installations use an unknown random root password. Provision a
  // socket-only account once, with the original image, offline and without ports.
  async function manager(key:string){
    if(!/^[a-f0-9]{64}$/.test(key))throw Error("Ungültiger Verwaltungsschlüssel.");
    const run=(text:string)=>query(text,"spielhafen_local",key,true);
    if((await run("SELECT 1;").catch(()=>"")).trim()==="1")return run;
    await check("volume");
    if(!(await status()).available)throw Error("Datenbank zuerst starten.");
    const image=await docker("inspect","--format","{{.Image}}",name);
    if(!/^sha256:[a-f0-9]{64}$/.test(image))throw Error("Unbekanntes Datenbank-Image.");
    const init=`CREATE USER IF NOT EXISTS 'spielhafen_local'@'localhost' IDENTIFIED BY '${key}';\n`+
      `GRANT CREATE USER ON *.* TO 'spielhafen_local'@'localhost';\n`+
      `GRANT ${grants.schema} ON game.* TO 'spielhafen_local'@'localhost' WITH GRANT OPTION;\n`;
    await control("stop");
    let temp="";
    try{
      temp=await docker("run","-d","--network","none","--user","mysql","--log-driver","none","--memory","1g",
        "--mount",`type=volume,source=${name},target=/var/lib/mysql`,"--tmpfs","/tmp:rw,noexec,nosuid,mode=1777",
        "--entrypoint","sh",image,"-ec",`while [ ! -f /tmp/init.sql ]; do sleep 1; done
          exec ${engine==="mysql"?"mysqld":"mariadbd"} --skip-networking --event-scheduler=OFF --socket=/tmp/maintenance.sock --pid-file=/tmp/server.pid --init-file=/tmp/init.sql`);
      await input(["exec","-i",temp,"sh","-ec","umask 077; cat >/tmp/init.tmp && mv /tmp/init.tmp /tmp/init.sql"],init);
      let ok=false;
      for(let i=0;i<45;i++){
        await delay(1000);
        const result=await input(["exec","-i",temp,"sh","-ec",`read -r MYSQL_PWD; export MYSQL_PWD; exec ${client} -N -B -u spielhafen_local --socket=/tmp/maintenance.sock game`],key+"\nSELECT 1;").catch(()=>"");
        if(result.trim()==="1"){ok=true;break;}
        if(await docker("inspect","--format","{{.State.Running}}",temp)!=="true")break;
      }
      if(!ok)throw Error("Lokales Verwaltungskonto konnte nicht eingerichtet werden.");
    }finally{
      if(temp){await docker("stop","-t","60",temp);await docker("rm",temp);}
      await control("start");
    }
    return run;
  }
  async function user(key:string,login:string,role:z.infer<typeof sqlRole>|"delete",secret:string){
    const account=`'sh_${sqlUser.parse(login)}'@'%'`;
    if(!/^[a-f0-9]{64}$/.test(secret))throw Error("Ungültiges Passwort.");
    const run=await manager(key);
    if(role==="delete"){await run(`DROP USER IF EXISTS ${account};`);return;}
    const rights=grants[sqlRole.parse(role)];
    await run(`DROP USER IF EXISTS ${account};
      CREATE USER ${account} IDENTIFIED BY '${secret}';
      GRANT ${rights} ON game.* TO ${account};`);
  }
  async function transfer(file:string,restore:boolean){
    await check("container");
    const command=restore?`${client} --binary-mode --local-infile=0 -u game -h 127.0.0.1`:
      `${dump} -u game -h 127.0.0.1 --single-transaction --no-tablespaces --hex-blob --skip-lock-tables --routines --events --add-drop-database --databases game`;
    const child=spawn("docker",["exec","-i",name,"sh","-ec",`read -r MYSQL_PWD; export MYSQL_PWD; exec ${command}`],
      {windowsHide:true,stdio:["pipe","pipe","ignore"],timeout:1800000});
    const done=once(child,"close");
    child.stdin.on("error",()=>child.kill());
    child.stdin.write(password+"\n");
    if(restore)child.stdout.resume();else child.stdin.end();
    try{
      const [[code]]=await Promise.all([done,restore?pipeline(createReadStream(file),child.stdin):
        pipeline(child.stdout,createWriteStream(file,{flags:"wx",mode:0o600}))]);
      if(code!==0)throw Error("SQL-Übertragung fehlgeschlagen.");
    }catch(error){child.kill();throw error;}
  }
  async function backup(data:string):Promise<SqlBackup>{
    const id=randomUUID(),file=sqlFile(data,owner,id);
    await mkdir(join(data,"sql",owner),{recursive:true,mode:0o700});
    try{
      await transfer(file,false);
      return {id,engine,hash:await checksum(file),at:Date.now()};
    }catch(error){await rm(file,{force:true});throw error;}
  }
  async function restore<T>(data:string,saved:SqlBackup,restoreGame:()=>Promise<T>){
    const file=sqlFile(data,owner,saved.id);
    if(engine!==saved.engine||await checksum(file)!==saved.hash)throw Error("SQL-Sicherung passt nicht oder ist beschädigt.");
    const safety=await backup(data);
    const previous=sqlFile(data,owner,safety.id);
    try{
      await transfer(file,true);
      await ready();
      const result=await restoreGame();
      await rm(previous,{force:true}).catch(()=>{});
      return result;
    }catch(error){
      try{await transfer(previous,true);await ready();}
      catch{throw Error(`SQL-Wiederherstellung fehlgeschlagen. Sicherheitssicherung behalten: ${safety.id}.sql`);}
      await rm(previous,{force:true}).catch(()=>{});
      throw error;
    }
  }
  async function ready(){
    for(let i=0;i<90;i++){
      if((await query("SELECT 1;").catch(()=>"")).trim()==="1")return;
      await delay(1000);
    }
    throw Error("Datenbank nicht bereit.");
  }
  type QueryFn=(sql:string)=>Promise<string>;
  const tableList=async(run:QueryFn)=>
    (await run("SELECT TABLE_NAME FROM information_schema.tables WHERE table_schema='game' AND table_type='BASE TABLE' ORDER BY table_name;"))
      .split(/\r?\n/).filter(s=>/^[a-zA-Z0-9_$-]{1,64}$/.test(s));
  const tableColumns=async(run:QueryFn,table:string)=>
    (await run(`SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema='game' AND table_name='${table}' ORDER BY ordinal_position;`))
      .split(/\r?\n/).filter(Boolean);
  type ColumnDef={name:string;type:string;nullable:boolean;default:string|null;extra:string;charset:string|null;collation:string|null};
  const columnDefs=async(run:QueryFn,table:string):Promise<ColumnDef[]>=>
    (await run(`SELECT COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,EXTRA,CHARACTER_SET_NAME,COLLATION_NAME FROM information_schema.columns WHERE table_schema='game' AND table_name='${table}' ORDER BY ordinal_position;`))
      .trimEnd().split(/\r?\n/).filter(Boolean).map(line=>{
        const [name,type,nullable,value,extra,charset,collation]=line.split("\t");
        return {name,type,nullable:nullable==="YES",default:value==="NULL"||value===undefined?null:value,extra:extra??"",charset:charset==="NULL"||!charset?null:charset,collation:collation==="NULL"||!collation?null:collation};
      });
  function addColumnSql(table:string,column:ColumnDef){
    if(!/^[A-Za-z0-9_$-]{1,64}$/.test(column.name)||!column.type||/generated|auto_increment/i.test(column.extra))
      throw Error(`Spalte ${table}.${column.name} kann nicht automatisch ergänzt werden (automatischer Wert oder generierte Spalte).`);
    let definition=`\`${column.name}\` ${column.type}`;
    if(column.charset&&/^[A-Za-z0-9_]+$/.test(column.charset))definition+=` CHARACTER SET ${column.charset}`;
    if(column.collation&&/^[A-Za-z0-9_]+$/.test(column.collation))definition+=` COLLATE ${column.collation}`;
    definition+=column.nullable?" NULL":" NOT NULL";
    const base=column.type.toLowerCase().split(/[ (]/)[0];
    let raw=column.default;
    if(raw!==null&&raw.length>=2&&((raw.startsWith("'")&&raw.endsWith("'"))||(raw.startsWith('"')&&raw.endsWith('"')))){
      const quote=raw[0];
      raw=raw.slice(1,-1).replaceAll(quote+quote,quote).replaceAll("\\'","'").replaceAll("\\\\","\\");
    }
    if(raw!==null){
      if(/^(tinyint|smallint|mediumint|int|bigint|decimal|numeric|float|double|year)$/.test(base)){
        if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw))throw Error(`Spalte ${table}.${column.name} hat einen nicht unterstützten Standardwert.`);
        definition+=` DEFAULT ${raw}`;
      }else if(/^(datetime|timestamp)$/.test(base)&&/^(CURRENT_TIMESTAMP|current_timestamp)(\(\d*\))?$/i.test(raw)){
        definition+=` DEFAULT ${raw}`;
      }else if(/^(varchar|char|text|tinytext|mediumtext|longtext|enum|set|date|datetime|timestamp|time)$/.test(base)){
        definition+=` DEFAULT '${raw.replace(/\\/g,"\\\\").replace(/'/g,"\\'")}'`;
      }else throw Error(`Spalte ${table}.${column.name} hat einen nicht unterstützten Standardwert (${base}).`);
    }else if(!column.nullable)throw Error(`Spalte ${table}.${column.name} ist NOT NULL ohne Standardwert und kann nicht automatisch ergänzt werden.`);
    return `ALTER TABLE \`${table}\` ADD COLUMN ${definition};`;
  }
  const primaryColumns=async(run:QueryFn,table:string)=>
    (await run(`SELECT COLUMN_NAME FROM information_schema.key_column_usage WHERE table_schema='game' AND table_name='${table}' AND constraint_name='PRIMARY' ORDER BY ordinal_position;`))
      .split(/\r?\n/).filter(s=>/^[a-zA-Z0-9_$-]{1,64}$/.test(s));
  async function stageCopy(data:string,saved:SqlBackup){
    const file=sqlFile(data,owner,saved.id);
    if(engine!==saved.engine||await checksum(file)!==saved.hash)throw Error("SQL-Sicherung passt nicht oder ist beschädigt.");
    const stageId=randomUUID(),stagePassword=randomBytes(32).toString("hex");
    const stage=database(stageId,engine,stagePassword);
    await stage.create({staging:true});
    try{await stage.loadFile(file);}
    catch(error){await stage.destroy();throw error;}
    return {stage,stagePassword};
  }
  async function migrateSchema(data:string,sql:string,keepBackup:(copy:SqlBackup)=>void){
    const {table,statement}=schemaMigration(sql);
    const requireInnoDb=async(run:QueryFn)=>{
      const result=await run(`SELECT ENGINE FROM information_schema.tables
        WHERE table_schema='game' AND BINARY table_name='${table}' AND table_type='BASE TABLE';`);
      if(result.trim()!=="InnoDB")throw Error("Für die Migration ist eine vorhandene InnoDB-Tabelle erforderlich.");
    };
    const command=`SET SESSION sql_mode='STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION';
      SET SESSION foreign_key_checks=1;
      ${statement};`;
    await requireInnoDb(query);
    const safety=await backup(data);
    let retained=false;
    try{
      const {stage}=await stageCopy(data,safety);
      try{
        await requireInnoDb(stage.query);
        await stage.query(command);
      }catch{
        throw Error("Die Anweisung ist in der Testkopie fehlgeschlagen. Datentypen, vorhandene Werte und Abhängigkeiten prüfen.");
      }finally{await stage.destroy();}
      keepBackup(safety);
      retained=true;
      try{
        await requireInnoDb(query);
        await query(command);
      }catch{
        throw Error("Migration konnte nicht bestätigt werden. Tabellenstruktur prüfen. Die Sicherung vor der Änderung ist verfügbar.");
      }
      return safety;
    }finally{
      if(!retained)await rm(sqlFile(data,owner,safety.id),{force:true});
    }
  }
  /** Appends new tables or merges new rows with duplicate values left intact. */
  async function merge(data:string,saved:SqlBackup,mode:"append"|"merge"){
    const {stage,stagePassword}=await stageCopy(data,saved);
    let safety:SqlBackup|undefined,previous="";
    try{
      await check("container");
      if((await query("SELECT 1;").catch(()=>"")).trim()!=="1")throw Error("Datenbank zuerst starten.");
      const extra=await stage.query(`SELECT (SELECT COUNT(*) FROM information_schema.views WHERE table_schema='game')+(SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema='game')+(SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema='game')+(SELECT COUNT(*) FROM information_schema.events WHERE event_schema='game');`);
      if(Number(extra.trim())>0)throw Error("Ergänzen und Zusammenführen unterstützen nur Tabellen. Views, Routinen, Trigger und Events werden mit „Alles ersetzen“ übernommen.");
      const incoming=await tableList(sql=>stage.query(sql)),existing=await tableList(sql=>query(sql));
      const conflicts=incoming.filter(name=>existing.includes(name));
      if(mode==="append"&&conflicts.length)
        throw Error(`Tabellen bereits vorhanden: ${conflicts.slice(0,8).join(", ")}. Für Ergänzen zuerst in einer anderen Datenbank testen oder Zusammenführen wählen.`);
      const mergedTables=mode==="merge"?conflicts:[];
      const primaryKeys:string[]=[],migrations:{table:string;column:string;sql:string}[]=[];
      const planned:Promise<string>[]=mergedTables.map(async table=>{
        const keys=await primaryColumns(sql=>query(sql),table);
        if(!keys.length)throw Error(`Tabelle ${table} hat keinen Primärschlüssel. Zusammenführen könnte Duplikate anlegen; stattdessen ersetzen oder eine andere Tabelle verwenden.`);
        const targetDefs=await columnDefs(sql=>query(sql),table),sourceDefs=await columnDefs(sql=>stage.query(sql),table),targetNames=new Set(targetDefs.map(column=>column.name));
        for(const column of sourceDefs)if(!targetNames.has(column.name))migrations.push({table,column:column.name,sql:addColumnSql(table,column)});
        return keys[0];
      });
      for(const key of await Promise.all(planned))primaryKeys.push(key);
      migrations.sort((a,b)=>a.table.localeCompare(b.table));
      safety=await backup(data);previous=sqlFile(data,owner,safety.id);
      for(const migration of migrations)await query(migration.sql);
      for(const table of incoming){
        const index=mergedTables.indexOf(table);
        await pipeTable({name:stage.name,password:stagePassword},{name,password},engine,table,index>=0,index>=0?primaryKeys[index]:undefined);
      }
      await ready();
      await rm(previous,{force:true}).catch(()=>{});
      return {mode,newTables:incoming.filter(name=>!conflicts.includes(name)),mergedTables,...(migrations.length?{migratedColumns:migrations.map(({table,column})=>({table,column}))}:{})};
    }catch(error){
      if(safety){
        try{await transfer(previous,true);await ready();}
        catch{throw Error(`SQL-Übernahme fehlgeschlagen; Rücksicherung nicht bestätigt. Sicherheitssicherung behalten: ${safety.id}.sql`);}
        await rm(previous,{force:true}).catch(()=>{});
        throw Error(`SQL-Übernahme fehlgeschlagen; vorheriger Stand wiederhergestellt. ${error instanceof Error?error.message:""}`.trim());
      }
      throw error;
    }finally{await stage.destroy();}
  }
  async function remove(type:"container"|"network"|"volume"){
    await check(type);
    if(type==="container")await docker("stop","-t","60",name);
    await docker(type,"rm",name);
  }
  async function status(){
    await check("container");
    const state=await docker("inspect","--format","{{.State.Status}}",name);
    const running=state==="running";
    const available=running&&(await query("SELECT 1;").catch(()=>"")).trim()==="1";
    const details=available?(await query("SELECT COALESCE(SUM(data_length+index_length),0),@@GLOBAL.event_scheduler FROM information_schema.tables WHERE table_schema='game';")).trim().split("\t"):[];
    return {engine,running,available,size:available?Number(details[0]):null,eventScheduler:details[1]};
  }
  async function connect(container:string,gameLabel:string){
    if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(container))throw Error("Ungültiger Spielcontainer.");
    await check("network");
    await check("container");
    const net=JSON.parse(await docker("network","inspect","--format","{{json .}}",name));
    if(!net.Internal||net.Options["com.docker.network.bridge.gateway_mode_ipv4"]!=="isolated")
      throw Error("Datenbanknetz ist nicht isoliert.");
    const actual=await docker("inspect","--type","container","--format",`{{index .Config.Labels "${gameLabel}"}}`,container);
    if(actual!==owner)throw Error("Spielcontainer gehört nicht zu diesem Server.");
    const networks=JSON.parse(await docker("inspect","--format","{{json .NetworkSettings.Networks}}",container));
    if(!Object.hasOwn(networks,name))await docker("network","connect",net.Id,container);
  }
  async function control(action:"start"|"stop"|"restart"){
    await check("container");
    if(action!=="start")await docker("stop","-t","60",name);
    if(action!=="stop"){
      await docker("start",name);
      await ready();
    }
  }
  async function setEventScheduler(enabled:boolean){
    const previous=(await status()).eventScheduler;
    if(previous!=="ON"&&previous!=="OFF"&&previous!=="DISABLED")throw Error("Datenbank zuerst starten.");
    const next=enabled?"ON":"OFF";
    if(previous===next)return;
    const dir=await mkdtemp(join(tmpdir(),"spielhafen-sql-events-"));
    const file=join(dir,"zz-spielhafen-events.cnf");
    const configure=async(value:string)=>{
      await writeFile(file,`[mysqld]\nevent_scheduler=${value}\n`,{mode:0o644});
      await check("container");
      await docker("cp",file,`${name}:/etc/mysql/conf.d/zz-spielhafen-events.cnf`);
      await control("restart");
      if((await status()).eventScheduler!==value)throw Error("Scheduler-Einstellung konnte nicht bestätigt werden.");
    };
    try{
      await configure(next);
    }catch{
      try{await configure(previous);}
      catch{throw Error("Scheduler-Änderung und Rücksetzung konnten nicht bestätigt werden. Datenbankstatus prüfen.");}
      throw Error("Scheduler-Änderung fehlgeschlagen. Die vorige Einstellung wurde wiederhergestellt.");
    }finally{
      await rm(file,{force:true});
      await rmdir(dir);
    }
  }
  async function destroy(container?:string){
    if(container!==undefined&&!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(container))throw Error("Ungültiger Spielcontainer.");
    const resources=["container","network","volume"] as const;
    const present=new Set<string>();
    for(const type of resources){
      const list=type==="container"?await docker("ps","-a","--format","{{.Names}}"):
        await docker(type,"ls","--format","{{.Name}}");
      if(list.split(/\r?\n/).includes(name)){await check(type);present.add(type);}
    }
    if(container&&present.has("network")){
      const networks=JSON.parse(await docker("inspect","--format","{{json .NetworkSettings.Networks}}",container));
      if(Object.hasOwn(networks,name))await docker("network","disconnect",name,container);
    }
    for(const type of resources)if(present.has(type))await remove(type);
  }
  async function importFile(data:string,bytes:Buffer){
    if(!bytes.length||bytes.length>64*1024*1024||bytes.includes(0))throw Error("SQL-Textdatei bis 64 MiB erforderlich.");
    const stageId=randomUUID(),stage=database(stageId,engine,randomBytes(32).toString("hex"));
    const dir=join(data,"sql",stageId),file=join(dir,"input.sql");
    await mkdir(dir,{recursive:true,mode:0o700});
    try{
      await writeFile(file,bytes,{flag:"wx",mode:0o600});
      await stage.create({staging:true});
      try{
        await stage.loadFile(file);
        const counts=await stage.query(`SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='game' AND table_type='BASE TABLE';
          SELECT COUNT(*) FROM information_schema.views WHERE table_schema='game';
          SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema='game';
          SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema='game';
          SELECT COUNT(*) FROM information_schema.events WHERE event_schema='game';`);
        const objects=counts.trim().split(/\r?\n/).map(Number);
        if(objects.length!==5||objects.some(count=>!Number.isSafeInteger(count)||count<0)||objects.every(count=>count===0))
          throw Error("Die SQL-Datei enthält keine Tabellen, Views, Routinen, Trigger oder Events für game.");
        const saved=await stage.backup(data);
        await mkdir(join(data,"sql",owner),{recursive:true,mode:0o700});
        await rename(sqlFile(data,stageId,saved.id),sqlFile(data,owner,saved.id));
        return saved;
      }finally{await stage.destroy();}
    }finally{await rm(dir,{recursive:true,force:true});}
  }
  async function browse(table?:string,offset=0){
      const tables=(await query("SELECT TABLE_NAME FROM information_schema.tables WHERE table_schema='game' AND table_type='BASE TABLE' ORDER BY table_name LIMIT 1000;"))
        .split(/\r?\n/).filter(s=>/^[a-zA-Z0-9_$-]{1,64}$/.test(s));
      if(!table)return {tables,columns:[],rows:[],editable:[] as string[],primary:""};
      if(!tables.includes(table))throw Error("Tabelle nicht gefunden.");
      z.int().min(0).max(1000000).parse(offset);
      const meta=(await query(`SELECT COLUMN_NAME,COLUMN_KEY,DATA_TYPE,EXTRA FROM information_schema.columns WHERE table_schema='game' AND table_name='${table}' ORDER BY ordinal_position;`))
        .trimEnd().split(/\r?\n/).map(s=>s.split("\t"));
      const keys=meta.filter(m=>m[1]==="PRI");
      const columns=meta.slice(0,50).map(m=>m[0]).filter(s=>/^[a-zA-Z0-9_$-]{1,64}$/.test(s));
      const primary=keys.length===1&&columns.includes(keys[0][0])&&/^(tinyint|smallint|mediumint|int|bigint|varchar|char)$/.test(keys[0][2])?keys[0][0]:"";
      const editable=primary?meta.filter(([column,,type,extra])=>column!==primary&&columns.includes(column)&&!extra?.includes("GENERATED")&&
        /^(tinyint|smallint|mediumint|int|bigint|decimal|varchar|char|text|tinytext|mediumtext|longtext|date|datetime)$/.test(type)).map(m=>m[0]):[];
      if(!columns.length)throw Error("Keine unterstützten Spalten.");
      const fields=columns.map(c=>`IFNULL(HEX(LEFT(CAST(\`${c}\` AS CHAR CHARACTER SET utf8mb4),256)),'-')`).join(",");
      const result=await query(`SELECT ${fields} FROM \`${table}\` LIMIT 26 OFFSET ${offset};`);
      const rows=result?result.replace(/\r?\n$/,"").split(/\r?\n/).map(line=>line.split("\t").map(cell=>cell==="-"?null:Buffer.from(cell,"hex").toString("utf8"))):[];
      return {tables,table,columns,rows:rows.slice(0,25),offset,more:rows.length>25,primary,editable};
  }
  async function edit(table:string,column:string,id:string,old:string|null,value:string|null){
    const {primary,editable}=await browse(table);
    if(!primary||!editable.includes(column))throw Error("Spalte oder Primärschlüssel nicht unterstützt.");
    const hex=(v:string)=>Buffer.from(v).toString("hex").toUpperCase();
    const match=(c:string,v:string|null)=>v===null?`\`${c}\` IS NULL`:`HEX(CAST(\`${c}\` AS CHAR CHARACTER SET utf8mb4))='${hex(v)}'`;
    const literal=value===null?"NULL":`CONVERT(X'${hex(value)}' USING utf8mb4)`;
    const result=await query(`SET SESSION sql_mode='STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION';
      UPDATE \`${table}\` SET \`${column}\`=${literal} WHERE ${match(primary,id)} AND ${match(column,old)} LIMIT 1;
      SELECT ROW_COUNT();`);
    if(result.trim()!=="1")throw Error("Wert unverändert, gekürzt oder inzwischen geändert. Tabelle neu laden.");
  }
  return {name,query,ready,remove,browse,edit,importFile,
    status,connect,control,setEventScheduler,destroy,backup,restore,merge,migrateSchema,user,
    async loadFile(file:string){
      await check("container");
      const child=spawn("docker",["exec","-i",name,"sh","-ec",`read -r MYSQL_PWD; export MYSQL_PWD; exec ${client} --binary-mode --local-infile=0 --default-character-set=utf8mb4 -u game -h 127.0.0.1 game`],
        {windowsHide:true,stdio:["pipe","ignore","pipe"],timeout:180000});
      let stderr="";
      child.stderr.on("data",(chunk:Buffer)=>{if(stderr.length<4096)stderr+=chunk.toString();});
      const done=once(child,"close");
      child.stdin.write(password+"\n");
      const [[code]]=await Promise.all([done,pipeline(createReadStream(file),child.stdin)]);
      if(code!==0){
        const reason=/ERROR[^\n]*/.exec(stderr)?.[0]?.slice(0,240)||stderr.trim().slice(-240);
        throw Error(`SQL-Datei konnte in der Testdatenbank nicht importiert werden${reason?`: ${reason}`:""}.`);
      }
    },
    async rotate(next:string){
      if(!/^[a-f0-9]{64}$/.test(next))throw Error("Ungültiger Datenbankschlüssel.");
      await query(engine==="mysql"?`ALTER USER USER() IDENTIFIED BY '${next}';`:`SET PASSWORD = PASSWORD('${next}');`);
    },
    async create({staging=false}:{staging?:boolean}={}){
      const created:("network"|"volume"|"container")[]=[];
      const tag=`${label}=${resource}`;
      try{
        await docker("network","create","--internal","--opt","com.docker.network.bridge.gateway_mode_ipv4=isolated","--label",tag,name);
        created.unshift("network");
        // docker volume create silently reuses existing volumes.
        if((await docker("volume","ls","-q")).split(/\r?\n/).includes(name))throw Error("Datenvolume existiert bereits.");
        await docker("volume","create","--label",tag,name);
        created.unshift("volume");
        await check("volume");
        await docker("create","--name",name,"--label",tag,"--network",name,"--network-alias","database",
          "--memory","1g","--cpus","1","--pids-limit","512","--log-driver","none",
          "--mount",`type=volume,source=${name},target=/var/lib/mysql`,
          "--tmpfs","/run/credentials:rw,noexec,nosuid,size=1m",
          "-e","MYSQL_DATABASE=game","-e","MYSQL_USER=game","-e","MYSQL_RANDOM_ROOT_PASSWORD=yes",
          "-e","MYSQL_ROOT_HOST=localhost","--entrypoint","sh",engines[engine],"-ec",
          `if [ ! -d /var/lib/mysql/mysql ]; then
            while [ ! -f /run/credentials/key ]; do sleep 1; done
            export MYSQL_PASSWORD="$(cat /run/credentials/key)"
            rm /run/credentials/key
          fi
          exec docker-entrypoint.sh ${engine==="mysql"?"mysqld":"mariadbd"} --log-bin-trust-function-creators=1${staging?" --event-scheduler=OFF":""}`);
        created.unshift("container");
        await docker("start",name);
        await input(["exec","-i",name,"sh","-ec","umask 077; cat >/run/credentials/tmp && mv /run/credentials/tmp /run/credentials/key"],password);
        await ready();
      }catch(error){
        for(const resource of created)await remove(resource);
        throw error;
      }
    }
  };
}
