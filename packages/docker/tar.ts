import {gzipSync} from "node:zlib";

function octal(value:number,length:number){
  return value.toString(8).padStart(length-1,"0")+"\0";
}
function splitPath(path:string){
  if(Buffer.byteLength(path)<=100)return {name:path,prefix:""};
  let index=path.length;
  while(index>0){
    index=path.lastIndexOf("/",index-1);
    if(index<=0)break;
    const prefix=path.slice(0,index),name=path.slice(index+1);
    if(Buffer.byteLength(name)<=100&&Buffer.byteLength(prefix)<=155)return {name,prefix};
  }
  throw Error("Pfad im Archiv ist zu lang.");
}
function header(name:string,prefix:string,size:number,mode:number,mtime:number){
  const block=Buffer.alloc(512);
  block.write(name,0,100,"utf8");
  block.write(octal(mode,8),100,"ascii");
  block.write(octal(0,8),108,"ascii");
  block.write(octal(0,8),116,"ascii");
  block.write(octal(size,12),124,"ascii");
  block.write(octal(mtime,12),136,"ascii");
  block.fill(0x20,148,156);
  block.write("0",156,"ascii");
  block.write("ustar\0",257,"ascii");
  block.write("00",263,"ascii");
  block.write("game",265,"ascii");
  block.write("game",297,"ascii");
  block.write(octal(0,8),329,"ascii");
  block.write(octal(0,8),337,"ascii");
  block.write(prefix,345,155,"utf8");
  let sum=0;
  for(const byte of block)sum+=byte;
  block.write(sum.toString(8).padStart(6,"0")+"\0 ",148,"ascii");
  return block;
}
/** Erzeugt ein gzip-komprimiertes USTAR-Archiv aus regulären Dateien (nur Dateien, keine Symlinks). */
export function buildTarGz(files:{path:string;data:Buffer;private?:boolean}[],mtime=Math.floor(Date.now()/1000)){
  const chunks:Buffer[]=[],seen=new Set<string>();
  for(const file of files){
    const path=file.path.replace(/\\/g,"/");
    if(!path||path.startsWith("/")||path.includes("\0")||path.split("/").some(part=>!part||part==="."||part===".."))
      throw Error("Ungültiger Pfad im Archiv.");
    if(seen.has(path.toLowerCase()))throw Error("Doppelter Pfad im Archiv.");
    seen.add(path.toLowerCase());
    const {name,prefix}=splitPath(path);
    chunks.push(header(name,prefix,file.data.length,file.private?0o600:0o644,mtime),file.data);
    const rest=file.data.length%512;
    if(rest)chunks.push(Buffer.alloc(512-rest));
  }
  chunks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(chunks),{level:6});
}
