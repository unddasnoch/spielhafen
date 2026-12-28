import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {setTimeout as delay} from "node:timers/promises";
import {z} from "zod";

export const engines={mariadb:"mariadb:11.4",mysql:"mysql:8.4"} as const;
export type Engine=keyof typeof engines;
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
export function database(owner:string,engine:Engine,password:string){
  z.uuid().parse(owner);
  z.enum(["mariadb","mysql"]).parse(engine);
  if(!/^[a-f0-9]{64}$/.test(password))throw Error("Ungültiger Datenbankschlüssel.");
  const name=`spielhafen-db-${owner}`,label="spielhafen.database.owner";
  const client=engine==="mysql"?"mysql":"mariadb";
  const dump=engine==="mysql"?"mysqldump":"mariadb-dump";
  async function check(type:"container"|"network"|"volume"){
    const field=type==="container"?"Config.Labels":"Labels";
    if(await docker(type,"inspect","--format",`{{index .${field} "${label}"}}`,name)!==owner)
      throw Error("Falscher Datenbank-Eigentümer.");
  }
  async function query(sql:string,backup=false){
    await check("container");
    const command=backup?`${dump} --single-transaction --no-tablespaces --hex-blob --skip-lock-tables`:
      `${client} --batch --skip-column-names --binary-mode`;
    return input(["exec","-i",name,"sh","-ec",
      `read -r MYSQL_PWD; export MYSQL_PWD; exec ${command} -u game -h 127.0.0.1 game`],password+"\n"+sql);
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
  return {name,query,ready,remove,
    async create(){
      const created:("network"|"volume"|"container")[]=[];
      const tag=`${label}=${owner}`;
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
    },
    async dump(){
      const sql=await query("",true);
      if(!sql.includes("Dump completed"))throw Error("SQL-Sicherung unvollständig.");
      return sql;
    }
  };
}
