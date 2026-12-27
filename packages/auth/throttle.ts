/**
 * Persistente Anmelde-Bremse: zählt Fehlversuche je Schlüssel (IP und Konto) in einem
 * gleitenden Fenster. Ab `THROTTLE_MAX_FAILURES` Fehlversuchen wird der Schlüssel mit
 * wachsender Wartezeit gesperrt (30 s bis 15 min). Ein erfolgreicher Login setzt den
 * Schlüssel zurück. Der Zustand ist JSON-serialisierbar und liegt in SQLite.
 */
export type ThrottleBucket={failures:number[];strikes:number;blockedUntil:number;updated:number};
export type ThrottleState=Record<string,ThrottleBucket>;

export const THROTTLE_WINDOW_MS=15*60_000;
export const THROTTLE_MAX_FAILURES=5;
export const THROTTLE_LOCK_SECONDS=[30,60,120,300,600,900];
export const THROTTLE_KEEP_MS=24*60*60_000;

/** Verbleibende Sperrzeit in Sekunden (0 = nicht gesperrt). */
export function blockedFor(state:ThrottleState,key:string,now=Date.now()){
  const bucket=state[key];
  if(!bucket||bucket.blockedUntil<=now)return 0;
  return Math.ceil((bucket.blockedUntil-now)/1000);
}
/** Entfernt alte Einträge, damit die Zustandsdatei nicht unbegrenzt wächst. */
export function pruneThrottle(state:ThrottleState,now=Date.now()){
  for(const [key,bucket] of Object.entries(state)){
    if(bucket.updated+THROTTLE_KEEP_MS<now||(!bucket.failures.length&&bucket.blockedUntil<=now&&bucket.strikes===0))delete state[key];
  }
  return state;
}
/**
 * Verbucht einen Fehlversuch. Beim Erreichen der Grenze beginnt die nächste Sperrstufe;
 * die Fehlversuche werden dann zurückgesetzt, damit nach Ablauf der Sperre nicht sofort
 * der nächste Fehlversuch wieder sperrt.
 */
export function recordFailure(state:ThrottleState,key:string,now=Date.now()){
  const bucket=state[key]??{failures:[],strikes:0,blockedUntil:0,updated:now};
  bucket.failures=bucket.failures.filter(t=>now-t<THROTTLE_WINDOW_MS);
  bucket.failures.push(now);
  bucket.updated=now;
  if(bucket.failures.length>=THROTTLE_MAX_FAILURES){
    const seconds=THROTTLE_LOCK_SECONDS[Math.min(bucket.strikes,THROTTLE_LOCK_SECONDS.length-1)];
    bucket.strikes+=1;
    bucket.blockedUntil=now+seconds*1000;
    bucket.failures=[];
  }
  state[key]=bucket;
  pruneThrottle(state,now);
  return bucket;
}
export function clearThrottle(state:ThrottleState,...keys:string[]){
  for(const key of keys)delete state[key];
}
