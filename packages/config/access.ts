export function privileged(key:string){
  return /admin|rcon|name=friend/i.test(key)||key==="ServerDescription_Persistent.InviteCode";
}
export function validateGameAccess(kind:string,key:string,value:string){
  if(kind==="windrose"&&key==="ServerDescription_Persistent.InviteCode"&&!/^[a-zA-Z0-9]{6,32}$/.test(value))
    throw Error("Einladungscode: 6–32 Buchstaben oder Ziffern eingeben.");
  if(!value.trim()||/^change-me(?:-admin|-rcon)?$/i.test(value))throw Error("Eigenes Passwort statt Platzhalter eingeben.");
  if((key==="JoinPassword"||kind==="openmp")&&!/^[a-zA-Z0-9_.@!-]{1,32}$/.test(value))
    throw Error("Beitrittspasswort: 1–32 Zeichen, Buchstaben, Zahlen oder _.@!-");
  if(kind==="valheim"&&key==="password"&&value.length<5)
    throw Error("Valheim benötigt ein eigenes Passwort mit mindestens fünf Zeichen.");
}
