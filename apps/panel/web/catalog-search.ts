const aliases:Record<string,string[]>={
  vanilla:["mc","mc java","paper","papermc","forge","fabric","neoforge","plugins","mods"],
  "minecraft-bedrock":["mc","mc bedrock","mcpe"],
  gtav:["gta 5","grand theft auto v","grand theft auto 5","fxserver","fivem"],
  openmp:["sa mp","gta sa","grand theft auto san andreas"],
  "call-of-duty":["cod","cod1","cod2","cod4","modern warfare","united offensive","world at war","waw","black ops 3","black ops iii","bo3"],
  "7-days-to-die":["7dtd"],"project-zomboid":["pz"],"garrys-mod":["gmod"],
  "ark-survival-evolved":["ase"],"ark-survival-ascended":["asa"],
  "sons-of-the-forest":["sotf"],"dont-starve-together":["dst"]
};
const clean=(text:string)=>text.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim();
const compact=(text:string)=>text.replaceAll(" ","");

// Eine Einfügung, Löschung, Ersetzung oder Vertauschung benachbarter Buchstaben.
function near(a:string,b:string){
  if(a.length<5||Math.abs(a.length-b.length)>1)return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
  return a.slice(i+1)===b.slice(i+1)||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}

export function catalogIndex<T extends {id:string;title:string;description:string}>(games:T[]){
  const index=games.map(game=>{
    const names=[game.title,game.id,...aliases[game.id]??[]].map(clean);
    const keys=names.map(compact);
    const words=names.join(" ").split(" ");
    const terms=[...words,...clean(game.description).split(" ")];
    return {game,keys,words,terms};
  });
  return (query:string)=>{
    const q=clean(query),key=compact(q),terms=q.split(" ");
    if(!key)return games;
    return index.map(({game,keys,words,terms:available})=>{
      const score=keys.includes(key)?0:keys[0].startsWith(key)?1:keys.some(k=>k.startsWith(key))?1.5:
        keys.some(k=>k.includes(key))?2:
        terms.every(t=>available.some(w=>w.startsWith(t)))?3:
        [...keys,...words].some(w=>near(key,w))?4:5;
      return {game,score};
    }).filter(x=>x.score<5).sort((a,b)=>a.score-b.score).map(x=>x.game);
  };
}
