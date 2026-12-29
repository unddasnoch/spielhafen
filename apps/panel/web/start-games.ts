export type StartGame={id:string;title:string;image:string};

/** Alle Spiele aus dem Katalog mit eigenem Banner/Cover für den zufälligen Startseiten-Hintergrund. */
export const START_GAMES:StartGame[]=[
  {id:"vanilla",title:"Minecraft Java",image:"minecraft-java"},
  {id:"openmp",title:"open.mp",image:"openmp-game"},
  {id:"gtav",title:"GTA V",image:"gtav"},
  {id:"bf3",title:"Battlefield 3 · Venice Unleashed",image:"bf3"},
  {id:"call-of-duty",title:"Call of Duty",image:"call-of-duty"},
  {id:"satisfactory",title:"Satisfactory",image:"satisfactory"},
  {id:"terraria",title:"Terraria",image:"terraria"},
  {id:"terraria-tmodloader",title:"Terraria tModLoader",image:"terraria-tmodloader"},
  {id:"terraria-tshock",title:"Terraria TShock",image:"terraria-tshock"},
  {id:"csgo",title:"Counter-Strike: Global Offensive (Legacy)",image:"csgo"},
  {id:"enshrouded",title:"Enshrouded",image:"enshrouded"},
  {id:"cs2",title:"Counter-Strike 2",image:"cs2"},
  {id:"palworld",title:"Palworld",image:"palworld"},
  {id:"valheim",title:"Valheim",image:"valheim"},
  {id:"project-zomboid",title:"Project Zomboid",image:"project-zomboid"},
  {id:"7-days-to-die",title:"7 Days to Die",image:"7-days-to-die"},
  {id:"unturned",title:"Unturned",image:"unturned"},
  {id:"core-keeper",title:"Core Keeper",image:"core-keeper"},
  {id:"soulmask",title:"Soulmask",image:"soulmask"},
  {id:"rust",title:"Rust",image:"rust"},
  {id:"ark-survival-evolved",title:"ARK: Survival Evolved",image:"ark-survival-evolved"},
  {id:"conan-exiles",title:"Conan Exiles",image:"conan-exiles"},
  {id:"arma-reforger",title:"Arma Reforger",image:"arma-reforger"},
  {id:"minecraft-bedrock",title:"Minecraft Bedrock",image:"minecraft-bedrock"},
  {id:"factorio",title:"Factorio",image:"factorio"},
  {id:"windrose",title:"Windrose",image:"windrose"},
  {id:"v-rising",title:"V Rising",image:"v-rising"},
  {id:"sons-of-the-forest",title:"Sons of the Forest",image:"sons-of-the-forest"},
  {id:"garrys-mod",title:"Garry's Mod",image:"garrys-mod"},
  {id:"tf2",title:"Team Fortress 2",image:"tf2"},
  {id:"dune-awakening",title:"Dune: Awakening",image:"dune-awakening"},
  {id:"dont-starve-together",title:"Don't Starve Together",image:"dont-starve-together"},
  {id:"hytale",title:"Hytale",image:"hytale"},
  {id:"ark-survival-ascended",title:"ARK: Survival Ascended",image:"ark-survival-ascended"},
  {id:"space-engineers",title:"Space Engineers",image:"space-engineers"},
  {id:"dayz",title:"DayZ",image:"dayz"},
  {id:"arma-3",title:"Arma 3",image:"arma-3"}
];

const STORAGE_KEY="spielhafen.startGame";
let current:StartGame|undefined;

/** Wählt ein zufälliges Spiel; das zuletzt gezeigte wird ausgelassen, solange Alternativen existieren. */
export function pickStartGame(random:()=>number=Math.random,last?:string|null):StartGame{
  const pool=last?START_GAMES.filter(game=>game.image!==last):START_GAMES;
  const choices=pool.length?pool:START_GAMES;
  const value=random();
  const index=Math.min(choices.length-1,Math.max(0,Math.floor((Number.isFinite(value)?value:0)*choices.length)));
  return choices[index];
}

/** Liefert pro Panel-Start (Seitenaufruf) ein neues Spiel und merkt sich das zuletzt gezeigte. */
export function startHeroGame():StartGame{
  if(current)return current;
  let last:string|null=null;
  try{last=localStorage.getItem(STORAGE_KEY);}catch{}
  current=pickStartGame(Math.random,last);
  try{localStorage.setItem(STORAGE_KEY,current.image);}catch{}
  return current;
}
