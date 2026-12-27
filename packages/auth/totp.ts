import {createHash,createHmac,randomBytes,timingSafeEqual} from "node:crypto";

/** RFC 6238 (TOTP) und RFC 4226 (HOTP) mit den Standardparametern gängiger Authenticator-Apps. */
export const TOTP_STEP_SECONDS=30;
export const TOTP_DIGITS=6;
const BASE32="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
// Ohne 0/O und 1/I, damit Wiederherstellungscodes beim Abschreiben nicht verwechselt werden.
const RECOVERY_ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const RECOVERY_CODE_COUNT=10;

export function base32Encode(bytes:Uint8Array){
  let bits=0,value=0,out="";
  for(const byte of bytes){
    value=(value<<8)|byte;
    bits+=8;
    while(bits>=5){out+=BASE32[(value>>>(bits-5))&31];bits-=5;}
  }
  if(bits>0)out+=BASE32[(value<<(5-bits))&31];
  return out;
}
export function base32Decode(text:string){
  const clean=text.toUpperCase().replace(/[\s-]/g,"").replace(/=+$/,"");
  let bits=0,value=0;
  const out:number[]=[];
  for(const char of clean){
    const index=BASE32.indexOf(char);
    if(index<0)throw Error("Ungültiger Base32-Schlüssel.");
    value=((value<<5)|index)&0xffff;
    bits+=5;
    if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8;}
  }
  return Buffer.from(out);
}
/** 160-Bit-Schlüssel (20 Byte) als Base32 – kompatibel mit allen gängigen Authenticator-Apps. */
export function generateTotpSecret(){return base32Encode(randomBytes(20));}

export function hotp(secret:Buffer|string,counter:number,digits=TOTP_DIGITS){
  if(!Number.isInteger(counter)||counter<0)throw Error("Ungültiger Zähler.");
  const key=typeof secret==="string"?base32Decode(secret):secret;
  const message=Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest=createHmac("sha1",key).update(message).digest();
  const offset=digest[digest.length-1]&0x0f;
  const binary=((digest[offset]&0x7f)<<24)|(digest[offset+1]<<16)|(digest[offset+2]<<8)|digest[offset+3];
  return String(binary%(10**digits)).padStart(digits,"0");
}
export function totpStep(timeMs=Date.now(),stepSeconds=TOTP_STEP_SECONDS){
  return Math.floor(timeMs/1000/stepSeconds);
}
export function totpCode(secret:string,timeMs=Date.now(),stepSeconds=TOTP_STEP_SECONDS,digits=TOTP_DIGITS){
  return hotp(secret,totpStep(timeMs,stepSeconds),digits);
}
export type TotpVerification={ok:boolean;step?:number;replay?:boolean};
/**
 * Prüft einen 6-stelligen TOTP-Code im Fenster ±`window` Schritte um die aktuelle Zeit.
 * Mit `lastStep` wird verhindert, dass ein bereits verwendeter Code erneut gültig ist.
 */
export function verifyTotp(secret:string,code:string,options:{timeMs?:number;window?:number;lastStep?:number|null;stepSeconds?:number;digits?:number}={}):TotpVerification{
  const digits=options.digits??TOTP_DIGITS;
  const clean=String(code??"").trim();
  if(!new RegExp(`^\\d{${digits}}$`).test(clean))return {ok:false};
  const stepSeconds=options.stepSeconds??TOTP_STEP_SECONDS;
  const window=Math.max(0,Math.min(10,options.window??1));
  const nowStep=totpStep(options.timeMs??Date.now(),stepSeconds);
  const supplied=Buffer.from(clean,"utf8");
  let matched:number|undefined;
  for(let delta=-window;delta<=window;delta++){
    const step=nowStep+delta;
    if(step<0)continue;
    const candidate=Buffer.from(hotp(secret,step,digits),"utf8");
    if(candidate.length===supplied.length&&timingSafeEqual(candidate,supplied)){matched=step;break;}
  }
  if(matched===undefined)return {ok:false};
  if(options.lastStep!==undefined&&options.lastStep!==null&&matched<=options.lastStep)return {ok:false,replay:true};
  return {ok:true,step:matched};
}

/** Zehn lesbare Codes im Format XXXXX-XXXXX (32er-Alphabet, 50 Bit Zufall). */
export function generateRecoveryCodes(count=RECOVERY_CODE_COUNT){
  const codes:string[]=[];
  for(let i=0;i<count;i++){
    let raw="";
    for(const byte of randomBytes(10))raw+=RECOVERY_ALPHABET[byte&31];
    codes.push(`${raw.slice(0,5)}-${raw.slice(5)}`);
  }
  return codes;
}
export function normalizeRecoveryCode(input:string){
  return String(input??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
}
/** Wiederherstellungscodes haben 50 Bit Zufall und werden nur als Hash gespeichert. */
export function recoveryCodeHash(code:string){
  return createHash("sha256").update("spielhafen-recovery:"+normalizeRecoveryCode(code)).digest("hex");
}
export function otpauthUrl(secret:string,account="admin",issuer="Spielhafen"){
  const label=`${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const params=new URLSearchParams({
    secret,issuer,algorithm:"SHA1",digits:String(TOTP_DIGITS),period:String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
/** Gruppiert das Base32-Geheimnis in Viererblöcke, wie es Authenticator-Apps anzeigen. */
export function formatSecret(secret:string){
  return secret.replace(/(.{4})(?=.)/g,"$1 ");
}
