export type UpdateCheck={available:boolean|null;current:string;latest?:string;canUpdate?:boolean;detail?:string;error?:string};
export type StoredUpdateCheck=UpdateCheck&{at:number};

/** Vergleicht versionsartige Zeichenketten numerisch (z. B. 1.26.71.1 < 1.27.0.22, Build 999 < Build 1000). */
export function compareVersions(a:string,b:string){
  const parse=(value:string)=>value.replace(/^v/i,"").split(/[^0-9]+/).filter(Boolean).map(Number);
  const left=parse(a),right=parse(b),length=Math.max(left.length,right.length);
  for(let index=0;index<length;index++){
    const x=left[index]??0,y=right[index]??0;
    if(x!==y)return x<y?-1:1;
  }
  return 0;
}
