// Only a committed migration may redirect a server volume. The original
// Docker name is retained for rollback; backup and container names are not aliases.
const aliases=new Map<string,string>();
export function activeVolume(original:string){
  return aliases.get(original)??original;
}
export function selectVolume(original:string,next?:string){
  if(!next){aliases.delete(original);return;}
  if(!/^[a-z0-9-]+$/.test(original)||!next.startsWith(`${original}-pool-`)||
    !/^[a-f0-9]{32}$/.test(next.slice(original.length+6)))throw Error("Ungültige Speicherzuordnung.");
  aliases.set(original,next);
}
