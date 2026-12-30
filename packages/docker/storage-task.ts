import {spawn} from "node:child_process";
import {poolPath} from "./storage-pool.ts";

// Only the built-in Node snippets from mods.ts and paper.ts are accepted by
// callers. Uploaded data travels over stdin, never as source or shell input.
const files=String.raw`
const panelFS=(()=>{
  const native=require("node:fs"),path=require("node:path"),base=process.cwd();
  function local(file){
    if(file===0)return file;
    if(typeof file!=="string"||!/^\/(data|game)(\/|$)/.test(file))throw Error("Pfad gesperrt.");
    const parts=file.split("/").slice(2);
    let dest=base;
    for(const part of parts){
      if(!part)continue;
      if(part==="."||part===".."||/[\\:\x00-\x1f]/.test(part)||/[. ]$/.test(part)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part))
        throw Error("Pfad gesperrt.");
      dest=path.join(dest,part);
      const st=native.lstatSync(dest,{throwIfNoEntry:false});
      if(st&&(st.isSymbolicLink()||!st.isDirectory()&&(!st.isFile()||st.nlink!==1)))throw Error("Dateityp gesperrt.");
    }
    return dest;
  }
  const fs={constants:native.constants,readSync:native.readSync,closeSync:native.closeSync,fstatSync:native.fstatSync};
  for(const key of ["existsSync","lstatSync","mkdirSync","openSync","readdirSync","readFileSync","rmSync","statSync","unlinkSync","writeFileSync"]){
    fs[key]=(p,...args)=>{
      if(typeof p==="number"&&key==="readFileSync")return native.readFileSync(p,...args);
      const file=local(p);
      if(file===base&&key==="rmSync")throw Error("Speicherwurzel geschützt.");
      return native[key](file,...args);
    };
  }
  fs.renameSync=(a,b)=>native.renameSync(local(a),local(b));
  return fs;
})();
`;

export async function storageTask(volume:string,source:string,args:string[],input?:Buffer|string){
  const root=await poolPath(volume);
  if(!root)return;
  if(root.includes("*"))throw Error("Ungültiges Speicherziel.");
  const body=source.replaceAll(/require\("(?:node:)?fs"\)/g,"panelFS")
    .replaceAll('require("node:path")','require("node:path").posix');
  const options=["--permission",`--allow-fs-read=${root}`,"--max-old-space-size=384"];
  if(input!==undefined)options.push(`--allow-fs-write=${root}`);
  return new Promise<string>((resolve,reject)=>{
    const child=spawn(process.execPath,[...options,"-e",files+body,"--",...args],{
      cwd:root,windowsHide:true,timeout:120000,env:{SystemRoot:process.env.SystemRoot},
      stdio:["pipe","pipe","ignore"]
    });
    const chunks:Buffer[]=[];
    let bytes=0;
    child.stdout.on("data",(chunk:Buffer)=>{
      bytes+=chunk.length;
      if(bytes>33554432)child.kill();
      else chunks.push(chunk);
    });
    child.on("error",()=>reject(Error("Dateiaktion konnte nicht gestartet werden.")));
    child.on("close",code=>{
      if(code===0&&bytes<=33554432)resolve(Buffer.concat(chunks).toString().trim());
      else reject(Error("Dateiaktion fehlgeschlagen. Berechtigungen, Dateityp und aktuellen Stand prüfen."));
    });
    child.stdin.on("error",()=>{});
    child.stdin.end(input);
  });
}
