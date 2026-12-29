// Spiele mit JVM-Heap. Der Heap wird in MiB gewählt; Docker-RAM folgt automatisch als Heap + 1024 MiB.
export const JAVA_GAMES={
  minecraft:{defaultMiB:2048},
  hytale:{defaultMiB:6144},
  "project-zomboid":{defaultMiB:6144}
} as const;
export type JavaGame=keyof typeof JAVA_GAMES;
export const MIN_JAVA_HEAP_MIB=1024,MAX_JAVA_HEAP_MIB=65536;
export function isJavaGame(kind:string):kind is JavaGame{
  return Object.hasOwn(JAVA_GAMES,kind);
}
export function javaHeapDefault(kind:string){
  return JAVA_GAMES[kind as JavaGame]?.defaultMiB??MIN_JAVA_HEAP_MIB;
}
export function parseJavaHeap(kind:string,value:unknown,fallback?:number){
  const raw=value===undefined?(fallback??javaHeapDefault(kind)):value;
  const heap=Number(raw);
  if(!Number.isInteger(heap)||heap<MIN_JAVA_HEAP_MIB||heap>MAX_JAVA_HEAP_MIB)
    throw Error(`Arbeitsspeicher muss zwischen ${MIN_JAVA_HEAP_MIB/1024} und ${MAX_JAVA_HEAP_MIB/1024} GiB liegen.`);
  return heap;
}