import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {setTimeout as delay} from "node:timers/promises";
import {z} from "zod";
import {createReadStream,createWriteStream} from "node:fs";
import {mkdir,rm} from "node:fs/promises";
import {join} from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {pipeline} from "node:stream/promises";
import {once} from "node:events";

export const engines={mariadb:"mariadb:11.4",mysql:"mysql:8.4"} as const;
export type Engine=keyof typeof engines;
export type SqlBackup={id:string;engine:Engine;hash:string;at:number};
export function sqlFile(data:string,owner:string,id:string){
  return join(data,"sql",z.uuid().parse(owner),z.uuid().parse(id)+".sql");
}
async function checksum(file:string){
  const hash=createHash("sha256");
  for await(const chunk of createReadStream(file))hash.update(chunk);
  return hash.digest("hex");
}
const exec=promisify(execFile);
async function docker(...args:string[]){
  return (await exec("docker",args,{windowsHide:true,timeout:180000})).stdout.trim();
}
// Secrets and SQL never go through the command line or Docker's container config.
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
  async function query(sql:string){
    await check("container");
    const command=`${client} --batch --skip-column-names --binary-mode`;
    return input(["exec","-i",name,"sh","-ec",
      `read -r MYSQL_PWD; export MYSQL_PWD; exec ${command} -u game -h 127.0.0.1 game`],password+"\n"+sql);
  }
  async function transfer(file:string,restore:boolean){
    await check("container");
    const command=restore?`${client} --binary-mode -u game -h 127.0.0.1`:
      `${dump} -u game -h 127.0.0.1 --single-transaction --no-tablespaces --hex-blob --skip-lock-tables --add-drop-database --databases game`;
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
    const size=available?Number(await query("SELECT COALESCE(SUM(data_length+index_length),0) FROM information_schema.tables WHERE table_schema='game';")):null;
    return {engine,running,available,size};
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
  return {name,query,ready,remove,
    status,connect,control,destroy,backup,restore,
    async browse(table?:string,offset=0){
      const tables=(await query("SELECT TABLE_NAME FROM information_schema.tables WHERE table_schema='game' AND table_type='BASE TABLE' ORDER BY table_name LIMIT 1000;"))
        .split(/\r?\n/).filter(s=>/^[a-zA-Z0-9_$-]{1,64}$/.test(s));
      if(!table)return {tables};
      if(!tables.includes(table))throw Error("Tabelle nicht gefunden.");
      z.int().min(0).max(1000000).parse(offset);
      const columns=(await query(`SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema='game' AND table_name='${table}' ORDER BY ordinal_position LIMIT 50;`))
        .split(/\r?\n/).filter(s=>/^[a-zA-Z0-9_$-]{1,64}$/.test(s));
      if(!columns.length)throw Error("Keine unterstützten Spalten.");
      const fields=columns.map(c=>`IFNULL(HEX(LEFT(CAST(\`${c}\` AS CHAR CHARACTER SET utf8mb4),256)),'-')`).join(",");
      const result=await query(`SELECT ${fields} FROM \`${table}\` LIMIT 26 OFFSET ${offset};`);
      const rows=result?result.replace(/\r?\n$/,"").split(/\r?\n/).map(line=>line.split("\t").map(cell=>cell==="-"?null:Buffer.from(cell,"hex").toString("utf8"))):[];
      return {tables,table,columns,rows:rows.slice(0,25),offset,more:rows.length>25};
    },
    async rotate(next:string){
      if(!/^[a-f0-9]{64}$/.test(next))throw Error("Ungültiger Datenbankschlüssel.");
      await query(engine==="mysql"?`ALTER USER USER() IDENTIFIED BY '${next}';`:`SET PASSWORD = PASSWORD('${next}');`);
    },
    async create(){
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
          exec docker-entrypoint.sh ${engine==="mysql"?"mysqld":"mariadbd"}`);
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
