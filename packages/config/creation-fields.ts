// Shared by the 1.x creation flow and the 2.x catalogue.
export function importantOption(key:string){
  return /^(name|sessionname|server[-_]?name|(?:sv_)?hostname|worldname|level-name|cluster|spieler|slotcount|max[-_]?players(?:total)?|maxnumberplayers|maxconnectedusers|servermaxplayercount|maxplayercount|serverplayermaxnum|sv_maxclients|white-list|enforce-whitelist|allow-list|publicname)$/i.test(key.split(".").at(-1)!);
}
