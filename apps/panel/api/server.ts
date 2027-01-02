import {creationChanges} from "../../../packages/config/creation.ts";
import {parseDraft,readStoredDraft} from "../../../packages/config/creation-draft.ts";
import {privileged,validateGameAccess} from "../../../packages/config/access.ts";
import Fastify,{type FastifyReply,type FastifyRequest} from "fastify";
import type {Transfer} from "../../../packages/docker/progress.ts";
import {agreements,changeWorldExposure,changeWorldPort,createWorld,discardWorld,updateWorld,worldControl,worldDisplay,worldStatus,type World} from "../../../packages/docker/enshrouded.ts";
import cookie from "@fastify/cookie";
import { DatabaseSync } from "node:sqlite";
import {agentInstaller} from "../../../packages/system/agent-install.ts";
import {worldFile,checkWorld,worldHash,worldLimit,publishWorld,claimWorld,discardWorld as discardTransfer} from "../../../packages/docker/world-transfer.ts";
import {consoleAction,nodeCommands,remoteLog} from "../../../packages/system/node-console.ts";
import {documentChoices,documentFrame,documentText,prepareDocument,writeDocument,type SharedDocument} from "../../../packages/system/node-file.ts";
import { argon2Sync, createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { chmodSync, lstatSync, createReadStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import {networkInterfaces, totalmem, freemem, availableParallelism} from "node:os";
import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {lookup} from "node:dns/promises";
import {isIP} from "node:net";
import {join} from "node:path";
import { z } from "zod";
import { parseTemplate } from "../../../packages/templates/index.ts";
import { paperArgs } from "../../../packages/templates/paper.ts";
import {revision, sha, termsUrl, type Release } from "../../../packages/sources/paper.ts";
import {kindSchema,profiles,resolveRelease,versionList} from "../../../packages/sources/minecraft.ts";
import { capacity,command,compare,control,createInstanceContainer,discardInstance,files,inspect,install,portFor,reconfigure,retire,state,statusPing,telemetry,playerList,restoreComments,updateInstance,type Instance } from "../../../packages/docker/paper.ts";
import {fields} from "../../../packages/config/properties.ts";
import {initialProperties,properties} from "../../../packages/config/properties.ts";
import {initializeProperties} from "../../../packages/docker/paper.ts";
import {terrariaOverview} from "../../../packages/docker/terraria.ts";
import {ompInfo} from "../../../packages/docker/openmp.ts";
import {mergeConfig} from "../../../packages/config/merge.ts";
import {cloneBackup,dropBackup,generateDefaults,rollback,snapshot as snapshotFiles,type Backup} from "../../../packages/docker/paper.ts";
import {consoleLine,consoleOutput,sendConsole} from "../../../packages/docker/paper.ts";
import {Vault,keyPath,kinds} from "../../../packages/secrets/vault.ts";
import {database,sqlFile,sqlUser,sqlRole,type Engine,type SqlBackup} from "../../../packages/docker/database.ts";
import {inspectExtension,type ExtensionKind} from "../../../packages/docker/extensions.ts";
import {fivemResources,addFivemResources,fivemExtensionMeta,saveFivemExtensionMeta,rustPluginInventory,addRustPlugins,cs2PluginInventory,addCs2Plugins,tshockPluginInventory,addTShockPlugins} from "../../../packages/docker/mods.ts";
import {fivemLibrary,fetchLibraryRelease,downloadLibraryRelease,libraryItem,resolveLibraryDependencies} from "../../../packages/docker/extension-library.ts";
import {formatSecret,generateRecoveryCodes,generateTotpSecret,otpauthUrl,recoveryCodeHash,verifyTotp} from "../../../packages/auth/totp.ts";
import {blockedFor,clearThrottle,recordFailure,type ThrottleState} from "../../../packages/auth/throttle.ts";
import {readPlan,planPorts,type StoredPlan} from "../../../packages/templates/blueprint.ts";
import {isKit,kitIds,kitImport,kitSettings} from "../../../packages/docker/kit-install.ts";
import {choice,packVersions,plan,ManualArchive} from "../../../packages/sources/packs.ts";
import {localPlan} from "../../../packages/sources/local-pack.ts";
import {applyOverlayZip,applyPack,minecraftModContext,mods,packContainer,packSpace,removeMod,removeOverlay,toggleMod} from "../../../packages/docker/paper.ts";
import {modsAdd,modsAddId,modsOverview,modsRemove,modsSupported,modsToggle,type ModEntry,type ModsOverview} from "../../../packages/docker/mods.ts";
import {fetchCurseForgeMods,fetchSteamWorkshopDetails,type ModMetadata} from "../../../packages/sources/mod-metadata.ts";
import {downloadModrinthFile,planModrinthInstall,searchModrinthMods} from "../../../packages/sources/modrinth-mods.ts";
import {changeOmpExposure,changeOmpPort,changeOmpRconPassword,configureOmp,configureOmpPackage,discardOmp,installOmp,ompControl,ompPing,ompRunning,ompVersion,validateOmpRconPassword,type Omp,type OmpStart} from "../../../packages/docker/openmp.ts";
import {exposureSchema,gameHostIp,isWildcardBind,managementPort,parseDockerPortOutput,portFree,privateIp,type Exposure} from "../../../packages/docker/network.ts";
import {playitData,playitAddresses,claimStatus,exchangeClaim,publishGame} from "../../../packages/setup/playit.ts";
import {cancellableInstall,cancelInstall,installCancelable,installCancelling,InstallCancelled,installSignal} from "../../../packages/docker/cancellation.ts";
import {firstStart} from "../../../packages/docker/first-start.ts";
import {changeFivemPort,fivemAgreements,fivemControl,fivemInspect,fivemPreflight,fivemState,installFivem,type Edition,type FiveM} from "../../../packages/docker/fivem.ts";
import {createManagedBackup,deleteManagedBackup,exportManagedBackup,MANAGED_KINDS,managedConfigSpecs,managedFile,managedFiles,managedLogs,managedLogFiles,managedLogFile,managedResourceUsage,managedRunningState,managedVolume,readManagedConfig,replaceVolume,restoreManagedBackup,writeManagedConfig,writeManagedFile,type ManagedBackup,type ManagedKind,type ManagedServer} from "../../../packages/docker/management.ts";
import {changeGameExposure,changeGamePort,createGame,discardGame,GAME_IDS,gameAgreements,gameControl,gameDisplay,gameStatus,isGameId,templateForGame,updateGame,type GameId,type GameWorld} from "../../../packages/docker/steam-games.ts";
import {TERRARIA_IMAGE,TMODLOADER_IMAGE,changeTerrariaExposure,changeTerrariaPort,createTerraria,discardTerraria,terrariaControl,terrariaDisplay,terrariaEditionLabel,terrariaImage,terrariaStatus,terrariaTemplate,terrariaUpdate,type TerrariaEdition,type TerrariaWorld} from "../../../packages/docker/terraria.ts";
import {VENICE_IMAGE,changeVeniceExposure,changeVenicePort,createVenice,discardVenice,listHostFolders,validateBf3Folder,veniceAgreements,veniceControl,veniceDisplay,veniceState,veniceStatus,veniceTemplate,type VeniceWorld} from "../../../packages/docker/venice.ts";
import {cleanupDocker,removeImageIfUnused} from "../../../packages/docker/cleanup.ts";
import {DIRECT_GAMES,directAdapter,isDirectGameId,type DirectGameId} from "../../../packages/docker/direct-games.ts";
import type {DirectTerm,DirectVersion,DirectWorld} from "../../../packages/docker/direct.ts";
import {consoleSupport,listManagedPlayers,manageManagedPlayer,sendManagedCommand} from "../../../packages/docker/console.ts";
import {MAX_TASK_LABEL,MAX_TASK_STEPS,MAX_STEP_WAIT_SECONDS,isTaskDue,nextOccurrence,normalizeTaskSteps,validateTaskSchedule,validateTaskShape,type ScheduledTask,type TaskSchedule,type TaskStep} from "../../../packages/docker/schedule.ts";
import {terrariaUpdateBatch,fetchSteamBuilds,formatSteamCheck,planMinecraftUpdate,readSteamBuilds,steamInfo,unsupportedUpdate} from "../../../packages/docker/updates.ts";
import type {StoredUpdateCheck,UpdateCheck} from "../../../packages/docker/versions.ts";
import {parseChangelog} from "../../../packages/changelog.ts";
import {parseResourceLimits,recommendedResources,reconcileJavaResourceSettings,recreateContainerWithLimits,setContainerRestartPolicy,type ResourceLimits,type ResourceSettings} from "../../../packages/docker/resources.ts";
import {isJavaGame,javaHeapDefault,parseJavaHeap,MIN_JAVA_HEAP_MIB,MAX_JAVA_HEAP_MIB} from "../../../packages/templates/java-games.ts";
import {allowedHosts,classifyIpv4,evaluateChecks,isAllowedHost,isVpsPath,normalizeHost,panelUrls,recommendPath,setupFileContent,type AccessMode,type CheckInput,type DomainCheck,type PublicIpInfo,type SetupPath,type SetupProfile,type SetupProfileDetails,type VpnProvider,type VpsCheck} from "../../../packages/setup/index.ts";
import {buildTunnelBundles,checkTunnelPlan,makeTunnelIdentity,usableGamePort,VPS_CONTROL_PORT} from "../../../packages/setup/vps-tunnel.ts";
import {HostMetrics} from "../../../packages/system/metrics.ts";
import {hostResources} from "../../../packages/system/host.ts";
import {ContainerNetworkTracker} from "../../../packages/system/network-usage.ts";
import {buildCandidatePorts,checkPorts,rangeMessage,type PortCheckResult,type ReservedPort} from "../../../packages/system/port-check.ts";

const gameBrands:Record<string,string>={
  ...Object.fromEntries(kitIds.map(id=>[id,id])),
  palworld:"palworld",valheim:"valheim",satisfactory:"satisfactory","project-zomboid":"project-zomboid",
  "seven-days-to-die":"7-days-to-die",unturned:"unturned","core-keeper":"core-keeper",soulmask:"soulmask",
  rust:"rust","ark-se":"ark-survival-evolved","conan-exiles":"conan-exiles","arma-reforger":"arma-reforger","csgo-legacy":"csgo",
  "v-rising":"v-rising","sons-of-the-forest":"sons-of-the-forest"
};
const minecraftBrandKinds=new Set(["paper","purpur","vanilla","fabric","quilt","forge","neoforge"]);
const template = parseTemplate(readFileSync("templates/paper.yaml","utf8"));
const data = process.env.PANEL_DATA || "data";
const gameWorker=process.argv[2]==="--game-worker";
mkdirSync(data,{recursive:true,mode:0o700});
const db = new DatabaseSync(`${data}/panel.db`);
db.exec("CREATE TABLE IF NOT EXISTS local_import(id INTEGER PRIMARY KEY,bytes BLOB NOT NULL)");
import {HytaleAuth} from "../../../packages/secrets/hytale.ts";
import {storageChecks,writable} from "../../../packages/setup/storage.ts";
import {resolve as absolutePath} from "node:path";
const vault=new Vault(db,keyPath(data));
const hytale=new HytaleAuth(db,vault);
db.exec(`CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS consents(user TEXT, url TEXT, revision TEXT, at TEXT)`);
function get<T>(key:string): T | null {
  const row = db.prepare("SELECT v FROM settings WHERE k=?").get(key);
  return row ? JSON.parse(String(row.v)) : null;
}
function set(key:string,value:unknown) {
  db.prepare("INSERT OR REPLACE INTO settings VALUES(?,?)").run(key,JSON.stringify(value));
}
const token = () => randomBytes(24).toString("hex");
import {migrationPlan,moveStorage,revertStorage,type Move} from "../../../packages/docker/migration.ts";
import {originalVolume,readGameCredential} from "../../../packages/docker/management.ts";
import {selectVolume} from "../../../packages/docker/volume-names.ts";
const moveKey=(kind:string,owner:string)=>`storageMove:${kind}:${owner}`;
for(const row of db.prepare("SELECT k,v FROM settings WHERE k LIKE 'storageMove:%'").all()){
  const [,kind,owner]=String(row.k).split(":");
  const m:Move=JSON.parse(String(row.v));
  if(m.phase==="review"||m.phase==="confirmed")selectVolume(originalVolume(kind as ManagedKind,owner).volume,m.destination);
}
let moving=false;
const pendingMove=(kind:string,owner:string)=>["review","copying","staged"].includes(get<Move>(moveKey(kind,owner))?.phase??"");
const writers=new WeakSet<object>();
let writerCount=0;
/** Einrichtungscode-Lebensdauer; per Umgebungsvariable justierbar (nur für Tests gedacht). */
const setupCodeTtlMs = Number(process.env.PANEL_SETUP_CODE_TTL_MS || 900000);
let code = token().slice(0,16);
let expires = Date.now()+setupCodeTtlMs;
type UserError=Error&{hint?:string;fix?:string;isUserError?:boolean};
/** Fehler mit sofort verständlichem Hinweis (hint) und optionalem Lösungsweg/Befehl (fix) – der Error-Handler gibt beides an den Client weiter. */
function userError(message:string,options?:{hint?:string;fix?:string}):UserError{
  const error=new Error(message) as UserError;
  error.isUserError=true;
  if(options?.hint)error.hint=options.hint;
  if(options?.fix)error.fix=options.fix;
  return error;
}
const hash = (message:string,salt:string) => argon2Sync("argon2id",
  {message,nonce:salt,memory:65536,passes:3,parallelism:1,tagLength:32});
const app = Fastify({bodyLimit:16384});
await app.register(cookie);
const port = Number(process.env.PANEL_PORT || 3000);
const listenHost = process.env.PANEL_HOST || "127.0.0.1";
const host = process.env.PANEL_PUBLIC_HOST || `127.0.0.1:${port}`;
const origin = `http://${host}`;
const setupCodeFile = `${data}/SETUP-CODE.txt`;
function writeSetupCodeFile() {
  if (get("admin")) { try { rmSync(setupCodeFile,{force:true}); } catch {} return; }
  const tmp=`${setupCodeFile}.${token()}`;
  try {
    const lan = !inContainer() && (listenHost === "0.0.0.0" || listenHost === "::") ? lanAddresses()[0] : undefined;
    const base = process.env.PANEL_PUBLIC_HOST || (inContainer() ? undefined : `${lan || listenHost}:${port}`);
    writeFileSync(tmp, setupFileContent(code, base ? `http://${base}/#setup=${code}` : undefined), {mode:0o600,flag:"wx"});
    renameSync(tmp,setupCodeFile);
  } catch {
    expires=0;
    throw Error("Einrichtungsdatei konnte nicht geschrieben werden. Schreibrechte prüfen.");
  } finally {rmSync(tmp,{force:true});}
}
function issueSetupCode(){
  code = token().slice(0,16);
  expires = Date.now()+setupCodeTtlMs;
  writeSetupCodeFile();
}
if (gameWorker) {
  // The host process owns authentication. Never bootstrap another account.
} else if (!get("admin")) {
  const minutes=Math.max(1,Math.round(setupCodeTtlMs/60000));
  writeSetupCodeFile();
  console.log(`Einrichtungscode in data/SETUP-CODE.txt (${minutes} Minuten gültig).`);
} else {
  try { rmSync(setupCodeFile,{force:true}); } catch {}
  // Bestehende Installationen (Admin vorhanden, aber noch kein Setup-Profil) gelten automatisch als eingerichtet.
  if (!get<SetupProfile>("setup")&&!get("setupPending")) {
    const legacyProfile:SetupProfile = {path:"local",access:"local",completed:true,completedAt:new Date().toISOString(),migrated:true};
    set("setup",legacyProfile);
  }
}
function isHttps(req:FastifyRequest) {
  return req.protocol === "https" || String(req.headers["x-forwarded-proto"] ?? "").split(",")[0].trim() === "https";
}

// ---------- Admin-Konto, Sitzungen, Anmeldeschutz und Zwei-Faktor ----------
const SESSION_TTL_MS = 43200000;
const MAX_SESSIONS = 50;
const memberRole=z.enum(["viewer","operator"]);
const memberLogin=z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9._-]{2,31}$/);
type Credential={salt:string;digest:string;changedAt?:number};
type Member=Credential&{id:string;login:string;role:z.infer<typeof memberRole>;servers:string[]};
const members=()=>get<Member[]>("panelMembers")??[];
const saveMembers=(list:Member[])=>set("panelMembers",list);
const findMember=(id:string)=>members().find(member=>member.id===id);
const memberInfo=({id,login,role,servers}:Member)=>({id,login,role,servers});
type SessionRecord = {id:string;created:number;expires:number;lastSeen:number;ip:string;userAgent:string;memberId?:string};
type Sessions = Record<string,SessionRecord>;
type TwoFactorRecord = {enabled:boolean;confirmedAt?:number;lastStep?:number;recovery:{hash:string;usedAt?:number}[]};
const pendingTotpTtlMs = 10*60_000;
const pendingTotp=new Map<string,{secret:string;expires:number;session:string}>();
const loginChallengeTtlMs = 5*60_000;
const loginChallenges = new Map<string,{expiresAt:number;ip:string;attempts:number;memberId?:string}>();
const factorKey=(memberId?:string)=>memberId?"twoFactor:"+memberId:"twoFactor";
const factorKind=(memberId?:string)=>memberId?"panel-member-totp":"panel-totp";
const pendingFactorKey=(memberId?:string)=>memberId??"admin";
function clientIp(req:FastifyRequest) {
  const raw = String(req.ip || req.socket?.remoteAddress || "unknown");
  return raw.startsWith("::ffff:") ? raw.slice(7) : raw;
}
function userAgentOf(req:FastifyRequest) {
  return String(req.headers["user-agent"] ?? "").slice(0,200);
}
function sessionsState(): Sessions {
  const stored = get<Sessions>("sessions") ?? {};
  const legacy = get<{hash:string;expires:number}>("session");
  if (legacy?.hash) {
    // Einzelsitzung aus Versionen vor der Sitzungsverwaltung übernehmen.
    if (legacy.expires > Date.now() && !stored[legacy.hash]) {
      stored[legacy.hash] = {id:randomUUID(),created:legacy.expires-SESSION_TTL_MS,expires:legacy.expires,lastSeen:Date.now(),ip:"",userAgent:""};
    }
    set("session",null);
    set("sessions",stored);
  }
  return stored;
}
function pruneSessions(sessions:Sessions, now=Date.now()){
  let changed = false;
  for (const [key,record] of Object.entries(sessions)) if (record.expires <= now) { delete sessions[key]; changed = true; }
  return changed;
}
const memberSessions=()=>get<Sessions>("memberSessions")??{};
function currentSession(req:FastifyRequest) {
  const sid = req.cookies?.sid;
  if (!sid) return null;
  const key=sha(sid), adminSessions=sessionsState(), now=Date.now();
  const admin=adminSessions[key];
  const store=admin?"sessions":"memberSessions";
  const sessions=admin?adminSessions:memberSessions(),record=sessions[key];
  const member=!admin&&record?.memberId?findMember(record.memberId):undefined;
  if (!record || record.expires <= now || (!admin&&!member)) {
    if (record) { delete sessions[key]; set(store,sessions); }
    return null;
  }
  if (now - record.lastSeen > 60_000) { record.lastSeen = now; set(store,sessions); }
  return {key,record,sessions,member,store};
}
function startSession(req:FastifyRequest, reply:FastifyReply, memberId?:string) {
  const sid=token(),now=Date.now(),sessions=memberId?memberSessions():sessionsState();
  pruneSessions(sessions,now);
  const ordered=Object.entries(sessions).filter(([,item])=>item.memberId===memberId).sort((a,b)=>a[1].created-b[1].created);
  while (ordered.length >= MAX_SESSIONS) { const [oldest] = ordered.shift()!; delete sessions[oldest]; }
  const record:SessionRecord = {id:randomUUID(),created:now,expires:now+SESSION_TTL_MS,lastSeen:now,ip:clientIp(req),userAgent:userAgentOf(req),memberId};
  sessions[sha(sid)] = record;
  set(memberId?"memberSessions":"sessions",sessions);
  reply.setCookie("sid",sid,{path:"/",httpOnly:true,sameSite:"strict",maxAge:SESSION_TTL_MS/1000,secure:isHttps(req)});
  return record;
}
function revokeAccountAccess(memberId?:string,keep?:string){
  const sessions=memberId?memberSessions():sessionsState();
  let removed=0;
  for(const [key,record] of Object.entries(sessions)){
    if(record.memberId!==memberId||key===keep)continue;
    delete sessions[key];removed++;
  }
  set(memberId?"memberSessions":"sessions",sessions);
  for(const [key,challenge] of loginChallenges)if(challenge.memberId===memberId)loginChallenges.delete(key);
  pendingTotp.delete(pendingFactorKey(memberId));
  return removed;
}
function throttleState(){ return get<ThrottleState>("authThrottle") ?? {}; }
function throttleKeys(req:FastifyRequest,account?:string){ return [`ip:${clientIp(req)}`,...(account?[`account:${account}`]:[])]; }
function throttleWait(keys:string[]){
  const state = throttleState(), now = Date.now();
  return keys.reduce((max,key)=>Math.max(max,blockedFor(state,key,now)),0);
}
function throttleFail(keys:string[]){
  const state = throttleState(), now = Date.now();
  for (const key of keys) recordFailure(state,key,now);
  set("authThrottle",state);
}
function throttleClear(keys:string[]){
  const state = throttleState();
  clearThrottle(state,...keys);
  set("authThrottle",state);
}
function tooManyAttempts(reply:FastifyReply, retryAfterSeconds:number){
  return reply.header("Retry-After",String(retryAfterSeconds)).code(429).send({
    error:"Zu viele Versuche – bitte kurz warten.",
    hint:"Das Passwort oder der Code wurde zu oft falsch eingegeben. Warte kurz und versuche es dann erneut.",
    retryAfterSeconds,
  });
}
function adminRecord(){ return get<Credential>("admin"); }
function credential(password:string):Credential{
  const salt=token();
  return {salt,digest:hash(password,salt).toString("hex"),changedAt:Date.now()};
}
const dummyCredential:Credential={salt:token(),digest:"0".repeat(64)};
function passwordMatches(password:string,record:Credential){
  return timingSafeEqual(hash(password,record.salt),Buffer.from(record.digest,"hex"));
}
function checkAdminPassword(password:string){
  const admin = adminRecord();
  if (!admin) throw userError("Panel ist noch nicht eingerichtet.",{hint:"Schließe zuerst die Ersteinrichtung ab."});
  if (!passwordMatches(password,admin))
    throw userError("Aktuelles Passwort falsch.",{hint:"Gib dein Admin-Passwort erneut ein. Es wurde nichts geändert."});
  return admin;
}
function checkOwnPassword(member:Member|undefined,password:string){
  if(!member){checkAdminPassword(password);return;}
  if(!passwordMatches(password,member))throw userError("Aktuelles Passwort falsch.",{hint:"Gib dein aktuelles Kontopasswort erneut ein."});
}
/** Prüft einen TOTP-Code oder einen noch nicht verwendeten Wiederherstellungscode und merkt die Verwendung. */
function verifySecondFactor(record:TwoFactorRecord, input:string, memberId?:string):{ok:boolean;recovery?:boolean} {
  const code = String(input ?? "").trim();
  if (/^\d{6}$/.test(code)) {
    const secret = vault.read(factorKind(memberId),memberId??"global");
    if (!secret) throw userError("Zwei-Faktor ist nicht verfügbar.",{hint:"Der gespeicherte Schlüssel fehlt. Stelle data/panel.db und die Schlüsseldatei wieder her oder verwende einen Wiederherstellungscode."});
    const result = verifyTotp(secret, code, {lastStep: record.lastStep ?? null});
    if (!result.ok) return {ok:false};
    record.lastStep = result.step;
    return {ok:true};
  }
  const digest = Buffer.from(recoveryCodeHash(code),"hex");
  let matched: {hash:string;usedAt?:number} | undefined;
  for (const entry of record.recovery) {
    const stored = Buffer.from(entry.hash,"hex");
    if (stored.length === digest.length && timingSafeEqual(stored,digest)) matched = entry;
  }
  if (!matched || matched.usedAt) return {ok:false};
  matched.usedAt = Date.now();
  return {ok:true,recovery:true};
}
function verifySetupCode(codeInput?:string) {
  if (get("admin")) throw userError("Panel ist bereits eingerichtet. Bitte anmelden.",{hint:"Melde dich mit deinem Admin-Passwort an."});
  if (Date.now() > expires) throw userError("Der Einrichtungscode ist abgelaufen.",{hint:"Neuen Code erzeugen und aus data/SETUP-CODE.txt übernehmen."});
  if (codeInput !== code) throw userError("Einrichtungscode falsch.",{hint:"Den aktuellen Code aus data/SETUP-CODE.txt verwenden."});
}
function createAdmin(password:string,codeInput?:string,language?:"de"|"en"){
  verifySetupCode(codeInput);
  db.exec("BEGIN IMMEDIATE");
  try{
    set("admin",credential(password));
    if(!storedProfile()?.completed)set("setupPending",true);
    if(language)set("language",language);
    db.exec("COMMIT");
  }catch(e){db.exec("ROLLBACK");throw e;}
  code = ""; expires = 0;
  try { rmSync(setupCodeFile,{force:true}); } catch {}
}
function allowedHostSet(profile=get<SetupProfile>("setup"),setupMode=!get("admin")||!!get("setupPending")) {
  return allowedHosts({port, listenHost, configuredHost:process.env.PANEL_PUBLIC_HOST, lanIps:lanAddresses(),
    access:profile?.access ?? "local", setupMode, publicHost:profile?.publicHost, vpnAddress:profile?.details?.vpnPanel===false?undefined:profile?.details?.vpnAddress});
}
const publicRoutes=new Set([
  "GET /","GET /app.js","GET /app.css","GET /favicon.ico","GET /api/auth","GET /api/setup",
  "POST /api/login","POST /api/login/2fa","POST /api/setup/account","POST /api/setup/code/refresh","POST /api/setup/code/check"
]);
const memberRoutes=new Set([
  "GET /api/member/servers","GET /api/account","POST /api/logout","POST /api/account/password",
  "POST /api/account/sessions/revoke","POST /api/account/sessions/revoke-others",
  "POST /api/account/2fa/setup","POST /api/account/2fa/enable","POST /api/account/2fa/disable","POST /api/account/2fa/recovery"
]);
function forbidden(reply:FastifyReply){
  return reply.code(403).send({error:"Für diese Aktion fehlt die Berechtigung."});
}
let accountGeneration=0;
const sessionGeneration=new WeakMap<FastifyRequest,number>();
app.addHook("preHandler",async(req,reply)=>{
  if(sessionGeneration.has(req)&&sessionGeneration.get(req)!==accountGeneration)
    return reply.code(401).send({error:"Bitte erneut anmelden."});
  if(initializing.size){
    const params=Object.values(req.params??{});
    const body=req.body as {id?:string;owner?:string;server?:string}|undefined;
    if([...initializing].some(id=>params.includes(id)||body?.id===id||body?.owner===id||body?.server===id))
      return reply.code(409).send({error:"Installation läuft. Bitte den automatischen Stopp abwarten."});
  }
  if(["GET","HEAD","OPTIONS"].includes(req.method))return;
  const {kind,owner}=(req.params??{}) as {kind?:string;owner?:string};
  if(moving||kind&&owner&&!req.routeOptions.url?.endsWith("/storage")&&pendingMove(kind,owner))
    return reply.code(409).send({error:"Speicherwechsel unter Backups zuerst abschließen."});
  writers.add(req);writerCount++;
});
app.addHook("onResponse",async req=>{if(writers.delete(req))writerCount--;});
app.addHook("onRequestAbort",async req=>{if(writers.delete(req))writerCount--;});
app.addHook("onRequest",async(req,reply)=>{
  // In worker mode Fastify has no listener. Only the fixed calls in
  // game-worker.ts can reach these handlers through app.inject().
  if(gameWorker)return;
  if(moving&&req.method!=="GET")return reply.code(409).send({error:"Speicherwechsel läuft. Bitte warten."});
  reply.header("Cache-Control","no-store").header("Content-Security-Policy",
    "default-src 'self'; script-src 'self'; img-src 'self' https://cdn.modrinth.com https://media.forgecdn.net; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const allowed = allowedHostSet();
  const hostOk = isAllowedHost(String(req.headers.host ?? ""), allowed);
  let originOk = true;
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
    originOk = false;
    const raw = req.headers.origin;
    if (typeof raw === "string") {
      try {
        const parsed = new URL(raw);
        originOk = (parsed.protocol === "http:" || parsed.protocol === "https:") && isAllowedHost(parsed.host, allowed);
      } catch {}
    }
  }
  const pathname=req.url.split("?")[0];
  if (!hostOk || !originOk) return reply.code(403).send({
    error:"Ungültige Herkunft – diese Adresse darf das Panel nicht aufrufen.",
    hint:inContainer() && pathname==="/" && (req.method==="GET"||req.method==="HEAD")
      ? "Docker/CasaOS: Prüfe die Portbindung am Host. Setze PANEL_PUBLIC_HOST auf die LAN-IP des Hosts mit externem Port (z. B. 192.168.1.50:3443). Verwende weder die Container-IP noch die VPN-Adresse. Behalte beim Neuerstellen die Daten- und Schlüsselvolumes bei."
      : `Öffne das Panel über eine erlaubte Adresse (z. B. http://127.0.0.1:${port}). Für LAN- oder Domain-Zugriff unter „System“ → Zugriff die passende Zugriffsart wählen bzw. die Domain eintragen.`,
    path:pathname,
  });
  const route=`${req.method==="HEAD"?"GET":req.method} ${pathname}`;
  if(route==="POST /api/agent/world"){
    if(req.headers.cookie||!worldPeer(req))return forbidden(reply);
    return;
  }
  if(route==="POST /api/agent/report"&&!req.headers.cookie)return;
  if(publicRoutes.has(route))return;
  const session=currentSession(req);
  if(!session)return reply.code(401).send({error:"Bitte erneut anmelden.",hint:"Deine Anmeldung ist abgelaufen oder du bist nicht angemeldet."});
  sessionGeneration.set(req,accountGeneration);
  if(!session.member)return;
  if(!memberRoutes.has(route)&&!(session.member.role==="operator"&&route==="POST /api/member/servers/control"))
    return forbidden(reply);
});
const safeErrorDetail=(value:unknown)=>{
  const raw=value instanceof Error?value.message:String(value??"");
  return raw
    .replace(/((?:password|passwort|token|secret|license[_ -]?key|rcon[_ -]?password|authorization)\s*[:=]\s*)\S+/gi,"$1[ausgeblendet]")
    .split(/\r?\n/).filter(Boolean).slice(0,4).join("\n").slice(0,500);
};
app.setErrorHandler((e:Error,req,reply)=>{
  const zodDetail=e instanceof z.ZodError?e.issues.map(issue=>`${issue.path.join(".")||"Eingabe"}: ${issue.message}`).join("; "):"";
  const known=e as UserError;
  const message = known.isUserError ? e.message :
    e instanceof InstallCancelled ? e.message :
    e instanceof z.ZodError ? "Eingaben unvollständig oder ungültig." :
    e.message.startsWith("Command failed") ? "Docker-Befehl fehlgeschlagen." :
    e.message.includes("fetch") || e.name==="TimeoutError" ? "Anbieter nicht erreichbar." :
    /^[A-ZÄÖÜ]/.test(e.message)&&e.message.length<180 ? e.message : "Vorgang fehlgeschlagen.";
  // Jede Fehlerantwort soll ohne Vorwissen verständlich sein: Ursache (error), was zu tun ist (hint) und ggf. ein konkreter Befehl (fix).
  let hint=known.hint;
  let fix=known.fix;
  if(!hint){
    if(e instanceof InstallCancelled) hint="Der Vorgang wurde abgebrochen. Es wurde nichts gelöscht – du kannst ihn erneut starten.";
    else if(e instanceof z.ZodError) hint="Bitte die Eingaben prüfen: Zahlen als Zahl, Adressen ohne http:// oder Pfad, Pflichtfelder ausfüllen.";
    else if(message.startsWith("Docker-Befehl")) hint="Docker prüfen: Im Panel unter „System“ steht im Systemcheck, ob Docker läuft und was fehlt. Häufige Ursachen: Docker aus, Socket fehlt, Port belegt oder zu wenig Speicher.";
    else if(message.includes("Anbieter")) hint="Internetverbindung prüfen und kurz warten, dann erneut versuchen. Der Anbieter hat nicht rechtzeitig geantwortet.";
    else hint="Details stehen unten. Wenn es erneut passiert: Logs prüfen (im Container: docker compose logs --tail 60 panel) oder unter „System“ den Systemcheck ausführen.";
  }
  const detail=zodDetail||safeErrorDetail(e);
  reply.code(e instanceof InstallCancelled?409:400).send({error:message,...(hint?{hint}:{}),...(fix?{fix}:{}),...(detail?{detail}:{}),method:req.method,path:req.url.split("?")[0]});
});
const assetVersion=String((JSON.parse(readFileSync("package.json","utf8")) as {version?:string}).version??Date.now());
const panelLanguage=()=>get<string>("language")==="de"?"de":"en";
app.post("/api/language",async req=>{
  const {language}=z.strictObject({language:z.enum(["en","de"])}).parse(req.body);
  set("language",language);
  return {language};
});
app.get("/",async(_,reply)=>reply.type("text/html").send(`<!doctype html><html lang="${panelLanguage()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Spielhafen</title><link rel="stylesheet" href="/app.css?v=${encodeURIComponent(assetVersion)}"><div id="root"></div><script src="/app.js?v=${encodeURIComponent(assetVersion)}"></script></html>`));
for(const ext of ["js","css"]) app.get(`/app.${ext}`,async(_,reply)=>
  reply.type(ext==="js"?"application/javascript":"text/css").send(readFileSync(`dist/app.${ext}`)));
app.get("/favicon.ico",async(_,reply)=>reply.code(204).send());
app.get("/api/auth",async req=>{
  const session=currentSession(req),member=session?.member;
  return {setup:!get("admin"),authenticated:Boolean(session),onboarded:Boolean(get<SetupProfile>("setup")?.completed),
    ...(member?{member:{login:member.login,role:member.role}}:{})};
});
app.get("/api/setup",async()=>{
  if(get("admin")) return {required:false,expired:false};
  const expiresInMs=Math.max(0,expires-Date.now());
  return {required:true,expired:expiresInMs===0,expiresInMs,ttlMs:setupCodeTtlMs};
});
app.post("/api/setup/code/refresh",async()=>{
  if(get("admin")) throw userError("Das Panel ist bereits eingerichtet.",{hint:"Melde dich mit deinem Admin-Passwort an."});
  if(Date.now()<=expires) throw userError("Der Einrichtungscode ist noch gültig.",{hint:"Nutze data/SETUP-CODE.txt. Erst nach Ablauf kann ein neuer Code erzeugt werden."});
  issueSetupCode();
  return {ok:true,expiresInSeconds:Math.max(1,Math.round(setupCodeTtlMs/1000)),hint:"Neuer Code steht in data/SETUP-CODE.txt (im Container /data/SETUP-CODE.txt). Der alte Link ist ungültig."};
});
app.post("/api/setup/code/check",async(req,reply)=>{
  const keys=[`ip:${clientIp(req)}`],wait=throttleWait(keys);
  if(wait)return tooManyAttempts(reply,wait);
  try{verifySetupCode(z.strictObject({code:z.string().length(16)}).parse(req.body).code);}
  catch(error){throttleFail(keys);throw error;}
  return {valid:true,expiresInMs:Math.max(0,expires-Date.now())};
});
app.post("/api/setup/account",async(req,reply)=>{
  const keys=[`ip:${clientIp(req)}`];
  const wait=throttleWait(keys);
  if(wait) return tooManyAttempts(reply,wait);
  try {
    const body=z.strictObject({code:z.string().min(1).max(64),password:z.string().min(12).max(256),language:z.enum(["de","en"]).optional()}).parse(req.body);
    createAdmin(body.password, body.code,body.language);
  } catch(error) { throttleFail(keys); throw error; }
  throttleClear(keys);
  startSession(req,reply);
  return {ok:true,setup:false,authenticated:true,onboarded:false};
});
app.post("/api/login",async(req,reply)=>{
  const ipKeys=throttleKeys(req),ipWait=throttleWait(ipKeys);
  if(ipWait)return tooManyAttempts(reply,ipWait);
  let body:{password:string;code?:string;username?:string};
  try { body=z.strictObject({password:z.string().min(12).max(256),code:z.string().optional(),username:memberLogin.optional()}).parse(req.body); }
  catch(error) { throttleFail(ipKeys); throw error; }
  const primary=!body.username||body.username==="admin";
  const admin=primary?adminRecord():null;
  const member=primary?undefined:members().find(item=>item.login===body.username);
  const keys=throttleKeys(req,primary?"admin":member?.id);
  const wait=throttleWait(keys);
  if(wait)return tooManyAttempts(reply,wait);
  if(primary&&!admin){
    try { createAdmin(body.password, body.code); }
    catch(error) { throttleFail(keys); throw error; }
  }else if(!passwordMatches(body.password,admin??member??dummyCredential)||!(admin||member)){
    throttleFail(keys);
    throw userError("Benutzername oder Passwort falsch.",{hint:"Prüfe deine Anmeldedaten. Für das Hauptkonto kannst du „admin“ verwenden."});
  }
  const twoFactor=get<TwoFactorRecord>(factorKey(member?.id));
  if((admin||member)&&twoFactor?.enabled){
    const now=Date.now();
    for(const [key,value] of loginChallenges)if(value.expiresAt<=now||value.memberId===member?.id&&value.ip===clientIp(req))loginChallenges.delete(key);
    const challenge=token();
    loginChallenges.set(challenge,{expiresAt:now+loginChallengeTtlMs,ip:clientIp(req),attempts:0,memberId:member?.id});
    return {ok:false,twoFactorRequired:true,challenge,expiresInSeconds:Math.round(loginChallengeTtlMs/1000)};
  }
  throttleClear(keys);
  startSession(req,reply,member?.id);
  return {ok:true};
});
app.post("/api/login/2fa",async(req,reply)=>{
  const ipKeys=throttleKeys(req);
  const ipWait=throttleWait(ipKeys);
  if(ipWait)return tooManyAttempts(reply,ipWait);
  let body:{challenge:string;code:string};
  try { body=z.strictObject({challenge:z.string().min(16).max(128),code:z.string().min(4).max(40)}).parse(req.body); }
  catch(error) { throttleFail(ipKeys); throw error; }
  const pending=loginChallenges.get(body.challenge);
  if(!pending||pending.expiresAt<=Date.now()||pending.ip!==clientIp(req)){
    loginChallenges.delete(body.challenge);
    throw userError("Der Anmeldeschritt ist abgelaufen.",{hint:"Melde dich erneut an, damit ein neuer Code angefordert wird."});
  }
  const keys=throttleKeys(req,pending.memberId??"admin"),wait=throttleWait(keys);
  if(wait)return tooManyAttempts(reply,wait);
  const key=factorKey(pending.memberId),twoFactor=get<TwoFactorRecord>(key);
  if(!twoFactor?.enabled){
    loginChallenges.delete(body.challenge);
    throw userError("Zwei-Faktor ist nicht aktiv.",{hint:"Melde dich erneut mit deinem Kontopasswort an."});
  }
  const verified=verifySecondFactor(twoFactor,body.code,pending.memberId);
  if(!verified.ok){
    throttleFail(keys);
    pending.attempts+=1;
    if(pending.attempts>=5) loginChallenges.delete(body.challenge);
    throw userError("Code ungültig.",{hint:"Gib den aktuellen 6-stelligen Code aus der Authenticator-App oder einen Wiederherstellungscode ein. Prüfe auch die Uhrzeit des Geräts."});
  }
  set(key,twoFactor);
  loginChallenges.delete(body.challenge);
  throttleClear(keys);
  startSession(req,reply,pending.memberId);
  return {ok:true,recoveryCodeUsed:Boolean(verified.recovery)};
});
app.post("/api/logout",async(req,reply)=>{
  const session=currentSession(req);
  if(session){delete session.sessions[session.key];set(session.store,session.sessions);}
  reply.clearCookie("sid",{path:"/"});
  return {ok:true};
});

// ---------- Kontosicherheit: Passwort, Zwei-Faktor, Sitzungen ----------
app.get("/api/account",async req=>{
  const session=currentSession(req)!;
  const memberId=session.member?.id;
  const record=get<TwoFactorRecord>(factorKey(memberId));
  const account=session.member??adminRecord();
  const now=Date.now();
  const sessions=Object.values(session.sessions).filter(entry=>entry.memberId===memberId&&entry.expires>now).sort((a,b)=>b.lastSeen-a.lastSeen);
  return {
    passwordChangedAt:account?.changedAt??null,
    twoFactorEnabled:Boolean(record?.enabled),
    recoveryCodesRemaining:record?.enabled?record.recovery.filter(code=>!code.usedAt).length:0,
    currentSessionId:session.record.id,
    sessions:sessions.map(entry=>({id:entry.id,created:entry.created,expires:entry.expires,lastSeen:entry.lastSeen,ip:entry.ip,userAgent:entry.userAgent,current:entry.id===session.record.id})),
  };
});
app.post("/api/account/password",async(req,reply)=>{
  const body=z.strictObject({currentPassword:z.string().min(1).max(256),newPassword:z.string().min(12).max(256)}).parse(req.body);
  const {member}=currentSession(req)!;
  checkOwnPassword(member,body.currentPassword);
  if(body.newPassword===body.currentPassword)
    throw userError("Das neue Passwort ist identisch mit dem bisherigen.",{hint:"Wähle ein neues, anderes Passwort mit mindestens 12 Zeichen."});
  const updated=credential(body.newPassword);
  if(member)saveMembers(members().map(item=>item.id===member.id?{...item,...updated}:item));
  else set("admin",updated);
  revokeAccountAccess(member?.id);
  startSession(req,reply,member?.id);
  return {ok:true};
});
app.post("/api/account/sessions/revoke",async(req,reply)=>{
  const session=currentSession(req)!;
  const {id}=z.strictObject({id:z.string().min(1).max(64)}).parse(req.body);
  const {sessions}=session;
  let currentRevoked=false,removed=false;
  for(const [key,record] of Object.entries(sessions)){
    if(record.memberId!==session.member?.id||record.id!==id)continue;
    delete sessions[key];
    removed=true;
    if(record.id===session.record.id)currentRevoked=true;
  }
  if(!removed)throw userError("Sitzung nicht gefunden.",{hint:"Lade die Sitzungsliste neu – vielleicht wurde sie bereits abgemeldet."});
  set(session.store,sessions);
  if(currentRevoked)reply.clearCookie("sid",{path:"/"});
  return {ok:true,currentRevoked};
});
app.post("/api/account/sessions/revoke-others",async req=>{
  const session=currentSession(req)!;
  return {ok:true,removed:revokeAccountAccess(session.member?.id,session.key)};
});
app.post("/api/account/2fa/setup",async req=>{
  const {password}=z.strictObject({password:z.string().min(1).max(256)}).parse(req.body);
  const session=currentSession(req)!,memberId=session.member?.id;
  checkOwnPassword(session.member,password);
  if(get<TwoFactorRecord>(factorKey(memberId))?.enabled)
    throw userError("Zwei-Faktor ist bereits aktiv.",{hint:"Deaktiviere Zwei-Faktor zuerst, bevor du einen neuen Schlüssel einrichtest."});
  const secret=generateTotpSecret();
  pendingTotp.set(pendingFactorKey(memberId),{secret,expires:Date.now()+pendingTotpTtlMs,session:session.key});
  return {secret,formatted:formatSecret(secret),otpauth:otpauthUrl(secret,session.member?.login),expiresInSeconds:Math.round(pendingTotpTtlMs/1000)};
});
app.post("/api/account/2fa/enable",async req=>{
  const {code}=z.strictObject({code:z.string().min(1).max(40)}).parse(req.body);
  const session=currentSession(req)!,memberId=session.member?.id;
  const pending=pendingTotp.get(pendingFactorKey(memberId));
  if(!pending||pending.expires<=Date.now()||pending.session!==session.key){
    throw userError("Die Einrichtung ist abgelaufen.",{hint:"Starte die Einrichtung erneut, um einen neuen Schlüssel zu erhalten."});
  }
  const result=verifyTotp(pending.secret,code,{lastStep:null});
  if(!result.ok)
    throw userError("Code ungültig.",{hint:"Gib den aktuellen 6-stelligen Code aus der Authenticator-App ein. Prüfe auch die Uhrzeit des Geräts."});
  const codes=generateRecoveryCodes();
  vault.save(factorKind(memberId),memberId??"global",pending.secret);
  const record:TwoFactorRecord={enabled:true,confirmedAt:Date.now(),lastStep:result.step,recovery:codes.map(code=>({hash:recoveryCodeHash(code)}))};
  set(factorKey(memberId),record);
  revokeAccountAccess(memberId,session.key);
  return {ok:true,recoveryCodes:codes};
});
app.post("/api/account/2fa/disable",async req=>{
  const {password,code}=z.strictObject({password:z.string().min(1).max(256),code:z.string().min(1).max(40)}).parse(req.body);
  const session=currentSession(req)!,memberId=session.member?.id;
  checkOwnPassword(session.member,password);
  const key=factorKey(memberId),record=get<TwoFactorRecord>(key);
  if(!record?.enabled)throw userError("Zwei-Faktor ist nicht aktiv.",{hint:"Es gibt nichts zu deaktivieren."});
  if(!verifySecondFactor(record,code,memberId).ok)
    throw userError("Code ungültig.",{hint:"Gib den aktuellen 6-stelligen Code aus der Authenticator-App oder einen Wiederherstellungscode ein."});
  set(key,null);
  vault.remove(factorKind(memberId),memberId??"global");
  revokeAccountAccess(memberId,session.key);
  return {ok:true};
});
app.post("/api/account/2fa/recovery",async req=>{
  const {password}=z.strictObject({password:z.string().min(1).max(256)}).parse(req.body);
  const session=currentSession(req)!,memberId=session.member?.id;
  checkOwnPassword(session.member,password);
  const key=factorKey(memberId),record=get<TwoFactorRecord>(key);
  if(!record?.enabled)throw userError("Zwei-Faktor ist nicht aktiv.",{hint:"Richte zuerst die Zwei-Faktor-Authentifizierung ein."});
  const codes=generateRecoveryCodes();
  record.recovery=codes.map(code=>({hash:recoveryCodeHash(code)}));
  set(key,record);
  return {ok:true,recoveryCodes:codes};
});

// ---------- Ersteinrichtung: Profil, Systemcheck und Anschlusserkennung ----------
const setupPathSchema=z.enum(["local","vps-panel","cgnat","ipv4","server","vpn","relay","fleet"]);
const accessModeSchema=z.enum(["local","lan","domain"]);
const vpnProviderSchema=z.enum(["tailscale","zerotier"]);
const execFileAsync=promisify(execFile);
import {appState,appControl,revision as githubRevision,archive as githubArchive,deploy,softwareConfig,type Software,type AppConfig} from "../../../packages/docker/software.ts";
import {deleteConfirmName} from "../../../packages/templates/delete-name.ts";
const software=()=>get<Software[]>("software")??[];
let softwareBusy=false;
async function publishSoftware(config:AppConfig,old?:Software,key?:string){
  const id=old?.id??randomUUID();
  const secret=key||vault.readBytes("github-read",id)?.toString();
  const sha=await githubRevision(config,secret);
  if(old?.sha===sha){
    set("software",software().map(a=>a.id===id?{...a,failed:false}:a));
    return;
  }
  const file=await githubArchive(config,sha,secret);
  const next=await deploy(config,id,sha,file,old);
  if(key)vault.saveGithub(id,key);
  set("software",[...software().filter(a=>a.id!==id),next]);
  if(old)await appControl(old,"delete").catch(()=>{});
}
app.get("/api/software",async()=>({busy:softwareBusy,apps:await Promise.all(software().map(async item=>({
  ...item,state:await appState(item).catch(()=>"unknown")
})))}));
app.post("/api/software",async req=>{
  const cmd=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("create"),config:softwareConfig,token:z.string().regex(/^[A-Za-z0-9_]{10,255}$/).optional(),trust:z.literal(true)}),
    z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:z.string()}),
    z.strictObject({action:z.enum(["start","stop","update","auto"]),id:z.uuid()})
  ]).safeParse(req.body);
  if(!cmd.success)throw userError("Projektname, GitHub-Repository, Branch, Port und Token prüfen.");
  if(softwareBusy)throw userError("Software-Vorgang läuft bereits.");
  softwareBusy=true;
  try{
    const body=cmd.data;
    if(body.action==="create"){
      if(software().some(a=>a.port===body.config.port))throw userError("Port bereits vergeben.");
      await publishSoftware(body.config,undefined,body.token);
    }else{
      const item=software().find(a=>a.id===body.id);
      if(!item)throw userError("Anwendung fehlt.");
      if(body.action==="delete"){
        if(body.confirm!==deleteConfirmName(item.name))throw userError("Löschcode stimmt nicht.");
        await appControl(item,"delete");
        set("software",software().filter(a=>a.id!==item.id));
        vault.forget(item.id);
      }else if(body.action==="auto")set("software",software().map(a=>a.id===item.id?{...a,auto:!a.auto}:a));
      else if(body.action==="update")await publishSoftware(item,item);
      else await appControl(item,body.action);
    }
    return {ok:true};
  }finally{softwareBusy=false;}
});
async function syncSoftware(){
  if(softwareBusy)return;
  softwareBusy=true;
  try{
    for(const item of software().filter(a=>a.auto)){
      try{
        if(await appState(item)==="running")await publishSoftware(item,item);
      }catch{set("software",software().map(a=>a.id===item.id?{...a,failed:true}:a));}
    }
  }finally{softwareBusy=false;}
}
setInterval(()=>void syncSoftware().catch(()=>{}),300000).unref();
import {controlDune,createDune,duneConfig,duneHost,duneState,duneToken,type DuneWorld} from "../../../packages/docker/dune.ts";
let duneBusy=false;
setInterval(async()=>{
  if(duneBusy)return;
  const world=get<DuneWorld>("dune");
  if(!world?.stack||Date.now()-(world.lastBackup??0)<world.hours*3600000)return;
  duneBusy=true;
  try{
    if((await duneState(world)).health==="running"){
      await controlDune(world,"auto");
      set("dune",{...world,lastBackup:Date.now()});
    }
  }catch{console.warn("Dune: automatische Sicherung fehlgeschlagen.");}
  finally{duneBusy=false;}
},300000).unref();
app.get("/api/dune-host",async()=>duneHost());
app.get("/api/dune",async()=>{
  const world=get<DuneWorld>("dune");
  if(!world)return {busy:duneBusy};
  const status=await duneState(world).catch(()=>({state:"unknown",health:""}));
  return {busy:duneBusy,world:{name:world.name,region:world.region,address:world.address,...status}};
});
const duneTerms=async()=>(await gameAgreements("tf2")).find(t=>t.id==="steam")!;
app.get("/api/dune/terms",duneTerms);
app.post("/api/dune",async req=>{
  if(duneBusy)throw userError("Dune-Vorgang läuft bereits.");
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("install"),config:duneConfig,token:duneToken,revision:z.hash("sha256"),accepted:z.literal(true)}),
    z.strictObject({action:z.literal("token"),token:duneToken}),
    z.strictObject({action:z.enum(["start","stop","backup","update"])})
  ]).safeParse(req.body);
  if(!body.success)throw userError("Funcom-Token, Servername und IPv4-Adresse prüfen.");
  const cmd=body.data;
  duneBusy=true;
  try{
    let world=get<DuneWorld>("dune");
    if(cmd.action==="install"){
      if(world)throw userError("Dune ist bereits eingerichtet.");
      const terms=await duneTerms();
      if(cmd.revision!==terms.revision)throw userError("Steam-Vertrag erneut prüfen.");
      db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",terms.url,terms.revision,new Date().toISOString());
      const owner=randomUUID();
      vault.saveDune(owner,cmd.token);
      try{
        world=await createDune({...cmd.config,owner});
        world.lastBackup=Date.now();
        set("dune",world);
      }catch(e){vault.forget(owner);await removeImageIfUnused("spielhafen-dune:2").catch(()=>{});throw e;}
      try{await controlDune(world,"start",cmd.token);}
      finally{await controlDune(world,"stop");}
    }else{
      if(!world)throw userError("Dune zuerst einrichten.");
      if(cmd.action==="token"){
        if(!["created","exited"].includes((await duneState(world)).state))throw userError("Dune zuerst stoppen.");
        vault.saveDune(world.owner,cmd.token);
      }else await controlDune(world,cmd.action,["start","update"].includes(cmd.action)?vault.readBytes("dune-account",world.owner)?.toString():undefined);
    }
    return {ok:true};
  }finally{duneBusy=false;}
});
const TAILSCALE_CONTAINER="spielhafen-tailscale";
const TAILSCALE_IMAGE="tailscale/tailscale:latest";
const TAILSCALE_STATE_VOLUME="spielhafen-tailscale-state";
const PLAYIT_CONTAINER="spielhafen-playit";
const PLAYIT_IMAGE="ghcr.io/playit-cloud/playit-agent:latest";
function storedProfile(){ return get<SetupProfile>("setup"); }
function inContainer(){ return process.env.PANEL_IN_CONTAINER==="1"||existsSync("/.dockerenv"); }
function detectRequestAccess(req:FastifyRequest):AccessMode{
  const header=String(req.headers.host??"").trim().toLowerCase();
  if(!header) return "local";
  const hostname=header.startsWith("[")?header.slice(0,header.indexOf("]")+1):header.split(":")[0];
  if(hostname==="127.0.0.1"||hostname==="localhost"||hostname==="[::1]"||hostname==="::1") return "local";
  if(lanAddresses().includes(hostname)) return "lan";
  return "domain";
}
let dockerStatusCache:{at:number;reachable:boolean;version?:string;error?:string}|undefined;
async function dockerStatus(){
  if(dockerStatusCache && Date.now()-dockerStatusCache.at<5000) return dockerStatusCache;
  let result:{at:number;reachable:boolean;version?:string;error?:string};
  try{
    const {stdout}=await execFileAsync("docker",["version","--format","{{.Server.Version}}"],{timeout:5000,windowsHide:true});
    result={at:Date.now(),reachable:true,version:String(stdout).trim()||undefined};
  }catch{
    result={at:Date.now(),reachable:false,error:"Docker antwortet nicht."};
  }
  dockerStatusCache=result; return result;
}
function invalidateDockerStatus(){ dockerStatusCache=undefined; }
async function dockerCli(args:string[],opts:{timeout?:number;env?:NodeJS.ProcessEnv}={}){
  return await execFileAsync("docker",args,{timeout:opts.timeout??30000,maxBuffer:4*1024*1024,windowsHide:true,env:opts.env??process.env});
}
const PANEL_UPDATE_IMAGE="ghcr.io/unddasnoch/spielhafen:1.25.0";
type PanelContainerInspect={
  Name:string;Config:{Image:string;Env?:string[];Cmd?:string[]|null;Entrypoint?:string[]|null;Labels?:Record<string,string>;User?:string;WorkingDir?:string};
  HostConfig:{Binds?:string[];GroupAdd?:string[];NetworkMode?:string;Privileged?:boolean;Init?:boolean;RestartPolicy?:{Name?:string;MaximumRetryCount?:number};PortBindings?:Record<string,{HostIp?:string;HostPort?:string}[]|null>};
  Mounts?:{Type:string;Name?:string;Source?:string;Destination:string;RW:boolean}[];
};
async function panelContainer(){
  if(!inContainer())return undefined;
  const rows=JSON.parse((await dockerCli(["inspect",process.env.HOSTNAME!])).stdout) as PanelContainerInspect[];
  return rows[0];
}
app.get("/api/panel-update",async()=>{
  const current=await panelContainer().catch(()=>undefined);
  const supported=!!current&&current.Config.Image.toLowerCase().startsWith("ghcr.io/unddasnoch/spielhafen");
  return {supported,currentImage:current?.Config.Image??null,image:PANEL_UPDATE_IMAGE};
});
app.post("/api/panel-update",async()=>{
  const current=await panelContainer();
  if(!current||!current.Config.Image.toLowerCase().startsWith("ghcr.io/unddasnoch/spielhafen"))
    throw userError("Panel-Selbstupdate ist nur mit dem öffentlichen GHCR-Image verfügbar.",{hint:"Bei einer lokalen Quellcode-Installation bitte git pull und das Panel manuell neu starten."});
  const name=current.Name.replace(/^\/+/,"");
  const oldName=`${name}-rollback-${randomUUID().slice(0,8)}`;
  await dockerCli(["pull",PANEL_UPDATE_IMAGE],{timeout:1800000});
  const args=["create","--name",name];
  for(const [key,value] of Object.entries(current.Config.Labels??{}))args.push("--label",`${key}=${value}`);
  for(const value of current.Config.Env??[])args.push("--env",value);
  for(const mount of current.Mounts??[]){
    if(!mount.Source&&!mount.Name)continue;
    args.push("--volume",`${mount.Source??mount.Name}:${mount.Destination}${mount.RW?"":":ro"}`);
  }
  for(const group of current.HostConfig.GroupAdd??[])args.push("--group-add",group);
  if(current.Config.User)args.push("--user",current.Config.User);
  if(current.Config.WorkingDir)args.push("--workdir",current.Config.WorkingDir);
  if(current.Config.Entrypoint?.length)args.push("--entrypoint",current.Config.Entrypoint[0]);
  if(current.HostConfig.NetworkMode&&current.HostConfig.NetworkMode!=="default")args.push("--network",current.HostConfig.NetworkMode);
  if(current.HostConfig.Privileged)args.push("--privileged");
  if(current.HostConfig.Init)args.push("--init");
  const policy=current.HostConfig.RestartPolicy;
  if(policy?.Name)args.push("--restart",policy.MaximumRetryCount?`${policy.Name}:${policy.MaximumRetryCount}`:policy.Name);
  for(const [containerPort,bindings] of Object.entries(current.HostConfig.PortBindings??{}))
    for(const binding of bindings??[])args.push("--publish",`${binding.HostIp?`${binding.HostIp}:`:""}${binding.HostPort}:${containerPort}`);
  args.push(PANEL_UPDATE_IMAGE,...(current.Config.Cmd??[]));
  await dockerCli(["rename",name,oldName]);
  let replacement="";
  try{
    replacement=(await dockerCli(args,{timeout:120000})).stdout.trim();
    await dockerCli(["start",replacement],{timeout:30000});
    for(let i=0;i<30;i++){
      await new Promise(resolve=>setTimeout(resolve,2000));
      const state=JSON.parse((await dockerCli(["inspect",replacement])).stdout)[0]?.State;
      if(state?.Health?.Status==="healthy"||(!state?.Health&&state?.Running))break;
      if(state?.Health?.Status==="unhealthy"||state?.Running===false)throw Error("Neuer Panel-Container wurde nicht gesund.");
      if(i===29)throw Error("Neuer Panel-Container wurde nicht rechtzeitig gesund.");
    }
    await dockerCli(["stop","--time","10",oldName],{timeout:30000}).catch(()=>{});
    await dockerCli(["rm",oldName],{timeout:30000}).catch(()=>{});
    return {ok:true,reconnect:true};
  }catch(error){
    if(replacement)await dockerCli(["rm","-f",replacement],{timeout:30000}).catch(()=>{});
    await dockerCli(["rename",oldName,name],{timeout:30000}).catch(()=>{});
    throw Error(`Panel-Update fehlgeschlagen; die bisherige Installation bleibt aktiv. ${error instanceof Error?error.message:"Docker-Fehler"}`);
  }
});
function redactSecrets(text:string,secrets:string[]=[]){
  let out=text;
  for(const secret of secrets){ if(secret&&secret.length>=4) out=out.split(secret).join("[ausgeblendet]"); }
  return out
    .replace(/((?:SECRET_KEY|TS_AUTHKEY|TS_AUTH_KEY|AUTHKEY|PASSWORD|TOKEN)\s*[=:]\s*)\S+/gi,"$1[ausgeblendet]")
    .replace(/tskey-[A-Za-z0-9_-]+/g,"tskey-[ausgeblendet]");
}
async function containerStatus(name:string):Promise<{exists:boolean;state:string;running:boolean}>{
  try{
    const {stdout}=await dockerCli(["inspect","--format","{{.State.Status}}",name],{timeout:5000});
    const state=String(stdout).trim()||"unknown";
    return {exists:true,state,running:state==="running"};
  }catch(e){
    const msg=String((e as {stderr?:string;message?:string}).stderr??(e as Error).message??"");
    if(/No such (object|container)/i.test(msg)) return {exists:false,state:"none",running:false};
    return {exists:false,state:"unknown",running:false};
  }
}
async function containerLogs(name:string,lines=25,secrets:string[]=[]){
  try{
    const r=await dockerCli(["logs","--tail",String(lines),name],{timeout:6000});
    return redactSecrets(`${r.stdout??""}${r.stderr??""}`.trim(),secrets).slice(-4000);
  }catch(e){
    const r=e as {stdout?:string;stderr?:string};
    return redactSecrets(`${r.stdout??""}${r.stderr??""}`.trim(),secrets).slice(-4000);
  }
}
function firstIpv4(text:string){
  for(const line of String(text).split(/\r?\n/)){
    const match=/(\d{1,3}(?:\.\d{1,3}){3})/.exec(line);
    if(match&&classifyIpv4(match[1])!=="invalid") return match[1];
  }
  return null;
}
async function detectTailscaleIp(containerRunning?:boolean):Promise<string|null>{
  if(containerRunning!==false){
    try{
      const r=await dockerCli(["exec",TAILSCALE_CONTAINER,"tailscale","ip","-4"],{timeout:4000});
      const ip=firstIpv4(r.stdout??"");
      if(ip) return ip;
    }catch{}
  }
  try{
    const r=await execFileAsync("tailscale",["ip","-4"],{timeout:3000,windowsHide:true});
    return firstIpv4(r.stdout??"");
  }catch{ return null; }
}
async function relayStatus(includeLogs=true){
  const docker=await dockerStatus();
  const secret=vault.read("playit-agent-secret","global");
  const state=docker.reachable?await networkService(PLAYIT_CONTAINER,PLAYIT_IMAGE):null;
  const logs=includeLogs&&state?.exists?await containerLogs(PLAYIT_CONTAINER,25,secret?[secret]:[]):"";
  const started=!!secret&&!!state?.running&&state.id===get<string>("setupRelayStarted");
  return {dockerReachable:docker.reachable,secretStored:Boolean(secret),container:state?.state??"unknown",running:!!state?.running,started,logs,containerName:PLAYIT_CONTAINER,image:PLAYIT_IMAGE};
}
async function vpnStatus(){
  const docker=await dockerStatus();
  const key=vault.read("tailscale-auth-key","global");
  const state=await containerStatus(TAILSCALE_CONTAINER);
  const logs=state.exists?await containerLogs(TAILSCALE_CONTAINER,25,key?[key]:[]):"";
  const ip=await detectTailscaleIp(state.exists?state.running:undefined);
  return {dockerReachable:docker.reachable,automatic:process.platform==="linux"&&(inContainer()||existsSync("/dev/net/tun")),tailscale:{container:state.exists?state.state:"none",running:state.running,ip,keyStored:Boolean(key),logs,containerName:TAILSCALE_CONTAINER,image:TAILSCALE_IMAGE},zerotier:{automatic:false}};
}
let publicIpCache:{at:number;value:PublicIpInfo}|undefined;
async function detectPublicIp():Promise<PublicIpInfo|null>{
  if(process.env.PANEL_SKIP_NET_CHECKS==="1") return null;
  if(publicIpCache && Date.now()-publicIpCache.at<300000) return publicIpCache.value;
  let value:PublicIpInfo;
  try{
    const r=await fetch("https://api.ipify.org",{signal:AbortSignal.timeout(4000)});
    if(!r.ok) throw Error("HTTP "+r.status);
    const ip=(await r.text()).trim();
    const kind=classifyIpv4(ip);
    if(kind==="invalid") throw Error("keine IPv4-Adresse");
    value={ip,kind};
  }catch(e){
    value={ip:null,kind:"unknown",error:e instanceof Error&&e.name==="TimeoutError"?"Zeitüberschreitung":"keine Antwort"};
  }
  publicIpCache={at:Date.now(),value}; return value;
}
function withTimeout<T>(promise:Promise<T>,ms:number):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("Zeitüberschreitung")),ms);
    timer.unref();
    promise.then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});
  });
}
async function resolveSetupHost(host:string){
  const parsed=normalizeHost(host);
  if(!parsed) return undefined;
  const hostname=parsed.split(":")[0];
  if(classifyIpv4(hostname)!=="invalid") return hostname;
  if(process.env.PANEL_SKIP_NET_CHECKS==="1") return undefined;
  try{
    const result=await withTimeout(lookup(hostname,{family:4}),2500);
    return result.address;
  }catch{ return undefined; }
}
async function checkVpsHost(host?:string):Promise<VpsCheck|undefined>{
  if(!host) return undefined;
  const address=await resolveSetupHost(host);
  return address?{host,resolved:true,address}:{host,resolved:false};
}
async function checkDomainHost(host?:string):Promise<DomainCheck|undefined>{
  if(!host) return undefined;
  const address=await resolveSetupHost(host);
  let https=false;
  if(process.env.PANEL_SKIP_NET_CHECKS!=="1"){
    try{
      const r=await fetch(`https://${host}`,{method:"HEAD",redirect:"manual",signal:AbortSignal.timeout(4500)});
      https=r.status>=100;
    }catch{}
  }
  return address?{host,resolved:true,address,https}:{host,resolved:false,https};
}
const setupDraftSchema=z.strictObject({
  step:z.enum(["path","configure","check"]),path:z.enum(["local","vpn","relay","cgnat","fleet"]),
  access:accessModeSchema,vpnPanel:z.boolean().optional(),https:z.boolean().optional(),vpnProvider:vpnProviderSchema,vpnAddress:z.string().regex(/^[0-9.]{0,15}$/),
  publicHost:z.string().regex(/^[a-zA-Z0-9.-]{0,255}$/),vpsHost:z.string().regex(/^[a-zA-Z0-9.-]{0,255}$/)
});
app.get("/api/setup/draft",async req=>({
  draft:get("setupPending")?get("setupDraft"):null,detected:detectRequestAccess(req)
}));
app.post("/api/setup/draft",async req=>{
  if(!get("setupPending")||storedProfile()?.completed)throw userError("Einrichtung bereits abgeschlossen.");
  const draft=setupDraftSchema.parse(req.body);
  set("setupDraft",draft);
  return {ok:true};
});
app.get("/api/setup/network",async()=>{
  const [servers,relay,vpn]=await Promise.all([serverCounts(),containerStatus(PLAYIT_CONTAINER),containerStatus(TAILSCALE_CONTAINER)]);
  const profile=storedProfile();
  return {profile,servers,at:Date.now(),relay:relay.state,tailscale:vpn.state,
    panel:{bind:listenHost,port,container:inContainer(),publishedBind:process.env.PANEL_PUBLIC_BIND||null,publishedPort:process.env.PANEL_PUBLIC_PORT||null},
    fleet:nodeList().filter(n=>n.online).length+Number(!!localLink()&&linkConnected),
    targets:relayTargets().filter(p=>p.address).length};
});
app.get("/api/setup/profile",async()=>({
  profile:storedProfile()??null,
  resetRequiresFactor:!!get<TwoFactorRecord>(factorKey())?.enabled,
  relaySecretStored:Boolean(vault.read("playit-agent-secret","global")),
  tailscaleKeyStored:Boolean(vault.read("tailscale-auth-key","global")),
}));
app.post("/api/setup/reset",async(req,reply)=>{
  const body=z.strictObject({confirm:z.literal("RESET"),password:z.string().min(1).max(256),factor:z.string().max(40).optional()}).parse(req.body);
  if(!storedProfile()?.completed||step||moving||writerCount>1||publishing||claiming||duneBusy||softwareBusy)
    throw userError("Laufende Vorgänge zuerst abschließen.");
  if(!isAllowedHost(req.headers.host??"",allowedHostSet({path:"local",access:"local",completed:false},true)))
    throw userError("Öffne das Panel zuerst über die lokale Adresse.");
  const keys=throttleKeys(req,"setup-reset");
  const wait=throttleWait(keys);
  if(wait)return tooManyAttempts(reply,wait);
  try{
    checkAdminPassword(body.password);
    const factor=get<TwoFactorRecord>(factorKey());
    if(factor?.enabled&&!verifySecondFactor(factor,body.factor??"").ok)throw userError("Zwei-Faktor-Code prüfen.");
  }catch(error){throttleFail(keys);throw error;}
  const dir=join(data,"maintenance");
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(!lstatSync(dir).isDirectory())throw userError("Sicherungsverzeichnis prüfen.");
  const file=join(dir,`before-reset-${randomUUID()}.db`);
  db.prepare("VACUUM INTO ?").run(file);
  chmodSync(file,0o600);
  const copy=new DatabaseSync(file,{readOnly:true});
  try{
    if(copy.prepare("PRAGMA integrity_check").get()?.integrity_check!=="ok")throw userError("Sicherung fehlerhaft.");
  }finally{copy.close();}
  db.exec("BEGIN IMMEDIATE");
  try{
    db.exec(`DELETE FROM settings WHERE k IN ('admin','setup','setupDraft','setupPending','networkChoices','contact','sessions','session','panelMembers','memberSessions','twoFactor') OR k LIKE 'twoFactor:%';
      DELETE FROM secrets WHERE kind IN ('panel-totp','panel-member-totp');`);
    issueSetupCode();
    db.exec("COMMIT");
  }catch(error){
    db.exec("ROLLBACK");
    code="";expires=0;rmSync(setupCodeFile,{force:true});
    throw error;
  }
  accountGeneration++;
  loginChallenges.clear();pendingTotp.clear();claim=undefined;relayCache=undefined;
  reply.clearCookie("sid",{path:"/"});
  return {ok:true};
});
app.post("/api/setup/profile",async req=>{
  const body=z.strictObject({
    path:setupPathSchema,access:accessModeSchema,publicHost:z.string().max(255).optional(),vpsHost:z.string().max(255).optional(),
    vpnProvider:vpnProviderSchema.optional(),vpnAddress:z.string().max(255).optional(),vpnPanel:z.boolean().optional(),
  }).parse(req.body);
  let publicHost:string|undefined;
  if(body.publicHost?.trim()){
    const normalized=normalizeHost(body.publicHost);
    if(!normalized) throw userError("Domain ungültig.",{hint:"Domain ohne http://, Pfad oder Leerzeichen eintragen, z. B. panel.deinedomain.de."});
    publicHost=normalized;
  }
  let vpsHost:string|undefined;
  if(body.vpsHost?.trim()){
    const normalized=normalizeHost(body.vpsHost);
    if(!normalized) throw userError("Server-/VPS-Adresse ungültig.",{hint:"IPv4-Adresse (z. B. 203.0.113.10) oder Hostname (z. B. vps.example.de) ohne http:// oder Pfad eintragen."});
    vpsHost=normalized;
  }
  if(body.access==="domain"&&!publicHost) throw userError("Domain fehlt für den Zugriff über Domain / HTTPS.",{hint:"Domain eintragen (z. B. panel.deinedomain.de) oder Zugriff „Heimnetz (LAN)“ bzw. „Nur dieser PC“ wählen."});
  const previous=storedProfile();
  if(body.path==="relay"&&!(await relayStatus(false)).started)
    throw userError("Bitte zuerst den playit.gg-Relay-Agenten starten.",{hint:"Unter playit.gg den Agenten starten und den Status erneut prüfen."});
  const details:SetupProfileDetails={...(previous?.details??{})};
  if(body.path==="vpn")details.vpnPanel=body.vpnPanel??previous?.details?.vpnPanel??false;
  if(body.vpnProvider) details.vpnProvider=body.vpnProvider;
  if(body.vpnAddress!==undefined){
    const value=body.vpnAddress.trim();
    if(!value) delete details.vpnAddress;
    else if(classifyIpv4(value)==="invalid") throw userError("VPN-Adresse ungültig.",{hint:"Eine IPv4-Adresse eintragen, z. B. 100.64.0.5 (Tailscale) oder 10.147.20.5 (ZeroTier)."});
    else details.vpnAddress=value;
  }
  const profile:SetupProfile={path:body.path,access:body.access,...(publicHost?{publicHost}:{}),...(vpsHost?{vpsHost}:{}),
    ...(Object.keys(details).length?{details}:{}),completed:true,completedAt:previous?.completedAt??new Date().toISOString(),...(previous?.migrated?{migrated:true}:{})};
  const nextHosts=allowedHostSet(profile,false);
  if(!isAllowedHost(req.headers.host??"",nextHosts)||!isAllowedHost(new URL(req.headers.origin!).host,nextHosts))
    throw userError("Diese Änderung würde den aktuellen Panelzugriff sperren.",{hint:"Öffne das Panel zuerst über eine Adresse, die nach dem Speichern erlaubt bleibt."});
  db.exec("BEGIN IMMEDIATE");
  try{
    set("setup",profile);
    const prior=get<{methods:string[];fleetRole:string}>("networkChoices");
    const method=body.path==="vpn"?body.vpnProvider??"tailscale":body.path==="relay"?"playit":isVpsPath(body.path)?"frp":undefined;
    set("networkChoices",{location:"panel-host",panelAccess:body.access,gameAccess:"per-server",
      methods:[...new Set([...(prior?.methods??[]),...(method?[method]:[])])],
      fleetRole:body.path==="fleet"?(localLink()?"host":"controller"):prior?.fleetRole??"none"});
    db.exec("DELETE FROM settings WHERE k IN ('setupDraft','setupPending'); COMMIT");
  }catch(e){db.exec("ROLLBACK");throw e;}
  return {ok:true,profile};
});
function dockerFixAction(){
  if(inContainer()) return undefined;
  if(process.platform==="win32") return {label:"Docker Desktop starten",explanation:"Das Panel startet Docker Desktop auf diesem PC und wartet bis zu 30 Sekunden, bis Docker antwortet. Sonst wird nichts verändert."};
  if(process.platform==="linux") return {label:"Docker starten",explanation:"Das Panel führt „systemctl start docker“ aus und wartet bis zu 30 Sekunden, bis Docker antwortet. Dafür braucht der Panel-Benutzer die nötigen Rechte."};
  return undefined;
}
app.get("/api/setup/check",async req=>{
  const q=z.object({path:setupPathSchema.optional(),access:accessModeSchema.optional(),publicHost:z.string().max(255).optional(),vpsHost:z.string().max(255).optional(),
    vpnProvider:vpnProviderSchema.optional(),vpnAddress:z.string().max(255).optional(),vpnPanel:z.enum(["true","false"]).optional()}).parse(req.query);
  const profile=storedProfile();
  const path:SetupPath=q.path??profile?.path??"local";
  const detected=detectRequestAccess(req);
  const access:AccessMode=q.access??profile?.access??detected;
  const publicHost=access==="domain"||path==="vps-panel"?normalizeHost(q.publicHost??profile?.publicHost??"")??undefined:undefined;
  const vpsHost=isVpsPath(path)||path==="server"?normalizeHost(q.vpsHost??profile?.vpsHost??"")??undefined:undefined;
  const vpnProvider:VpnProvider|undefined=q.vpnProvider??profile?.details?.vpnProvider;
  const vpnAddress=String(q.vpnAddress!==undefined?q.vpnAddress:(profile?.details?.vpnAddress??"")).trim()||undefined;
  const local=path!=="fleet"&&path!=="server";
  const vpnPanel=q.vpnPanel!==undefined?q.vpnPanel==="true":profile?.details?.vpnPanel??!!profile?.details?.vpnAddress;
  if(local)invalidateDockerStatus();
  const [docker,publicIp,vpsCheck,domainCheck]=await Promise.all([local?dockerStatus():undefined,path==="ipv4"?detectPublicIp():null,checkVpsHost(vpsHost),checkDomainHost(publicHost)]);
  const inspect=async(args:string[])=>(await dockerCli(args,{timeout:5000})).stdout.trim();
  const engine=docker?.reachable?await inspect(["info","--format","{{.OSType}} {{.Architecture}} {{.MemTotal}}"]).catch(()=>""):"";
  const [engineOS,cpu,ram]=engine.split(" ");
  const relaySecretStored=path==="relay"?Boolean(vault.read("playit-agent-secret","global")):undefined;
  const relayAgent=path==="relay"?await networkService(PLAYIT_CONTAINER,PLAYIT_IMAGE).catch(()=>undefined):undefined;
  const tailscaleIp=path==="vpn"&&vpnProvider!=="zerotier"?(await detectTailscaleIp(undefined))??undefined:undefined;
  const dataWritable=await writable(data);
  let freeDiskGiB:number|null=null;
  try{const stats=statfsSync(data);freeDiskGiB=(Number(stats.bavail)*Number(stats.bsize))/(1024**3);}catch{}
  const lanIps=lanAddresses();
  const input:CheckInput={path,access,platform:process.platform,arch:cpu||process.arch,engineOS,
    fleetOnline:path==="fleet"?nodeList().filter(n=>n.online).length+Number(!!localLink()&&linkConnected):undefined,
    vpnDetected:!!vpnAddress&&(tailscaleIp===vpnAddress||Object.values(networkInterfaces()).some(list=>list?.some(i=>i.address===vpnAddress))),
    docker:{reachable:!!docker?.reachable,version:docker?.version,error:docker?.error},
    totalMemoryMiB:Math.round((Number(ram)||totalmem())/(1024*1024)),freeDiskGiB,dataWritable,dataDir:absolutePath(data),port,
    inContainer:inContainer(),listenHost,publicBind:process.env.PANEL_PUBLIC_BIND||undefined,lanIps,publicHost,vpsHost,publicIp,vpsCheck,domainCheck,tls:isHttps(req),
    vpnProvider,vpnAddress,tailscaleIp,relaySecretStored,relayAgentRunning:relayAgent?.running&&(!get("setupPending")||relayAgent.id===get<string>("setupRelayStarted"))};
  const report=evaluateChecks(input);
  await storageChecks(report,data,keyPath(data),inContainer(),local,inspect);
  if(docker?.reachable&&!engineOS){
    report.info.push({id:"engine",tone:"neutral",title:"Containerplattform unbekannt",detail:"Plattformprüfung ausstehend. Docker-Berechtigungen prüfen und erneut testen."});
    report.blocker=true;report.unverified=true;
  }
  const fix=!local||docker?.reachable?undefined:dockerFixAction();
  return {...report,path,access,detectedAccess:detected,publicHost:publicHost??null,vpsHost:vpsHost??null,vpnProvider:vpnProvider??null,vpnAddress:vpnAddress??null,
    tailscaleIp:tailscaleIp??null,recommendedPath:recommendPath(publicIp),urls:panelUrls({access,port,lanIps,publicHost,vpnAddress:vpnPanel?vpnAddress:undefined,vpnProvider}),
    lanIps,currentHost:String(req.headers.host??""),actions:fix?{startDocker:fix}:{}};
});

// ---------- Relay-Host (playit.gg), privates VPN (Tailscale) und Reparatur-Aktionen ----------
app.post("/api/setup/relay-secret",async req=>{
  const {secret}=z.strictObject({secret:z.string().min(1).max(4096)}).parse(req.body);
  try{ vault.save("playit-agent-secret","global",secret.trim()); }
  catch{ throw userError("playit.gg Agent-Secret ungültig.",{hint:"Bei playit.gg unter Download → Other → Start Docker setup nur den Wert hinter SECRET_KEY= kopieren."}); }
  set("setupRelayStarted","key-changed");
  return {ok:true,secretStored:true};
});
app.get("/api/relay/status",async req=>await relayStatus((req.query as {brief?:string}).brief!=="1"));
let claim:{code:string;session:string;expires:number}|undefined;
let claiming=false;
app.post("/api/relay/claim",async req=>{
  const {begin}=z.strictObject({begin:z.boolean()}).parse(req.body);
  const session=sha(req.cookies.sid!);
  if(claiming)throw userError("Verknüpfung läuft.");
  claiming=true;
  try{
    if(begin){
      if(vault.read("playit-agent-secret","global"))throw Error();
      claim={code:randomBytes(8).toString("hex"),session,expires:Date.now()+600000};
    }
    if(!claim||claim.session!==session||claim.expires<Date.now())throw Error();
    const state=await claimStatus(claim.code);
    if(state==="UserRejected"){claim=undefined;throw Error();}
    if(state!=="UserAccepted")return begin?{url:`https://playit.gg/claim/${claim.code}`}:{waiting:true};
    const linked=await exchangeClaim(claim.code);
    if(vault.read("playit-agent-secret","global"))throw Error();
    vault.save("playit-agent-secret","global",linked.secret);
    set("setupRelayStarted","key-changed");
    set("automaticRelay",{id:linked.id,excluded:allManagedTargets().map(t=>t.server.owner)});
    claim=undefined;
    return {linked:true};
  }catch{throw userError("playit.gg-Verknüpfung fehlgeschlagen. Bitte erneut verbinden.");}
  finally{claiming=false;}
});
app.post("/api/relay/start",async req=>{
  const body=z.strictObject({secret:z.string().max(4096).optional()}).parse(req.body??{});
  const docker=await dockerStatus();
  if(!docker.reachable) throw userError("Docker ist nicht erreichbar – der Relay-Agent kann nicht starten.",{hint:"Unter „System“ den Systemcheck öffnen und Docker starten. Läuft das Panel im Container, muss /var/run/docker.sock eingebunden sein."});
  const newSecret=body.secret?.trim();
  const existing=await networkService(PLAYIT_CONTAINER,PLAYIT_IMAGE);
  if(newSecret){
    set("automaticRelay",null);
    try{ vault.save("playit-agent-secret","global",newSecret); }
    catch{ throw userError("playit.gg Agent-Secret ungültig.",{hint:"Secret ohne Leerzeichen und vollständig von playit.gg kopieren."}); }
  }
  const secret=vault.read("playit-agent-secret","global");
  if(!secret) throw userError("playit.gg Agent-Secret fehlt.",{hint:"Auf playit.gg anmelden, einen Agenten anlegen, das Secret kopieren und hier speichern – es wird verschlüsselt abgelegt."});
  try{
    if(existing.exists&&!newSecret&&existing.state!=="restarting"&&get<string>("setupRelayStarted")!=="key-changed"){
      if(!existing.running) await dockerCli(["start",existing.id],{timeout:30000});
    }else{
      if(existing.exists) await dockerCli(["rm","-f",existing.id],{timeout:20000});
      // Secret nur über die Prozess-Umgebung (docker run -e SECRET_KEY ohne Wert) – nicht in Prozessargumenten oder Logs.
      await dockerCli(["run","-d","--name",PLAYIT_CONTAINER,"--label",`local.spielhafen.service=${PLAYIT_CONTAINER}`,"--restart","unless-stopped","--network","host","-e","SECRET_KEY",PLAYIT_IMAGE],
        {timeout:180000,env:{...process.env,SECRET_KEY:secret}});
    }
  }catch(e){
    const detail=redactSecrets(String((e as {stderr?:string}).stderr??(e as Error).message??""),[secret]);
    throw userError("Relay-Agent konnte nicht gestartet werden.",{hint:"Docker prüfen und erneut versuchen. Auf Linux nutzt der Agent --network host; unter Windows/macOS (Docker Desktop) kann das fehlschlagen.",...(/Cannot connect|permission denied/i.test(detail)?{fix:"Docker-Socket/Rechte prüfen (Systemcheck unter „System“)."}:{})});
  }
  await new Promise(resolve=>setTimeout(resolve,3000));
  const state=await networkService(PLAYIT_CONTAINER,PLAYIT_IMAGE);
  if(!state.running) throw userError("Relay-Agent ist nicht aktiv.",{hint:"Meist ist das Agent-Secret falsch oder abgelaufen. Auf playit.gg einen neuen Agenten anlegen, Secret neu speichern und erneut starten. Die Logs stehen unter „Relay-Host (playit.gg)“."});
  set("setupRelayStarted",state.id);
  return {ok:true,...await relayStatus()};
});
async function networkService(name:string,image:string){
  const state=await containerStatus(name);
  if(state.state==="unknown")throw userError("Dienststatus unbekannt. Docker prüfen.");
  if(!state.exists)return {...state,id:""};
  const {stdout}=await dockerCli(["inspect","--type","container","--format",'{{.Id}} {{.Config.Image}} {{index .Config.Labels "local.spielhafen.service"}}',name]);
  const [id,source,owner]=stdout.trim().split(" ");
  if(source!==image||owner!==name||!/^[a-f0-9]{64}$/.test(id))throw userError("Dienst nicht eindeutig zugeordnet.",{hint:"Bestehenden Container in Docker prüfen. Er bleibt unverändert."});
  return {...state,id};
}
app.post("/api/relay/stop",async()=>{
  const state=await networkService(PLAYIT_CONTAINER,PLAYIT_IMAGE);
  if(state.exists&&state.running){
    try{ await dockerCli(["stop",state.id],{timeout:30000}); }
    catch{ throw userError("Relay-Agent konnte nicht gestoppt werden.",{hint:"Docker prüfen (Systemcheck unter „System“) und erneut versuchen."}); }
  }
  if(get<string>("setupRelayStarted")!=="key-changed")set("setupRelayStarted","");
  return {ok:true,...await relayStatus()};
});
app.get("/api/vpn/status",async()=>await vpnStatus());
app.post("/api/vpn/tailscale/connect",async req=>{
  const body=z.strictObject({authKey:z.string().max(4096).optional()}).parse(req.body??{});
  const docker=await dockerStatus();
  if(!docker.reachable) throw userError("Docker ist nicht erreichbar – Tailscale kann nicht gestartet werden.",{hint:"Unter „System“ den Systemcheck öffnen und Docker starten."});
  const newKey=body.authKey?.trim();
  const existing=await networkService(TAILSCALE_CONTAINER,TAILSCALE_IMAGE);
  if(newKey){
    try{ vault.save("tailscale-auth-key","global",newKey); }
    catch{ throw userError("Tailscale Auth-Key ungültig.",{hint:"Der Key beginnt mit „tskey-“ und enthält keine Leerzeichen. Im Tailscale-Admin unter Settings → Keys erzeugen."}); }
  }
  const key=vault.read("tailscale-auth-key","global");
  if(!key) throw userError("Tailscale Auth-Key fehlt.",{hint:"Im Tailscale-Admin (login.tailscale.com/admin/settings/keys) einen Auth-Key erzeugen (am besten wiederverwendbar) und hier einfügen."});
  if(process.platform!=="linux"||!inContainer()&&!existsSync("/dev/net/tun"))throw userError("Tailscale bitte direkt auf dem Host einrichten.");
  try{
    if(existing.exists) await dockerCli(["rm","-f",existing.id],{timeout:20000});
    try{ await dockerCli(["volume","create",TAILSCALE_STATE_VOLUME],{timeout:10000}); }catch{}
    await dockerCli(["run","-d","--name",TAILSCALE_CONTAINER,"--label",`local.spielhafen.service=${TAILSCALE_CONTAINER}`,"--restart","unless-stopped","--network","host","--cap-add","NET_ADMIN","--cap-add","NET_RAW","-e","TS_USERSPACE=false",
      "--device","/dev/net/tun:/dev/net/tun","-e","TS_AUTHKEY","-e","TS_STATE_DIR=/var/lib/tailscale","-e","TS_HOSTNAME=spielhafen",
      "-v",`${TAILSCALE_STATE_VOLUME}:/var/lib/tailscale`,TAILSCALE_IMAGE],
      {timeout:240000,env:{...process.env,TS_AUTHKEY:key}});
  }catch(e){
    throw userError("Tailscale-Container konnte nicht gestartet werden.",{hint:"Der Tailscale-Container braucht Linux mit /dev/net/tun und NET_ADMIN – unter Windows/macOS (Docker Desktop) klappt das meist nicht. Alternative: Tailscale direkt auf dem Host installieren und die VPN-Adresse manuell eintragen."});
  }
  let state=await containerStatus(TAILSCALE_CONTAINER);
  let ip:string|null=null;
  for(let i=0;i<8;i++){
    await new Promise(resolve=>setTimeout(resolve,1500));
    state=await containerStatus(TAILSCALE_CONTAINER);
    if(!state.running) break;
    ip=await detectTailscaleIp(true);
    if(ip) break;
  }
  const status=await vpnStatus();
  if(!state.running) throw userError("Tailscale-Container ist nicht aktiv.",{hint:"Meist ist der Auth-Key ungültig oder abgelaufen. Im Tailscale-Admin einen neuen Key erzeugen und erneut verbinden. Die Logs stehen unter „Privates VPN“."});
  return {ok:true,ip:ip??status.tailscale.ip,...status};
});
app.post("/api/vpn/tailscale/disconnect",async()=>{
  const state=await networkService(TAILSCALE_CONTAINER,TAILSCALE_IMAGE);
  if(state.exists){
    try{ await dockerCli(["rm","-f",state.id],{timeout:20000}); }
    catch{ throw userError("Tailscale-Container konnte nicht entfernt werden.",{hint:"Docker prüfen (Systemcheck unter „System“) und erneut versuchen."}); }
  }
  return {ok:true,...await vpnStatus()};
});
app.post("/api/system/fix",async req=>{
  const {action}=z.strictObject({action:z.literal("start-docker")}).parse(req.body??{});
  invalidateDockerStatus();
  if((await dockerStatus()).reachable) return {ok:true,alreadyRunning:true,message:"Docker läuft bereits."};
  if(inContainer()) throw userError("Docker ist nicht erreichbar.",{hint:"Das Panel läuft selbst in einem Container und kann den Docker-Daemon auf dem Host nicht starten. Auf dem Host starten (Linux: sudo systemctl start docker; Windows/macOS: Docker Desktop öffnen) und prüfen, ob /var/run/docker.sock eingebunden ist.",fix:"Auf dem Host: sudo systemctl start docker"});
  if(process.platform==="win32"){
    const candidates=[join(process.env.ProgramFiles??"C:\\Program Files","Docker","Docker","Docker Desktop.exe"),join(process.env.LOCALAPPDATA??"","Programs","Docker","Docker","Docker Desktop.exe")].filter(Boolean);
    const exe=candidates.find(path=>existsSync(path));
    if(!exe) throw userError("Docker Desktop wurde auf diesem PC nicht gefunden.",{hint:"Installiere Docker Desktop oder starte es manuell und klicke danach auf „Erneut prüfen“."});
    try{ spawn(exe,[],{detached:true,stdio:"ignore"}).unref(); }
    catch{ throw userError("Docker Desktop konnte nicht gestartet werden.",{hint:"Starte Docker Desktop manuell über das Startmenü und klicke danach auf „Erneut prüfen“."}); }
  }else if(process.platform==="linux"){
    try{ await execFileAsync("systemctl",["start","docker"],{timeout:15000,windowsHide:true}); }
    catch{ throw userError("Docker konnte nicht automatisch gestartet werden.",{hint:"Der Panel-Benutzer hat vermutlich keine Rechte für systemctl. Auf dem Host ausführen: sudo systemctl start docker – oder das Panel mit passenden Rechten starten.",fix:"sudo systemctl start docker"}); }
  }else{
    throw userError("Automatisches Starten von Docker wird auf diesem System nicht unterstützt.",{hint:"Starte Docker manuell (Docker Desktop bzw. Docker Engine) und klicke danach auf „Erneut prüfen“."});
  }
  for(let i=0;i<20;i++){
    await new Promise(resolve=>setTimeout(resolve,1500));
    invalidateDockerStatus();
    if((await dockerStatus()).reachable) return {ok:true,message:"Docker wurde gestartet und ist jetzt erreichbar."};
  }
  throw userError("Docker antwortet nach dem Startversuch noch nicht.",{hint:"Docker Desktop/Engine braucht manchmal länger. Warte kurz und klicke auf „Erneut prüfen“; sonst Docker manuell starten."});
});

// ---------- Live-Übersicht für die Startseite (CPU, RAM, Netzwerk, Server, Nodes) ----------
const hostMetrics=new HostMetrics();
type ServerCounts={total:number;online:number;stopped:number;unknown:number};
let serverCountsCache:{at:number;value:ServerCounts}|undefined;
let serverCountsInflight:Promise<ServerCounts>|null=null;
async function serverCounts():Promise<ServerCounts>{
  if(serverCountsCache&&Date.now()-serverCountsCache.at<2000) return serverCountsCache.value;
  if(serverCountsInflight) return serverCountsInflight;
  serverCountsInflight=(async()=>{
    const targets=allManagedTargets();
    const states=await Promise.all(targets.map(target=>managedRunningState(target)));
    const value:ServerCounts={total:targets.length,online:states.filter(s=>s==="running").length,stopped:states.filter(s=>s==="stopped").length,unknown:states.filter(s=>s==="unknown").length};
    serverCountsCache={at:Date.now(),value};
    return value;
  })();
  try{return await serverCountsInflight;}
  finally{serverCountsInflight=null;}
}
const nodeAction=z.enum(["start","stop","restart"]);
const consoleFrame=z.strictObject({server:z.uuid(),grant:z.uuid(),expires:z.int().positive(),
  commands:z.array(consoleAction).max(3),log:z.string().max(5000),output:z.string().max(2000).optional()});
const frames=new Map<string,z.infer<typeof consoleFrame>>();
const documents=new Map<string,z.infer<typeof documentFrame>>();
const edits=new Map<string,string>();
function frameFor(id:string){
  const frame=frames.get(id);
  if(frame&&frame.expires>Date.now())return frame;
  frames.delete(id);
}
const serverName=z.string().trim().min(1).max(48).regex(/^[^\x00-\x1f]+$/);
const installPort=z.int().min(1024).max(65535);
const installOffer=z.strictObject({grant:z.uuid(),port:installPort,expires:z.int().positive()});
const installPlan=z.strictObject({grant:z.uuid(),edition:z.enum(["vanilla","tmodloader","tshock"]),name:serverName});
const backupGrant=z.strictObject({server:z.uuid(),grant:z.uuid(),expires:z.int().positive(),restoreAt:z.int().positive().optional(),sql:z.boolean()});
let backupPermission:(z.infer<typeof backupGrant>&{backupId?:string;database?:string})|undefined;
function backupDatabase(owner:string){
  const engine=get<Engine>(`database:${owner}`);
  return engine?`${databaseId(owner)}:${engine}`:undefined;
}
function activeBackup(){
  if(backupPermission&&backupPermission.expires>Date.now()&&backupPermission.database===backupDatabase(backupPermission.server)){
    const {backupId,database,...view}=backupPermission;
    return view;
  }
  backupPermission=undefined;
}
const nodeCommand=z.discriminatedUnion("action",[
  z.strictObject({job:z.uuid(),server:z.uuid(),action:z.enum(["backup","restore"]),grant:z.uuid(),nonce:z.uuid()}),
  z.strictObject({job:z.uuid(),server:z.uuid(),action:z.literal("edit"),grant:z.uuid(),text:documentText,nonce:z.uuid()}),
  z.strictObject({job:z.uuid(),server:z.uuid(),action:z.literal("console"),grant:z.uuid(),command:consoleAction,nonce:z.uuid()}),
  z.strictObject({job:z.uuid(),server:z.uuid(),action:nodeAction,nonce:z.uuid()}),
  z.strictObject({job:z.uuid(),action:z.literal("install"),plan:installPlan,nonce:z.uuid()})
]);
type NodeJob=({action:z.infer<typeof nodeAction>;server:string}|{action:"install";plan:z.infer<typeof installPlan>}|
  {action:"backup"|"restore";server:string;grant:string}|
  {action:"edit";server:string;grant:string}|
  {action:"console";server:string;grant:string;command:z.infer<typeof consoleAction>})&
  {job:string;created:number;status:"queued"|"sent"|"done"|"failed"|"expired"};
const nodeJobs=new Map<string,NodeJob>();
function currentJob(id:string){
  const job=nodeJobs.get(id);
  if(job&&Date.now()-job.created>(job.status==="queued"?30000:["install","backup","restore"].includes(job.action)?3600000:180000)&&["queued","sent"].includes(job.status))job.status="expired";
  return job;
}
const reportSchema=z.strictObject({
  key:z.string().regex(/^[a-f0-9]{64}$/),
  code:z.string().regex(/^[a-f0-9]{32}$/).optional(),
  platform:z.enum(["linux","win32","darwin","freebsd"]),
  cores:z.int().min(1).max(65536),
  memory:z.int().positive(),
  free:z.int().nonnegative(),
  servers:z.array(z.strictObject({id:z.uuid(),name:z.string().max(256),game:z.string().max(256),state:z.enum(["running","stopped","unknown"])})).max(32).optional(),
  nonce:z.uuid().optional(),
  offer:installOffer.optional(),
  backup:backupGrant.optional(),
  frame:consoleFrame.optional(),
  document:documentFrame.optional(),
  result:z.strictObject({job:z.uuid(),ok:z.boolean()}).optional()
});
type FleetNode=Omit<z.infer<typeof reportSchema>,"key"|"code"|"nonce"|"result"|"frame"|"document">&{id:string;digest:string;name:string;seen:number};
const fleet=()=>get<FleetNode[]>("nodes")??[];
const digest=(key:string)=>createHash("sha256").update(key).digest("hex");
let invitation:{digest:string;name:string;expires:number}|undefined;
function nodeList(){
  const now=Date.now();
  return fleet().map(({digest,...node})=>({...node,job:currentJob(node.id),online:now>=node.seen&&now-node.seen<45000}));
}
app.get("/api/nodes",async()=>nodeList().map(node=>{
  const file=documents.get(node.id);
  return {...node,frame:node.online?frameFor(node.id):undefined,document:node.online&&file&&file.expires>Date.now()?file:undefined};
}));
app.get("/api/nodes/install",async(_,reply)=>reply.type("application/octet-stream")
  .header("Content-Disposition",'attachment; filename="spielhafen-node.sh"').send(agentInstaller()));
app.get("/api/nodes/agent",async(_,reply)=>reply.type("application/octet-stream")
  .header("Content-Disposition",'attachment; filename="spielhafen-agent.mjs"')
  .send(readFileSync("packages/system/spielhafen-agent.mjs")));
app.post("/api/nodes",async req=>{
  const password=z.string().min(1).max(256);
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("invite"),name:z.string().trim().min(1).max(48),password}),
    z.strictObject({action:z.literal("remove"),id:z.uuid(),password})
  ]).parse(req.body);
  checkAdminPassword(body.password);
  const nodes=fleet();
  if(body.action==="remove"){
    nodeJobs.delete(body.id);
    discardTransfer(body.id);
    frames.delete(body.id);
    documents.delete(body.id);
    set("nodes",nodes.filter(node=>node.id!==body.id));
    return {ok:true};
  }
  if(nodes.length>=64||nodes.some(n=>n.name.toLowerCase()===body.name.toLowerCase()))
    throw Error("Name vergeben oder Node-Limit erreicht.");
  const code=randomBytes(16).toString("hex");
  invitation={digest:digest(code),expires:Date.now()+600000,name:body.name};
  return {code};
});
app.post("/api/nodes/control",async(req,reply)=>{
  const {id,server,action}=z.strictObject({id:z.uuid(),server:z.uuid(),action:nodeAction}).parse(req.body);
  const host=nodeList().find(host=>host.id===id);
  const target=host?.servers?.find(entry=>entry.id===server);
  if(!host?.online||!target||target.state==="unknown")return forbidden(reply);
  if(host.job?.status==="queued"||host.job?.status==="sent")throw Error("Ein Vorgang läuft bereits.");
  nodeJobs.set(id,{server,action,job:randomUUID(),created:Date.now(),status:"queued"});
  return {ok:true};
});
app.post("/api/nodes/provision",async(req,reply)=>{
  const {id,plan}=z.strictObject({id:z.uuid(),plan:installPlan}).parse(req.body);
  const host=nodeList().find(host=>host.id===id);
  if(!host?.online||host.offer?.grant!==plan.grant||host.offer.expires<=Date.now())return forbidden(reply);
  if(host.job?.status==="queued"||host.job?.status==="sent")throw Error("Ein Vorgang läuft bereits.");
  nodeJobs.set(id,{action:"install",plan,job:randomUUID(),created:Date.now(),status:"queued"});
  return {ok:true};
});
app.post("/api/nodes/console",async(req,reply)=>{
  const {id,server,grant,command}=z.strictObject({id:z.uuid(),server:z.uuid(),grant:z.uuid(),command:consoleAction}).parse(req.body);
  const host=nodeList().find(host=>host.id===id);
  const frame=frameFor(id);
  if(!host?.online||frame?.grant!==grant||frame.server!==server||!frame.commands.includes(command)||
    !host.servers?.some(s=>s.id===server&&s.state==="running"))return forbidden(reply);
  if(host.job?.status==="queued"||host.job?.status==="sent")throw Error("Ein Vorgang läuft bereits.");
  nodeJobs.set(id,{action:"console",job:randomUUID(),server,grant,command,created:Date.now(),status:"queued"});
  return {ok:true};
});
app.post("/api/nodes/edit",async(req,reply)=>{
  const {id,server,grant,text}=z.strictObject({id:z.uuid(),server:z.uuid(),grant:z.uuid(),text:documentText}).parse(req.body);
  const host=nodeList().find(host=>host.id===id),file=documents.get(id);
  if(!host?.online||!file?.editable||file.grant!==grant||file.expires<=Date.now()||file.server!==server||
    !host.servers?.some(s=>s.id===server&&s.state==="stopped"))return forbidden(reply);
  if(host.job?.status==="queued"||host.job?.status==="sent")throw Error("Ein Vorgang läuft bereits.");
  const job=randomUUID();
  edits.set(job,text);
  setTimeout(()=>edits.delete(job),30000).unref();
  nodeJobs.set(id,{action:"edit",job,server,grant,created:Date.now(),status:"queued"});
  return {ok:true};
});
app.post("/api/nodes/backup",async(req,reply)=>{
  const {id,server,grant,action}=z.strictObject({id:z.uuid(),server:z.uuid(),grant:z.uuid(),action:z.enum(["backup","restore"])}).parse(req.body);
  const host=nodeList().find(host=>host.id===id),permission=host?.backup;
  if(!host?.online||!permission||permission.grant!==grant||permission.expires<=Date.now()||permission.server!==server||
    Boolean(permission.restoreAt)!==(action==="restore")||!host.servers?.some(s=>s.id===server&&s.state==="stopped"))return forbidden(reply);
  if(host.job?.status==="queued"||host.job?.status==="sent")throw Error("Ein Vorgang läuft bereits.");
  nodeJobs.set(id,{action,job:randomUUID(),server,grant,created:Date.now(),status:"queued"});
  return {ok:true};
});
app.post("/api/agent/report",{bodyLimit:196608},async(req,reply)=>{
  const parsed=reportSchema.safeParse(req.body);
  if(!parsed.success||parsed.data.free>parsed.data.memory)return reply.code(400).send({ok:false});
  const {code,key,nonce,result,frame,document,...metrics}=parsed.data;
  const nodes=fleet(),hash=digest(key),seen=Date.now();
  const node=nodes.find(n=>n.digest===hash);
  if(code){
    if(node||!invitation||invitation.expires<=seen||digest(code)!==invitation.digest)return forbidden(reply);
    nodes.push({...metrics,id:randomUUID(),digest:hash,name:invitation.name,seen});
    invitation=undefined;
  }else{
    if(!node)return forbidden(reply);
    if(seen-node.seen<5000&&seen>=node.seen&&!result)return {ok:true};
    Object.assign(node,metrics,{seen,servers:metrics.servers,offer:metrics.offer,backup:metrics.backup});
    if(frame&&frame.expires>seen&&metrics.servers?.some(s=>s.id===frame.server)){
      frames.set(node.id,frame);
      setTimeout(()=>{if(frames.get(node.id)===frame)frames.delete(node.id);},Math.min(45000,frame.expires-seen)).unref();
    }else frames.delete(node.id);
    if(document&&document.expires>seen&&metrics.servers?.some(s=>s.id===document.server&&s.state==="stopped")){
      documents.set(node.id,document);
      setTimeout(()=>{if(documents.get(node.id)===document)documents.delete(node.id);},Math.min(45000,document.expires-seen)).unref();
    }else documents.delete(node.id);
    const job=currentJob(node.id);
    if((job?.action==="backup"||job?.action==="restore")&&job.status==="queued"&&
      (job.grant!==node.backup?.grant||node.backup.expires<=seen||!node.servers?.some(s=>s.id===job.server&&s.state==="stopped")))
      job.status="expired";
    if(job?.action==="edit"&&job.status==="queued"&&
      (!document?.editable||documents.get(node.id)!==document||job.grant!==document.grant||job.server!==document.server||!edits.has(job.job)))
      job.status="expired";
    if(job&&job.status==="sent"&&result?.job===job.job)job.status=result.ok?"done":"failed";
    if(job?.action==="console"&&job.status==="queued"&&
      (frame?.grant!==job.grant||frame.server!==job.server||!frame.commands.includes(job.command)||frame.expires<=seen))
      job.status="expired";
    if(nonce&&job?.status==="queued"&&(job.action==="install"
      ?metrics.offer?.grant===job.plan.grant&&metrics.offer.expires>seen
      :metrics.servers?.some(s=>s.id===job.server&&s.state!=="unknown"))){
      if(job.action==="install")delete node.offer;
      if(job.action==="backup"||job.action==="restore")delete node.backup;
      set("nodes",nodes);
      job.status="sent";
      const {created,status,...command}=job;
      if(command.action==="edit"){
        const text=edits.get(job.job);
        edits.delete(job.job);
        return {ok:true,command:{nonce,...command,text}};
      }
      return {ok:true,command:{nonce,...command}};
    }
  }
  set("nodes",nodes);
  return {ok:true};
});
function nodeSummary(){
  const profile=storedProfile();
  const nodes=nodeList();
  // Node-Kachel nur bei nodebasierter Installation (Weg „Node-Flotte“) oder vorhandenen Nodes.
  if(profile?.path!=="fleet"&&nodes.length===0) return null;
  return {count:nodes.length,online:nodes.filter(node=>node.online===true).length};
}
app.get("/api/overview",async()=>{
  const host=(hostMetrics.isFresh()&&hostMetrics.latest())||await hostMetrics.sample();
  const servers=await serverCounts();
  let disk:{freeBytes:number;totalBytes:number}|null=null;
  try{
    const {bavail,blocks,bsize}=statfsSync(data);
    if(blocks>0&&bsize>0)disk={freeBytes:bavail*bsize,totalBytes:blocks*bsize};
  }catch{}
  return {host,servers,disk,nodes:nodeSummary(),updatedAt:Date.now()};
});
const containerNetwork=new ContainerNetworkTracker();
function networkContainerInfo(name:string,target?:ManagedServer):{label:string;kind:"server"|"panel"|"vpn"|"relay"|"other"}{
  if(target){
    const server=target.server as {name?:string};
    const suffix=server.name?` · ${server.name}`:"";
    const label=target.kind==="minecraft"?`Minecraft${suffix}`
      :target.kind==="fivem"?`FiveM${suffix}`
      :target.kind==="openmp"?`open.mp${suffix}`
      :target.kind==="terraria"?`${terrariaEditionLabel((target.server as TerrariaWorld).edition)}${suffix}`
      :target.kind==="venice-unleashed"?`Battlefield 3 · Venice Unleashed${suffix}`
      :target.kind==="enshrouded"?"Enshrouded"
      :target.kind==="cs2"?"Counter-Strike 2"
      :isDirectGameId(target.kind)?`${directAdapter(target.kind)!.label}${suffix}`
      :steamInfo(target.kind)?.name??target.kind;
    return {label,kind:"server"};
  }
  if(name===PLAYIT_CONTAINER||/^playit/i.test(name)) return {label:"Relay-Agent (playit.gg)",kind:"relay"};
  if(name===TAILSCALE_CONTAINER||/^tailscale/i.test(name)) return {label:"Tailscale (privates VPN)",kind:"vpn"};
  if(name==="spielhafen-panel"||/-panel-1$/.test(name)) return {label:"Spielhafen-Panel",kind:"panel"};
  return {label:name,kind:"other"};
}
app.get("/api/overview/network",async()=>{
  const host=(hostMetrics.isFresh()&&hostMetrics.latest())||await hostMetrics.sample();
  const docker=await dockerStatus();
  if(!docker.reachable) return {at:Date.now(),host:host.network,dockerReachable:false,first:false,containers:[],
    error:"Docker ist nicht erreichbar – die Aufschlüsselung je Container ist deshalb nicht verfügbar. Unter „System“ den Systemcheck prüfen."};
  try{
    const {rates,first}=await containerNetwork.sample();
    const targets=new Map<string,ManagedServer>();
    for(const target of allManagedTargets()) targets.set(String(target.server.container),target);
    const containers=rates.map(rate=>{
      const info=networkContainerInfo(rate.name,targets.get(rate.name));
      return {...rate,label:info.label,kind:info.kind};
    });
    return {at:Date.now(),host:host.network,dockerReachable:true,first,containers};
  }catch{
    return {at:Date.now(),host:host.network,dockerReachable:true,first:false,containers:[],
      error:"Die Container-Netzwerkdaten konnten nicht gelesen werden. Docker prüfen und erneut versuchen."};
  }
});

type Draft={release:Release;revision:string;heap:number;accepted:boolean;name:string;port?:number;scope:string;exposure?:Exposure;update?:string;cpuCores?:number|null};
const draft=()=>get<Draft>("draft");
const legacy=get<Instance>("instance");
if(!get("servers"))set("servers",legacy?[{...legacy,port:25565,name:"Paper"}]:[]);
const servers=()=>get<Instance[]>("servers")!;
function veniceEntries(){
  const draft=get<VeniceDraft>("veniceDraft");
  const rows=[...(get<VeniceWorld[]>("venice-unleashed")??[]).map(w=>({w,label:w.name})),
    ...(draft?[{w:draft,label:draft.name+" (Installation)"}]:[])];
  return rows.flatMap(({w,label})=>[
    {...vault.status("server-key",w.owner),server:`Battlefield 3 · ${label}`},
    {...vault.status("ea-token",w.owner),server:`Battlefield 3 · ${label}`}
  ]);
}
function entries(){
  const d=draft();
  const legacy=get<SteamDraft>("csgo-legacyDraft");
  return [vault.status("curseforge-api-key","global"),
    vault.status("cfx-registration-key","global"),
    ...csEntries(),
    ...kitIds.flatMap(id=>{
      const draft=get<SteamDraft>(id+"Draft");
      const t=templateForGame(id);
      return [...(get<GameWorld[]>(id)??[]),...(draft?[draft]:[])].flatMap(w=>
        vault.requirements(t,w.owner).map(e=>({...e,gameId:id,server:`${t.name} · ${w.port}${w===draft?" (Installation)":""}`})));
    }),
    ...[...(get<GameWorld[]>("csgo-legacy")??[]),...(legacy?[legacy]:[])].map(w=>({...vault.status("steam-token",w.owner),
      server:`CS:GO Legacy · ${w.port}${w===legacy?" (Installation)":""}`})),
    ...veniceEntries(),
    ...(d?vault.requirements(template,d.scope).filter(r=>r.scope!=="global").map(r=>({...r,server:d.name+" (Installation)"})):[])];
}
app.get("/api/secrets",async()=>entries());
const plans=()=>get<StoredPlan[]>("catalogPlans")??[];
app.get("/api/plans",async()=>plans());
app.post("/api/plans",async req=>{
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("save"),id:z.uuid().optional(),plan:z.unknown(),kind:z.enum(GAME_IDS).optional()}),
    z.strictObject({action:z.literal("delete"),id:z.uuid()})
  ]).parse(req.body);
  const rows=plans();
  if(body.id&&!rows.some(row=>row.id===body.id))throw userError("Bauplan fehlt. Bitte den Katalog neu laden.");
  if(body.action==="delete"){
    const next=rows.filter(row=>row.id!==body.id);
    set("catalogPlans",next);return next;
  }
  let plan;
  try{plan=readPlan(body.plan);}catch(e){throw userError((e as Error).message);}
  if(rows.some(row=>row.id!==body.id&&row.plan.title.toLowerCase()===plan.title.toLowerCase()))throw userError("Dieser Bauplan existiert schon. Bitte einen anderen Namen wählen.");
  if(!body.id&&rows.length>=100)throw userError("100 Baupläne gespeichert. Bitte zuerst einen alten Bauplan löschen.");
  if(body.kind){
    const editor=plan.editor,t=templateForGame(body.kind);
    if(editor?.type==="kit"&&editor.id!==body.kind)throw userError("Das Spiel passt nicht zum Bauplan. Bitte das passende Profil auswählen.");
    if(editor?.type==="builder"&&editor.app&&(t.source.kind!=="steamcmd"||t.source.appId!==Number(editor.app)))throw userError("Steam-App-ID und Panel-Profil passen nicht zusammen. Bitte die App-ID prüfen.");
    if(editor?.type==="kit")kitSettings(t,editor.options);
    const built=buildCandidatePorts(plan.ports[0].port,t.ports);
    if(!built.ok)throw userError("Grundport zu hoch. Bitte die Zusatzports berücksichtigen.");
  }
  const next=[{id:body.id??randomUUID(),plan,integration:body.kind},...rows.filter(row=>row.id!==body.id)];
  set("catalogPlans",next);return next;
});
app.post("/api/plans/check",async req=>{
  const rows=planPorts.parse(req.body);
  const reserved=allReservedPorts();
  return Promise.all(rows.map(row=>checkPorts({base:row.port,candidates:[row],reserved,panelPort:port,isFree:portFree})));
});
const gameBanners=["satisfactory","terraria","terraria-tmodloader","enshrouded","cs2","gtav","bf3","csgo","hytale","openmp-game","palworld","valheim","project-zomboid","7-days-to-die","factorio","rust","ark-survival-evolved","garrys-mod","unturned","dont-starve-together","core-keeper","soulmask","v-rising","sons-of-the-forest","ark-survival-ascended","conan-exiles","windrose","space-engineers","dayz","arma-3","arma-reforger"];
const codBrands=["call-of-duty","cod","cod-uo","cod2","cod4x","cod-waw","cod-bo3"];
gameBanners.push("tf2","dune-awakening");
const jpegBrands=new Set(["forge","modrinth",...codBrands,...gameBanners]);
for(const name of [...profiles.map(p=>p.id),"minecraft-java","minecraft-bedrock","modrinth","curseforge","openmp","terraria-tshock","software",...codBrands,...gameBanners]){
  const ext=name==="software"?"svg":jpegBrands.has(name)?"jpeg":"png";
  if(gameWorker)continue;
  const image=readFileSync(`apps/panel/web/brands/${name}.${ext}`);
  app.get(`/brands/${name}`,async(_,reply)=>reply.type(ext==="svg"?"image/svg+xml":`image/${ext}`).send(image));
}
app.get("/api/packs",async req=>{
  const {loader,source,q}=z.object({loader:z.enum(["forge","fabric","neoforge","quilt"]).optional(),
    source:z.enum(["Modrinth","CurseForge"]),q:z.string().max(80)}).parse(req.query);
  const options={signal:AbortSignal.timeout(12000),redirect:"error" as const};
  if(source==="Modrinth"){
    const facets=[["project_type:modpack"],loader?["categories:"+loader]:["categories:fabric","categories:forge","categories:neoforge","categories:quilt"],["server_side:required","server_side:optional"]];
    const params=new URLSearchParams({facets:JSON.stringify(facets),limit:"12",query:q,index:"downloads"});
    const r=await fetch("https://api.modrinth.com/v2/search?"+params,{...options,headers:{"User-Agent":"Spielhafen/0.5"}});
    if(!r.ok)throw Error("Modrinth ist momentan nicht verfügbar.");
    const {hits}=z.object({hits:z.array(z.object({project_id:z.string(),versions:z.array(z.string()),categories:z.array(z.string()),downloads:z.number(),title:z.string(),description:z.string(),slug:z.string(),icon_url:z.string().nullish()}))}).parse(await r.json());
    return hits.map(p=>({project:p.project_id,downloads:p.downloads,mc:p.versions.slice(-3).join(", "),loader:p.categories.filter(l=>["fabric","forge","neoforge","quilt"].includes(l)).join(", "),title:p.title,text:p.description,image:p.icon_url,url:"https://modrinth.com/modpack/"+encodeURIComponent(p.slug)}));
  }
  const data=await vault.searchPacks(q,loader);
  const packs=data.flatMap(p=>{
    const file=p.latestFiles.find(f=>f.serverPackFileId&&(!loader||f.gameVersions.some(v=>v.toLowerCase()===loader)));
    return file?[{project:String(p.id),downloads:p.downloadCount,loader:file.gameVersions.filter(v=>/^(neo)?forge$|^fabric$|^quilt$/i.test(v)).join(", "),
      mc:file.gameVersions.filter(v=>/^\d+\./.test(v)).join(", "),title:p.name,text:p.summary,image:p.logo?.thumbnailUrl,url:"https://www.curseforge.com/minecraft/modpacks/"+encodeURIComponent(p.slug)}]:[];
  });
  if(data.length&&!packs.length)throw Error(`CurseForge: Unter ${data.length} Treffern ist kein passendes Serverpaket. Suche oder Filter ändern.`);
  return packs;
});
const uploads=new Map<string,Buffer>();
let archiveRequest="";
const cfKey=()=>vault.read("curseforge-api-key","global")??undefined;
async function availableVersions(source:"Modrinth"|"CurseForge",project:string,update?:string){
  if(source==="CurseForge")return packVersions(source,project,cfKey());
  if(!update)return packVersions(source,project);
  const r=find(update).release;
  if(!r.kind||r.pack?.source!==source||r.pack.project!==project)throw Error("Pack und Server passen nicht zusammen.");
  return packVersions(source,project,undefined,{file:r.pack.file,loader:r.kind,mc:r.version});
}
app.get("/api/pack-versions",async req=>{
  const {source,project,update}=choice.omit({file:true}).extend({update:z.uuid().optional()}).parse(req.query);
  return availableVersions(source,project,update);
});
app.post("/api/pack",async req=>{
  if(step||draft())throw Error("Offene Installation zuerst abschließen oder abbrechen.");
  const {update,...selection}=choice.extend({update:z.uuid().optional()}).parse(req.body);
  step="Pack-Manifest und Loader prüfen";
  try{
    const i=update?find(update):undefined;
    if(i&&(await inspect(i)||i.release.pack?.project!==selection.project||i.release.pack.source!==selection.source))
      throw Error("Zum Aktualisieren denselben Server und dasselbe Pack im Stopp wählen.");
    if(update&&selection.source==="Modrinth"){
      const versions=await availableVersions(selection.source,selection.project,update);
      if(!versions.some((v:{file:string})=>v.file===selection.file))throw Error("Keine neuere kompatible Modrinth-Version.");
    }
    const {release,pack}=await cancellableInstall(()=>plan(selection,cfKey(),s=>{step=s;},uploads));
    if(i&&(i.release.kind!==release.kind||compare(release.version,i.release.version)<0||i.release.pack?.file===selection.file))
      throw Error("Andere Version mit gleichem Loader wählen. Minecraft-Downgrades sind gesperrt.");
    await packSpace(pack.space);
    archiveRequest="";
    const d:Draft={release,update,scope:token(),accepted:false,revision:await revision(),name:i?.name??pack.title.slice(0,48),exposure:i?i.exposure??"local":"network",
      heap:i?.heap??Math.max(template.heapMiB!.min,Math.min(template.heapMiB!.max,pack.ram??4096))};
    set("draft",d);
    return {ok:true};
  }catch(e){
    if(e instanceof ManualArchive){archiveRequest=e.details.hash;return {missing:e.details};}
    throw e;
  }finally{step="";installAborting=false;}
});
app.addContentTypeParser("application/octet-stream",{parseAs:"buffer",bodyLimit:536870912},(_,body,done)=>done(null,body));
app.post("/api/import",{bodyLimit:134217728},async req=>{
  if(step||draft())throw Error("Offene Installation zuerst abschließen oder abbrechen.");
  if(!Buffer.isBuffer(req.body))throw Error("ZIP oder .mrpack wählen.");
  step="Archiv und Versionen prüfen";
  try{
    const {release,pack}=await localPlan(req.body);
    await packSpace(pack.space);
    const d:Draft={release,scope:token(),accepted:false,revision:await revision(),name:pack.title.slice(0,48),exposure:"network",
      heap:Math.max(template.heapMiB!.min,Math.min(template.heapMiB!.max,pack.ram??4096))};
    db.prepare("INSERT OR REPLACE INTO local_import VALUES(1,?)").run(req.body);
    set("draft",d);
    return {ok:true};
  }finally{step="";}
});
app.post("/api/overlay",{bodyLimit:536870912},async req=>{
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  if(!Buffer.isBuffer(req.body))throw Error("Modpack-ZIP wählen.");
  const d=draft();
  if(!d)throw Error("Bitte zuerst Forge oder NeoForge auswählen und die Einrichtung öffnen.");
  if(d.update)throw Error("Modpack-Overlay wird nur bei einer neuen Installation unterstützt.");
  const kind=d.release.kind;
  if(kind!=="forge"&&kind!=="neoforge"||!d.release.loader)throw Error("Modpack-Overlay ist nur für Forge- und NeoForge-Server verfügbar.");
  if(d.release.pack&&d.release.pack.source!=="Import")throw Error("Für diese Installation ist bereits ein anderes Modpack gewählt.");
  step="Modpack-ZIP prüfen und filtern";
  try{
    const plan=await cancellableInstall(()=>localPlan(req.body as Buffer,{kind,mc:d.release.version,pin:d.release.loader!}));
    await packSpace(plan.pack.space);
    db.prepare("INSERT OR REPLACE INTO local_import VALUES(1,?)").run(req.body);
    d.release.pack=plan.pack;set("draft",d);
    return {ok:true,pack:{title:plan.pack.title,count:plan.pack.count,space:plan.pack.space,skipped:plan.pack.skipped.slice(0,80),skippedCount:plan.pack.skipped.length}};
  }finally{step="";installAborting=false;}
});
app.post("/api/overlay/remove",async()=>{
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  const d=draft();
  if(!d||d.release.pack?.source!=="Import")throw Error("Kein entfernbares Modpack-Overlay vorhanden.");
  delete d.release.pack;set("draft",d);db.exec("DELETE FROM local_import");
  return {ok:true};
});
app.post("/api/upload",{bodyLimit:134217728},async req=>{
  const {hash}=z.object({hash:z.hash("sha1")}).parse(req.query);
  if(step||hash!==archiveRequest&&!draft()?.release.pack?.missing.some(m=>m.hash===hash)||!Buffer.isBuffer(req.body))throw Error("Keine passende Dateianforderung.");
  if((await import("node:crypto")).createHash("sha1").update(req.body).digest("hex")!==hash)throw Error("Prüfsumme falsch. Bitte die verlinkte Datei auswählen.");
  if([...uploads.values()].reduce((s,b)=>s+b.length,req.body.length)>536870912)throw Error("Upload-Limit erreicht.");
  uploads.set(hash,req.body);
  return {ok:true};
});
app.get("/api/:id/mods",async req=>{
  const i=selected(req),context=minecraftModContext(i);
  return {...context,entries:await mods(i)};
});
app.post("/api/:id/mods",{bodyLimit:134217728},async req=>{
  const i=selected(req);
  const {name,action,enabled}=z.object({name:z.string().min(1).max(240),action:z.enum(["add","remove","toggle"]),enabled:z.enum(["true","false"]).optional()}).parse(req.query);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Mod-Liste ändern";
  try{
    if(action==="add"){
      if(!Buffer.isBuffer(req.body))throw Error("JAR-Datei auswählen.");
      await mods(i,name,req.body as Buffer);
    }else if(action==="toggle"){
      await toggleMod(i,name,enabled==="true");
    }else await removeMod(i,name);
    return {ok:true,entries:await mods(i)};
  }finally{step="";}
});
app.get("/api/:id/mods/search",async req=>{
  const i=selected(req),{q}=z.object({q:z.string().max(80).default("")}).parse(req.query);
  const context=minecraftModContext(i);
  return {hits:await searchModrinthMods({query:q,projectType:context.projectType,loaders:context.loaders,gameVersion:context.gameVersion})};
});
app.post("/api/:id/mods/install",async req=>{
  const i=selected(req),body=z.strictObject({projectId:z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),versionId:z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional()}).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Mod installieren";
  try{
    if(await inspect(i))throw Error("Server zuerst stoppen, bevor Mods installiert werden.");
    const context=minecraftModContext(i);
    const plan=await planModrinthInstall({projectId:body.projectId,versionId:body.versionId,loaders:context.loaders,gameVersion:context.gameVersion,projectType:context.projectType});
    const existing=new Set((await mods(i)).map(entry=>entry.name.toLowerCase()));
    const warnings=[...plan.warnings],written:string[]=[],skipped:string[]=[];
    try{
      for(const [index,file] of plan.files.entries()){
        if(existing.has(file.filename.toLowerCase())){skipped.push(file.filename);continue;}
        step=`Mod herunterladen und prüfen (${index+1}/${plan.files.length})`;
        const bytes=await downloadModrinthFile(file);
        await mods(i,file.filename,bytes);written.push(file.filename);
      }
    }catch(error){
      for(const name of written)await removeMod(i,name).catch(()=>{});
      throw error;
    }
    if(skipped.length)warnings.push(`Bereits vorhanden und nicht ersetzt: ${skipped.join(", ")}`);
    return {ok:true,installed:plan.files.filter(file=>written.includes(file.filename)).map(file=>({filename:file.filename,title:file.title,version:file.versionNumber})),
      warnings,entries:await mods(i)};
  }finally{step="";}
});
app.post("/api/:id/overlay",{bodyLimit:536870912},async req=>{
  const i=selected(req);
  if(!Buffer.isBuffer(req.body))throw Error("Modpack-ZIP wählen.");
  if(step)throw Error("Vorgang läuft bereits. Bitte warten.");
  step="Modpack-Overlay prüfen";
  try{
    if(i.release.kind!=="forge"&&i.release.kind!=="neoforge")throw Error("Modpack-Overlay ist nur für Forge- und NeoForge-Server verfügbar.");
    if(await inspect(i))throw Error("Server zuerst stoppen, bevor ein Modpack-Overlay angewendet wird.");
    step="Sicherung vor Modpack-Overlay erstellen";
    const b=await snapshot(i,"manual");set("copies:"+i.owner,[b,...copies(i)]);await prune(i,policy(i).keep);
    step="Modpack-Overlay prüfen und anwenden";
    const pack=await applyOverlayZip(i,req.body as Buffer,s=>{step=s;});
    store({...i,release:{...i.release,pack}});
    return {ok:true,pack:{title:pack.title,count:pack.count,skipped:pack.skipped.slice(0,40),skippedCount:pack.skipped.length}};
  }finally{step="";}
});
app.post("/api/:id/overlay/remove",async req=>{
  const i=selected(req);
  if(step)throw Error("Vorgang läuft bereits. Bitte warten.");
  step="Modpack-Overlay entfernen";
  try{
    if(i.release.kind!=="forge"&&i.release.kind!=="neoforge")throw Error("Modpack-Overlay ist nur für Forge- und NeoForge-Server verfügbar.");
    if(await inspect(i))throw Error("Server zuerst stoppen, bevor das Modpack-Overlay entfernt wird.");
    step="Sicherung vor Entfernen des Modpack-Overlays erstellen";
    const b=await snapshot(i,"manual");set("copies:"+i.owner,[b,...copies(i)]);await prune(i,policy(i).keep);
    await removeOverlay(i);
    const release={...i.release};delete release.pack;store({...i,release});
    return {ok:true};
  }finally{step="";}
});
app.post("/api/hytale-login",async(req,reply)=>{
  reply.header("Cache-Control","no-store");
  const {owner,action,uuid}=z.strictObject({owner:z.uuid(),action:z.enum(["begin","status","select","manual"]),uuid:z.uuid().optional()}).parse(req.body);
  if(get<SteamDraft>("hytaleDraft")?.owner!==owner&&!get<GameWorld[]>("hytale")?.some(w=>w.owner===owner))throw Error("Hytale-Server fehlt.");
  if(action!=="status"&&step)throw Error("Bitte laufenden Vorgang abwarten.");
  if(action==="begin")await hytale.begin(owner);
  if(action==="select")hytale.select(owner,uuid??"");
  if(action==="manual")hytale.manual(owner);
  return hytale.status(owner);
});
app.post("/api/secrets",async req=>{
  const {kind,scope,action,value}=z.strictObject({kind:kinds,scope:z.string(),action:z.enum(["save","delete","verify","save-file"]),value:z.string().optional()}).parse(req.body);
  if(!entries().some(r=>r.kind===kind&&r.scope===scope))throw Error("Zuordnung nicht gefunden.");
  if(step)throw Error("Bitte laufenden Vorgang abwarten.");
  if(action==="save-file"){
    if(kind!=="server-key")throw Error("Nur Server-Key-Dateien können hochgeladen werden.");
    if(!value||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))throw Error("Ungültige Server-Key-Datei.");
    const bytes=Buffer.from(value,"base64");
    vault.saveBytes(kind,scope,bytes);
  }else if(action==="save"){
    if(kind==="server-key")throw Error("Bitte die Datei server.key auswählen.");
    vault.save(kind,scope,value??"");
    if(kind==="playit-agent-secret")set("setupRelayStarted","key-changed");
  }
  if(action==="delete")vault.remove(kind,scope);
  if(kind.startsWith("hytale-")&&(action==="save"||action==="delete"))hytale.manual(scope);
  if(action==="verify")await vault.verify(kind,scope);
  return vault.status(kind,scope);
});
if(get<string>("contact"))process.env.PAPER_CONTACT=get<string>("contact")!;
function find(id:unknown){
  const i=servers().find(i=>i.owner===id);
  if(!i)throw Error("Server nicht gefunden. Bitte neu laden.");
  return i;
}
const version=z.string().regex(/^\d+\.\d+(?:\.\d+)?$/);
const selected=(req:{params:unknown})=>find(z.object({id:z.uuid()}).parse(req.params).id);
app.get("/api/:id/live",async req=>telemetry(selected(req)));
app.post("/api/:id/players",async req=>({names:await playerList(selected(req))}));
const comments=(raw:string)=>raw.split(/\r?\n/).filter(l=>/^\s*[#!]/.test(l)&&!/^#(Minecraft server properties|[A-Za-z]{3} [A-Za-z]{3} \d+ )/.test(l));
async function remember(i:Instance){
  const {raw}=await files(i);
  set("comments:"+i.owner,comments(raw));
}
app.get("/api/:id/files",async req=>{
  const {raw,...rest}=await files(selected(req));
  return {...rest,fields};
});
app.get("/api/versions",async req=>{
  const {kind}=z.object({kind:kindSchema.default("paper")}).parse(req.query);
  return versionList(kind);
});
app.post("/api/contact",async req=>{
  const {contact}=z.strictObject({contact:z.string().trim().max(200).regex(/^[\x21-\x7e]+$/)
    .pipe(z.union([z.email(),z.url({protocol:/^https$/})]))}).parse(req.body);
  set("contact",contact);process.env.PAPER_CONTACT=contact;
  return {ok:true};
});
let step="";
const initializing=new Set<string>();
async function initializeGame(kind:ManagedKind,owner:string,launch:()=>Promise<void>){
  const target=managedServer(kind,owner);
  const container=target.server.container;
  const ports=portCandidateDefs(kind).filter(p=>!managementPort(p.id)).map(p=>({
    protocol:p.protocol,port:p.container??target.server.port+(p.hostOffset??0)
  }));
  initializing.add(owner);
  reportStep("Installation · Erststart und Weltgenerierung");
  try{
    await firstStart(kind,{
      start:launch,stop:()=>controlManaged(kind,owner,"stop"),
      state:()=>managedRunningState(target),logs:()=>containerLogs(container,160),
      stopping:()=>reportStep("Installation · Server speichern und stoppen"),
      listening:async()=>{
        const {stdout}=await dockerCli(["exec",container,"cat","/proc/net/tcp","/proc/net/tcp6","/proc/net/udp","/proc/net/udp6"],{timeout:5000}).catch(()=>({stdout:""}));
        return stdout.split("\n").some(line=>{
          const columns=line.trim().split(/\s+/);
          const port=parseInt(columns[1]?.split(":")[1]??"",16);
          return ports.some(p=>p.port===port&&columns[3]===(p.protocol==="tcp"?"0A":"07"));
        });
      }
    },installSignal());
  }finally{initializing.delete(owner);}
}
let started=0,changed=0,lastStep="",transfer:Transfer|undefined;
let installAborting=false;
function reportStep(title:string,next?:Transfer){
  const now=Date.now();
  if(!started)started=now;
  if(lastStep!==title||transfer?.done!==next?.done||transfer?.total!==next?.total)changed=now;
  lastStep=step=title;transfer=next;
}
app.get("/api/activity",async()=>{
  if(!step){started=changed=0;lastStep="";transfer=undefined;return nullActivity;}
  if(step!==lastStep)reportStep(step);
  const now=Date.now();
  return {step,elapsed:now-started,unchanged:now-changed,transfer,cancelable:installCancelable(),cancelling:installAborting||installCancelling()};
});
const nullActivity={step:"",elapsed:0,unchanged:0,cancelable:false,cancelling:false};
app.post("/api/install/cancel",async()=>{
  if(!installCancelable())throw Error("Gerade kann keine Installation abgebrochen werden.");
  installAborting=true;
  cancelInstall();
  return {ok:true};
});
type FiveMDraft={owner:string;name:string;port:number;edition:Edition;exposure:Exposure;cpuCores?:number|null;memoryMiB?:number|null};
const fiveMList=()=>get<FiveM[]>("fivem")??[];
app.get("/api/fivem",async()=>{
  const pending=get<FiveMDraft>("fivemDraft");
  return {pending,entry:vault.status("cfx-registration-key","global"),
    list:await Promise.all(fiveMList().map(async w=>({...w,...await fivemState(w).catch(()=>({state:"unknown",running:false,ready:false,authenticated:false,configReady:false}))})))};
});
app.post("/api/fivem",async req=>{
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("prepare"),name:serverName,port:z.int().min(1024).max(65535),edition:z.enum(["legacy","enhanced"]),exposure:exposureSchema,cpuCores:z.number().nullable().optional(),memoryMiB:z.int().nullable().optional()}),
    z.strictObject({action:z.literal("decline")}),
    z.strictObject({action:z.literal("install"),owner:z.uuid(),revision:z.hash("sha256"),maxClients:z.int().min(1).max(48).default(8)}),
    z.strictObject({action:z.enum(["start","stop"]),id:z.uuid()}),
    z.strictObject({action:z.literal("settings"),id:z.uuid(),name:serverName,maxClients:z.int().min(1).max(48)}),
    z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:z.string()})
  ]).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  const existing=fiveMList();
  if(body.action==="prepare"){
    reportStep("FiveM · Lizenz und Schlüssel vorbereiten");
    try{
      await requirePorts("fivem",body.port);
      const preflight=await cancellableInstall(()=>fivemPreflight(body.port,body.edition));
      const terms=await cancellableInstall(()=>fivemAgreements());
      const previous=get<FiveMDraft>("fivemDraft");
      const pending={...body,owner:previous?.owner??randomUUID()};
      set("fivemDraft",pending);
      return {pending,entry:vault.status("cfx-registration-key","global"),terms,preflight};
    }finally{step="";installAborting=false;}
  }
  if(body.action==="decline"){
    const pending=get<FiveMDraft>("fivemDraft");
    if(pending)vault.forget(pending.owner);
    set("fivemDraft",null);return {ok:true};
  }
  if(body.action==="install"){
    const pending=get<FiveMDraft>("fivemDraft");
    if(!pending||pending.owner!==body.owner)throw Error("FiveM-Entwurf fehlt oder wurde geändert.");
    await requirePorts("fivem",pending.port);
    const terms=await cancellableInstall(()=>fivemAgreements());
    if(terms.revision!==body.revision)throw Error("Cfx-Lizenztext hat sich geändert. Bitte erneut lesen.");
    const key=vault.read("cfx-registration-key","global");
    if(!key)throw Error("Cfx-Registrierungsschlüssel zuerst unter „Tresor“ oder im Dialog speichern.");
    await cancellableInstall(()=>fivemPreflight(pending.port,pending.edition));
    db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",terms.url,terms.revision,new Date().toISOString());
    reportStep("FiveM · Voraussetzungen prüfen");
    let created:FiveM|undefined;
    try{
      await cancellableInstall(async()=>{
        const limits=parseResourceLimits(pending.cpuCores,pending.memoryMiB,recommendedResources("fivem"));
        created=await installFivem(pending.name,pending.port,pending.edition,key,pending.exposure,reportStep,body.maxClients);
        created=await applyCreateResources("fivem",created.owner,created,limits);
        set("fivem",[...fiveMList(),created]);
        await initializeGame("fivem",created.owner,()=>fivemControl(created!,"start",key));
        set("fivemDraft",null);
      });
      return {ok:true};
    }catch(error){
      if(created){set("fivem",fiveMList().filter(w=>w.owner!==created!.owner));set("fivemDraft",pending);await fivemControl(created,"delete").catch(()=>{});}
      throw error;
    }finally{step="";installAborting=false;transfer=undefined;}
  }
  const server=existing.find(w=>w.owner===body.id);
  if(!server)throw Error("FiveM-Server nicht gefunden.");
  if(body.action==="settings"){
    if((await fivemInspect(server)).running)throw Error("FiveM zuerst stoppen, bevor Einstellungen geändert werden.");
    set("fivem",existing.map(w=>w.owner===server.owner?{...w,name:body.name,maxClients:body.maxClients}:w));
    return {ok:true};
  }
  reportStep(`FiveM · ${body.action==="delete"?"Server löschen":body.action==="start"?"Server starten":"Server stoppen"}`);
  try{
    if(body.action==="delete"){
      protectDatabase(server.owner);
      if(body.confirm!==String(server.port))throw Error("Port stimmt nicht überein.");
      await fivemControl(server,"delete");set("fivem",existing.filter(w=>w.owner!==server.owner));vault.forget(server.owner);removeAutomation("fivem",server.owner);await purgeManagedBackups("fivem",server.owner);
      await removeImageIfUnused(`spielhafen-fivem:${server.edition}-${server.build}`);
    }else{
      if(body.action==="start")await prepareDatabase("fivem",server);
      await fivemControl(server,body.action,body.action==="start"?vault.read("cfx-registration-key","global"):null,body.action==="start"?fiveMSqlPassword(server.owner):undefined);
    }
    return {ok:true};
  }finally{step="";}
});
function lanAddresses(){
  return Object.values(networkInterfaces()).flatMap(list=>(list??[])
    .filter(i=>i.family==="IPv4"&&!i.internal&&privateIp(i.address)).map(i=>i.address));
}
function gameLanAddresses(){
  if(!inContainer())return lanAddresses();
  // The panel's bridge IP is not the Docker host's LAN address.
  const host=gameHostIp(process.env.GAME_LAN_IP,process.env.PANEL_PUBLIC_HOST,process.env.PANEL_PUBLIC_BIND);
  return host?[host]:[];
}
app.get("/api/network",async()=>({addresses:gameLanAddresses(),playit:storedProfile()?.path==="relay",warning:"Docker bindet an alle IPv4-Schnittstellen. Host-Firewall prüfen: je nach Netzwerk kann der Port auch außerhalb des LAN erreichbar sein. Für Internetzugriff nur Spielports weiterleiten."}));
const resourceUsage=(target:ManagedServer,running:boolean)=>running?managedResourceUsage(target).catch(()=>null):Promise.resolve(null);
const UPDATE_CHECKS_KEY="updateChecks",UPDATE_LAST_KEY="updateChecksAt",UPDATE_INTERVAL=6*60*60*1000,AUTO_RETRY_COOLDOWN=6*60*60*1000;
type AutoUpdateState={attemptAt:number;target:string;ok:boolean;error?:string};
const updateChecks=()=>get<Record<string,StoredUpdateCheck>>(UPDATE_CHECKS_KEY)??{};
const updateCheckKey=(kind:string,owner:string)=>`${kind}:${owner}`;
const autoUpdateEnabled=(kind:string,owner:string)=>get<boolean>("autoUpdate:"+updateCheckKey(kind,owner))===true;
function allManagedTargets():ManagedServer[]{
  const list:ManagedServer[]=[];
  for(const server of servers())list.push({kind:"minecraft",server});
  for(const server of fiveMList())list.push({kind:"fivem",server});
  for(const server of get<Omp[]>("openmp")??[])list.push({kind:"openmp",server});
  for(const kind of GAME_IDS)for(const server of get<GameWorld[]>(kind)??[])list.push({kind,server} as ManagedServer);
  for(const server of get<TerrariaWorld[]>("terraria")??[])list.push({kind:"terraria",server});
  for(const server of get<VeniceWorld[]>("venice-unleashed")??[])list.push({kind:"venice-unleashed",server});
  for(const adapter of DIRECT_GAMES)for(const server of get<DirectWorld[]>(adapter.id)??[])list.push({kind:adapter.id as DirectGameId,server} as ManagedServer);
  for(const kind of ["enshrouded","cs2"] as const)for(const server of get<World[]>(kind)??[])list.push({kind,server} as ManagedServer);
  return list;
}
function currentLabelFor(target:ManagedServer):string{
  switch(target.kind){
    case "fivem":return `${target.server.edition.toUpperCase()} Build ${target.server.build}`;
    case "openmp":return `open.mp ${ompVersion}`;
    case "minecraft":return `${target.server.release.kind??"paper"} ${target.server.release.version}`;
    case "terraria":return `${terrariaEditionLabel(target.server.edition)} ${target.server.version}`;
    default:
      if(isDirectGameId(target.kind))return `${directAdapter(target.kind)!.label} ${(target.server as DirectWorld).version}`;
      if(steamInfo(target.kind))return steamInfo(target.kind)!.name;
      return target.kind==="venice-unleashed"?"Venice Unleashed":target.kind;
  }
}
let updateCheckPromise:Promise<void>|null=null;
async function checkAllUpdates(force=false){
  while(updateCheckPromise){
    const running=updateCheckPromise;
    await running;
    if(!force)return;
    if(updateCheckPromise===running)break;
  }
  if(updateCheckPromise)return updateCheckPromise;
  updateCheckPromise=(async()=>{
    const targets=allManagedTargets(),now=Date.now(),checks:Record<string,StoredUpdateCheck>={};
    const steamTargets=targets.map((target,index)=>({target,index})).filter(item=>steamInfo(item.target.kind)!==null);
    const appIds=[...new Set(steamTargets.map(item=>steamInfo(item.target.kind)!.appId))];
    let latestBuilds:Record<number,string>={},steamError="";
    if(appIds.length){
      try{latestBuilds=await fetchSteamBuilds(appIds);}
      catch(error){steamError=(error instanceof Error?error.message:"SteamCMD-Abfrage fehlgeschlagen.").slice(0,240);}
    }
    const jobs=steamTargets.map(item=>({key:String(item.index),volume:managedVolume(item.target.kind,item.target.server.owner).volume,appId:steamInfo(item.target.kind)!.appId}));
    let installedBuilds:Record<string,string|null>={};
    if(jobs.length){try{installedBuilds=await readSteamBuilds(jobs);}catch{}}
    const checkTerrariaUpdate=terrariaUpdateBatch(force);
    const results=await Promise.all(targets.map(async(target,index):Promise<readonly [string,StoredUpdateCheck]>=>{
      const key=updateCheckKey(target.kind,target.server.owner);
      const store=(check:UpdateCheck):readonly [string,StoredUpdateCheck]=>[key,{...check,at:now}];
      try{
        if(target.kind==="minecraft")return store({...(await planMinecraftUpdate(target.server)).check});
        const info=steamInfo(target.kind);
        if(info){
          const installed=installedBuilds[String(index)]??null,latest=latestBuilds[info.appId]??null;
          return store(formatSteamCheck(info.name,installed,latest,steamError?`SteamCMD-Abfrage fehlgeschlagen: ${steamError}`:undefined));
        }
        if(target.kind==="terraria")return store(await checkTerrariaUpdate(target.server));
        if(isDirectGameId(target.kind)){
          const adapter=directAdapter(target.kind)!;
          if(!adapter.checkUpdate)return store(unsupportedUpdate((target.server as DirectWorld).version));
          return store(await adapter.checkUpdate(target.server as DirectWorld));
        }
        if(target.kind==="fivem")return store(unsupportedUpdate(`${target.server.edition.toUpperCase()} Build ${target.server.build}`,"Für FiveM ist keine automatische Update-Prüfung verfügbar; die Builds sind panelweit festgelegt."));
        if(target.kind==="openmp")return store(unsupportedUpdate(`open.mp ${ompVersion}`,"Für open.mp ist keine automatische Update-Prüfung verfügbar; die Version ist panelweit festgelegt."));
        return store(unsupportedUpdate(currentLabelFor(target)));
      }catch(error){
        return store({available:null,current:currentLabelFor(target),canUpdate:false,error:`Update-Prüfung fehlgeschlagen: ${error instanceof Error?error.message:String(error)}`});
      }
    }));
    for(const [key,check] of results)checks[key]=check;
    set(UPDATE_CHECKS_KEY,checks);set(UPDATE_LAST_KEY,Date.now());
  })().finally(()=>{updateCheckPromise=null;});
  return updateCheckPromise;
}
function persistManagedServer(updated:ManagedServer){
  if(updated.kind==="minecraft"){store(updated.server);return;}
  if(updated.kind==="terraria"){set("terraria",(get<TerrariaWorld[]>("terraria")??[]).map(w=>w.owner===updated.server.owner?updated.server as TerrariaWorld:w));return;}
  if(isDirectGameId(updated.kind)){set(updated.kind,(get<DirectWorld[]>(updated.kind)??[]).map(w=>w.owner===updated.server.owner?updated.server as DirectWorld:w));return;}
}
const resourceKey=(kind:string,owner:string)=>`resources:${kind}:${owner}`;
function serverResourceSettings(kind:string,owner:string,heap?:number):ResourceSettings{
  const stored=get<Partial<ResourceSettings>>(resourceKey(kind,owner));
  const resolvedHeap=isJavaGame(kind)?(typeof heap==="number"?heap:javaHeapDefault(kind)):undefined;
  const defaults=recommendedResources(kind,resolvedHeap);
  const memoryMiB=isJavaGame(kind)?defaults.memoryMiB:(stored?.memoryMiB===undefined?defaults.memoryMiB:stored.memoryMiB);
  return {cpuCores:stored?.cpuCores===undefined?defaults.cpuCores:stored.cpuCores,memoryMiB,autoRestart:stored?.autoRestart===true};
}
function saveResourceSettings(kind:string,owner:string,settings:ResourceSettings){set(resourceKey(kind,owner),settings);}
/** Java-Heap für einen Server: Container-RAM ist immer automatisch Heap + 1024 MiB. */
function javaHeapOf(kind:string,owner:string){
  if(kind==="minecraft"){
    const world=servers().find(w=>w.owner===owner);
    if(!world)throw Error("Server fehlt.");
    return world.heap;
  }
  const world=(get<GameWorld[]>(kind)??[]).find(w=>w.owner===owner);
  if(!world||!isJavaGame(kind))throw Error("Server fehlt.");
  return world.heap??javaHeapDefault(kind);
}
function persistJavaHeap(kind:string,owner:string,heap:number){
  if(kind==="minecraft")return;
  set(kind,(get<GameWorld[]>(kind)??[]).map(w=>w.owner===owner?{...w,heap}:w));
}
function minecraftLimitsForHeap(owner:string,newHeap:number){
  return reconcileJavaResourceSettings("minecraft",get<Partial<ResourceSettings>>(resourceKey("minecraft",owner))??undefined,newHeap);
}
const containerStorageKey=(kind:string)=>kind==="minecraft"?"servers":kind;
function persistContainerId(kind:string,owner:string,container:string){
  const key=containerStorageKey(kind);
  set(key,(get<{owner:string;container:string}[]>(key)??[]).map(w=>w.owner===owner?{...w,container}:w));
}
/** Speichert die beim Anlegen gewählten Ressourcen; weicht die Auswahl vom Empfehlungswert ab, wird der Container angepasst. */
async function applyCreateResources<T extends {container:string}>(kind:string,owner:string,world:T,limits:ResourceLimits){
  const heap=isJavaGame(kind)?((world as unknown as {heap?:number}).heap??javaHeapDefault(kind)):undefined;
  const defaults=recommendedResources(kind,heap);
  try{
    if(world.container&&(limits.cpuCores!==defaults.cpuCores||limits.memoryMiB!==defaults.memoryMiB)){
      const env=isJavaGame(kind)&&kind!=="minecraft"?{SPIELHAFEN_JAVA_HEAP_MIB:String(heap)}:undefined;
      world.container=await recreateContainerWithLimits(world.container,limits,false,env);
    }
    saveResourceSettings(kind,owner,{cpuCores:limits.cpuCores,memoryMiB:limits.memoryMiB,autoRestart:false});
  }catch{
    throw new CreationWriteError("Ressourcen konnten nicht eingerichtet werden. CPU- und RAM-Limit sowie Docker prüfen.");
  }
  return world;
}
async function createUpdateBackup(target:ManagedServer){
  if(target.kind==="minecraft"){
    const b=await backup(target.server,"upgrade");
    return {at:b.at,managed:undefined as ManagedBackup|undefined};
  }
  const key=`managed-backups:${target.kind}:${target.server.owner}`;
  let list=get<ManagedBackup[]>(key)??[];
  if(list.length>=10){
    const oldest=list[list.length-1];
    await deleteManagedBackup(target,oldest);
    list=list.slice(0,-1);
  }
  const b=await createManagedBackup(target);
  set(key,[b,...list]);
  return {at:b.at,managed:b};
}
async function performMinecraftUpdate(owner:string,progress:(s:string)=>void,wasRunning:boolean){
  const i=find(owner);
  const plan=await planMinecraftUpdate(i);
  if(!plan.release||plan.check.available!==true)throw Error(plan.check.error??"Für diesen Server ist derzeit kein Update verfügbar.");
  const from=plan.check.current,to=plan.check.latest??plan.check.current;
  const prepared=minecraftLimitsForHeap(owner,i.heap);
  progress("Sicherung vor Update erstellen");
  const b=await backup(i,"upgrade");
  let updated:Instance;
  try{updated=await updateInstance(template,i,plan.release,progress,prepared.settings);}
  catch(error){
    let restored=true;
    try{await replaceVolume(b.name,managedVolume("minecraft",i.owner).volume);}catch{restored=false;}
    const reason=error instanceof Error?error.message:"";
    throw Error(restored?`Update fehlgeschlagen; vorheriger Stand wurde wiederhergestellt. ${reason}`.trim():`Update fehlgeschlagen und Wiederherstellung nicht bestätigt. Bitte Sicherung unter Backups prüfen. ${reason}`.trim());
  }
  store(updated);
  if(wasRunning){
    try{
      progress("Server nach Update starten");
      await remember(updated).catch(()=>{});
      await prepareDatabase("minecraft",updated);
      await start(updated);
    }catch(startError){
      try{
        await control(updated,"stop").catch(()=>{});
        await replaceVolume(b.name,managedVolume("minecraft",i.owner).volume);
        await retire(updated).catch(()=>{});
        const container=await createInstanceContainer(template,{...i,container:""},prepared.settings);
        store({...i,container});
      }catch{throw Error("Serverstart nach Update fehlgeschlagen und Wiederherstellung nicht vollständig. Bitte Sicherung unter Backups prüfen.");}
      throw Error(`Serverstart nach Update fehlgeschlagen. Vorherige Version und Daten wurden wiederhergestellt; der Server bleibt gestoppt. ${startError instanceof Error?startError.message:""}`.trim());
    }
  }
  return {from,to,restarted:wasRunning,backupAt:b.at};
}
async function performManagedUpdate(kind:ManagedKind,owner:string,progress:(s:string)=>void,wasRunning:boolean){
  const target=managedServer(kind,owner);
  const check=updateChecks()[updateCheckKey(kind,owner)];
  const from=check?.current??currentLabelFor(target),to=check?.latest??from;
  progress("Sicherung vor Update erstellen");
  let saved:{at:number;managed?:ManagedBackup};
  try{saved=await createUpdateBackup(target);}
  catch(error){throw Error(`Sicherung vor dem Update fehlgeschlagen; Update nicht gestartet. ${error instanceof Error?error.message:""}`.trim());}
  if(!saved.managed)throw Error("Update-Sicherung fehlt. Update abgebrochen.");
  let updatedTarget:ManagedServer;
  try{
    if(isDirectGameId(kind)){
      const adapter=directAdapter(kind)!;
      if(!adapter.update)throw Error("Für dieses Spiel ist kein automatisches Update verfügbar.");
      const next=await adapter.update(target.server as DirectWorld,progress);
      updatedTarget={kind,server:next} as ManagedServer;
    }else if(isGameId(kind)){
      await updateGame(target.server as GameWorld,progress);updatedTarget=target;
    }else if(kind==="enshrouded"||kind==="cs2"){
      await updateWorld(target.server as World,progress);updatedTarget=target;
    }else if(kind==="terraria"){
      const next=await terrariaUpdate(target.server as TerrariaWorld,progress,check?.latest);
      updatedTarget={kind:"terraria",server:next};
    }else throw Error("Für dieses Spiel ist kein automatisches Update verfügbar.");
  }catch(error){
    let restored=true;
    try{await restoreManagedBackup(target,saved.managed);}catch{restored=false;}
    const reason=error instanceof Error?error.message:"";
    throw Error(restored?`Update fehlgeschlagen; vorheriger Stand wurde wiederhergestellt. ${reason}`.trim():`Update fehlgeschlagen und Wiederherstellung nicht bestätigt. Bitte Sicherung unter Backups prüfen. ${reason}`.trim());
  }
  persistManagedServer(updatedTarget);
  if(wasRunning){
    try{
      progress("Server nach Update starten");
      await controlManaged(kind,owner,"start");
    }catch(startError){
      try{
        await controlManaged(kind,owner,"stop").catch(()=>{});
        await restoreManagedBackup(target,saved.managed);
        persistManagedServer(target);
      }catch{throw Error("Serverstart nach Update fehlgeschlagen und Wiederherstellung nicht vollständig. Bitte Sicherung unter Backups prüfen.");}
      throw Error(`Serverstart nach Update fehlgeschlagen. Vorheriger Stand wurde wiederhergestellt; der Server bleibt gestoppt. ${startError instanceof Error?startError.message:""}`.trim());
    }
  }
  return {from,to:updatedTarget.kind==="terraria"?updatedTarget.server.version:to,restarted:wasRunning,backupAt:saved.at};
}
async function applyServerUpdate(target:ManagedServer,progress:(s:string)=>void){
  const kind=target.kind,owner=target.server.owner,key=updateCheckKey(kind,owner);
  let check=updateChecks()[key];
  if(!check||Date.now()-check.at>30*60*1000){
    progress("Updates prüfen");
    await checkAllUpdates(true);
    check=updateChecks()[key];
  }
  if(!check)throw Error("Update-Status nicht verfügbar.");
  if(check.error||check.available===null)throw Error(check.error??"Update-Status nicht verfügbar.");
  if(!check.available)throw Error("Für diesen Server ist derzeit kein Update verfügbar.");
  if(!check.canUpdate)throw Error(check.detail??"Für diesen Server ist kein automatisches Update verfügbar.");
  const state=await managedRunningState(target);
  if(state==="unknown")throw Error("Serverstatus unbekannt. Update zum Schutz der Daten nicht möglich.");
  const wasRunning=state==="running";
  if(wasRunning){progress("Server für Update stoppen");await controlManaged(kind,owner,"stop");}
  const result=kind==="minecraft"?await performMinecraftUpdate(owner,progress,wasRunning):await performManagedUpdate(kind,owner,progress,wasRunning);
  const all=updateChecks();
  all[key]={available:false,current:result.to,latest:result.to,canUpdate:check.canUpdate,detail:"Update installiert.",at:Date.now()};
  set(UPDATE_CHECKS_KEY,all);
  return result;
}
function autoUpdateReady(check:StoredUpdateCheck|undefined,state:AutoUpdateState|undefined){
  if(!check||check.available!==true||!check.canUpdate)return false;
  const target=check.latest??"update";
  if(!state)return true;
  if(state.target!==target)return true;
  if(state.ok)return false;
  return Date.now()-state.attemptAt>AUTO_RETRY_COOLDOWN;
}
let autoUpdateBusy=false;
async function runAutoUpdates(){
  if(moving)return;
  if(autoUpdateBusy||step||automationBusy)return;
  const checks=updateChecks();
  for(const target of allManagedTargets()){
    const key=updateCheckKey(target.kind,target.server.owner);
    if(!autoUpdateEnabled(target.kind,target.server.owner))continue;
    if(pendingMove(target.kind,target.server.owner))continue;
    const check=checks[key],state=get<AutoUpdateState>("autoState:"+key)??undefined;
    if(!autoUpdateReady(check,state))continue;
    const targetName=check!.latest??target.kind;
    autoUpdateBusy=true;step=`Automatisches Update · ${target.kind}`;
    let ok=false,error="";
    try{
      const result=await applyServerUpdate(target,title=>{step=`Automatisches Update · ${title}`;});
      ok=true;console.log(`Automatisches Update ${key}: ${result.from} → ${result.to}`);
    }catch(e){error=(e instanceof Error?e.message:String(e)).slice(0,500);console.error(`Automatisches Update ${key} fehlgeschlagen: ${error.slice(0,300)}`);}
    finally{
      set("autoState:"+key,{attemptAt:Date.now(),target:targetName,ok,error:error||undefined} satisfies AutoUpdateState);
      step="";autoUpdateBusy=false;
    }
    return;
  }
}
setTimeout(()=>void checkAllUpdates().catch(()=>{}),15000).unref();
setInterval(()=>void checkAllUpdates().catch(()=>{}),UPDATE_INTERVAL).unref();
setInterval(()=>void runAutoUpdates(),60000).unref();
app.post("/api/my-servers/updates",async()=>{
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Updates prüfen";
  try{await checkAllUpdates(true);return {ok:true,checks:updateChecks()};}
  finally{step="";}
});
app.get("/api/my-servers/:kind/:owner/update",async req=>{
  const {kind,owner}=managedParams(req),key=updateCheckKey(kind,owner);
  managedServer(kind as ManagedKind,owner);
  return {check:updateChecks()[key]??null,autoUpdate:autoUpdateEnabled(kind,owner),checking:!!updateCheckPromise,autoState:get<AutoUpdateState>("autoState:"+key)??null};
});
app.post("/api/my-servers/:kind/:owner/autoupdate",async req=>{
  const {kind,owner}=managedParams(req),{enabled}=z.strictObject({enabled:z.boolean()}).parse(req.body);
  managedServer(kind as ManagedKind,owner);
  set("autoUpdate:"+updateCheckKey(kind,owner),enabled);
  return {ok:true,enabled};
});
app.post("/api/my-servers/:kind/:owner/update",async req=>{
  const {kind,owner}=managedParams(req),k=kind as ManagedKind;
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Update prüfen";
  const target=managedServer(k,owner);
  try{return await applyServerUpdate(target,title=>{step=title;});}
  finally{step="";}
});
function publicRelayEndpoint(raw:string){
  raw=raw.trim();
  if(!raw||raw.length>259||/[\s\/\\@?#]/.test(raw))return "";
  let host=raw,port="";
  if(raw.startsWith("[")){
    const end=raw.indexOf("]");
    if(end<0||raw.slice(0,1)!=="["||(raw.length>end+1&&raw[end+1]!==":"))return "";
    host=raw.slice(1,end);
    if(raw.length>end+1)port=raw.slice(end+2);
  }else{
    const colon=raw.indexOf(":");
    if(colon>=0&&colon!==raw.lastIndexOf(":"))return "";
    if(colon>=0){host=raw.slice(0,colon);port=raw.slice(colon+1);}
  }
  if(!host||host.length>253)return "";
  if(port&&(!/^[1-9]\d{0,4}$/.test(port)||Number(port)>65535))return "";
  const family=isIP(host);
  if(family===4){
    const o=host.split(".").map(Number);
    if(o[0]===0||o[0]===10||o[0]===127||(o[0]===100&&o[1]>=64&&o[1]<=127)||(o[0]===169&&o[1]===254)||(o[0]===172&&o[1]>=16&&o[1]<=31)||(o[0]===192&&o[1]===168)||o[0]>=224)return "";
  }else if(family===6){
    const low=host.toLowerCase();
    if(low==="::"||low==="::1"||/^f[c-d]/.test(low)||/^fe[89ab]/.test(low)||/^ff/.test(low)||low.startsWith("2001:db8:"))return "";
  }else{
    const labels=host.split(".");
    if(labels.length<2||labels.some(label=>!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label))||
      /^\d+$/.test(labels.at(-1)!)||labels.at(-1)!.toLowerCase()==="localhost")return "";
  }
  const lower=host.toLowerCase();
  return port?(family===6?`[${lower}]:${port}`:`${lower}:${port}`):lower;
}
function relayServerEntries(kind:string,owner:string,base:number,exposure?:Exposure){
  if(exposure!=="playit")return [];
  const stored=get<Record<string,string|string[]>>("relayAddresses")??{};
  if(!stored||typeof stored!=="object"||Array.isArray(stored))return [];
  return portCandidateDefs(kind).filter(p=>!managementPort(p.id)).flatMap(p=>{
    const port=base+(p.hostOffset??0),value=stored[`${owner}:${port}/${p.protocol}`];
    const addresses=(Array.isArray(value)?value:typeof value==="string"?[value]:[]).map(publicRelayEndpoint).filter(Boolean);
    return addresses.length?[{port,protocol:p.protocol,addresses}]:[];
  });
}
app.post("/api/local-relay",async req=>{
  const body=z.strictObject({kind:z.enum(MANAGED_KINDS),owner:z.uuid(),port:z.int().min(1024).max(65535),protocol:z.enum(["tcp","udp"]),
    operation:z.enum(["add","remove"]),address:z.string().trim().min(1).max(259)}).parse(req.body);
  const target=managedServer(body.kind,body.owner);
  if((target.server.exposure??"local")!=="playit")throw userError("Eingaben ungültig: playit.gg ist für diesen Server nicht vorbereitet.");
  const defs=portCandidateDefs(body.kind).filter(p=>!managementPort(p.id));
  if(!defs.some(p=>(target.server.port+(p.hostOffset??0))===body.port&&p.protocol===body.protocol))
    throw userError("Eingaben ungültig: Spielport nicht verfügbar.");
  const address=publicRelayEndpoint(body.address);
  if(!address)throw userError("Eingaben ungültig: öffentliche Spieladresse als Host:Port eingeben.");
  const stored=get<Record<string,string|string[]>>("relayAddresses")??{};
  if(!stored||typeof stored!=="object"||Array.isArray(stored))throw Error("Zuordnung nicht lesbar.");
  const values={...stored},key=`${body.owner}:${body.port}/${body.protocol}`;
  const current=values[key],list=(Array.isArray(current)?current:typeof current==="string"?[current]:[]).filter((item):item is string=>typeof item==="string");
  let next=list.filter(item=>publicRelayEndpoint(item)!==address);
  if(body.operation==="add"){
    if(list.length===next.length){
      if(list.length>=8)throw userError("Eingaben ungültig: höchstens acht Adressen je Port und Protokoll.");
      next=[...next,address];
    }
  }
  if(!next.length)delete values[key];else values[key]=next.length===1?next[0]:next;
  set("relayAddresses",values);
  return {ok:true,addresses:next};
});
app.get("/api/my-servers",async()=>{
  const addresses=(exposure?:Exposure)=>exposure==="network"||exposure==="playit"?gameLanAddresses():["127.0.0.1"];
  const [minecraft,fivem,openmp,steamGroups,terraria,venice,directGroups,worldGroups]=await Promise.all([
    Promise.all(servers().map(async w=>{
      const running=await inspect(w).catch(()=>null);
      const players=running?await statusPing(w.port).then(p=>({online:p.online,max:p.max})).catch(()=>null):null;
      const brandKind=w.release.kind??"paper";
      return {owner:w.owner,kind:"minecraft",game:"Minecraft",brand:minecraftBrandKinds.has(brandKind)?brandKind:"minecraft-java",name:w.name,port:w.port,protocol:"TCP",addresses:addresses(w.exposure),exposure:w.exposure??"local",
        state:running===null?"unknown":running?"running":"stopped",players,resources:await resourceUsage({kind:"minecraft",server:w},running===true),
        version:w.release.version,details:[`${w.release.kind??"Paper"} ${w.release.version}`,`Java ${w.release.java}`,`${w.heap} MiB RAM` ]};
    })),
    Promise.all(fiveMList().map(async w=>{
      const current=await fivemState(w).catch(()=>({state:"unknown",running:false,ready:false,authenticated:false,configReady:false,players:null}));
      return {owner:w.owner,kind:"fivem",game:"FiveM",brand:"gtav",name:w.name,port:w.port,protocol:"TCP/UDP",addresses:addresses(w.exposure),exposure:w.exposure??"local",
        state:current.state==="unknown"?"unknown":current.running?"running":"stopped",players:current.players,resources:await resourceUsage({kind:"fivem",server:w},current.running),
        version:w.edition.toUpperCase()+" · Build "+w.build,readiness:current.ready?"Bereit":"Startet",details:[`${w.edition.toUpperCase()} · FXServer Build ${w.build}`,current.ready?"FXServer bereit":"FXServer nicht bereit",current.authenticated?"Cfx-Schlüssel authentifiziert":"Cfx-Anmeldung nicht bestätigt"]};
    })),
    Promise.all((get<Omp[]>("openmp")??[]).map(async w=>{
      const running=await ompRunning(w).catch(()=>null);
      const count=running?await ompInfo(w.port).catch(()=>null):null;
      return {owner:w.owner,kind:"openmp",game:"open.mp",brand:"openmp-game",name:w.name,port:w.port,protocol:"UDP",addresses:addresses(w.exposure),exposure:w.exposure??"local",
        state:running===null?"unknown":running?"running":"stopped",players:count===null?null:{online:count.online,max:count.max},resources:await resourceUsage({kind:"openmp",server:w},running===true),
        version:ompVersion,readiness:count===null?undefined:"Bereit",details:[`Gamemode: ${w.mode}`,`open.mp ${ompVersion}`]};
    })),
    Promise.all(GAME_IDS.map(kind=>Promise.all((get<GameWorld[]>(kind)??[]).map(async w=>{
      const current=await gameDisplay(w).catch(()=>"unknown");
      const running=current==="running", t=templateForGame(kind);
      const protocols=[...new Set(t.ports.map(p=>p.protocol.toUpperCase()))].join("/");
      const heap=isJavaGame(kind)?w.heap??javaHeapDefault(kind):undefined;
      return {owner:w.owner,kind,game:t.name,brand:gameBrands[kind],name:w.name??t.name,port:w.port,protocol:protocols,addresses:addresses(w.exposure),exposure:w.exposure??"local",
        ...(heap!==undefined?{heap}:{}),
        state:current==="unknown"?"unknown":running?"running":"stopped",players:null,resources:await resourceUsage({kind,server:w},running),
        details:[`Dockerstatus: ${current}`,`Ports: ${t.ports.map(p=>`${p.container}/${p.protocol.toUpperCase()}`).join(", ")}`]};
    })))),
    Promise.all((get<TerrariaWorld[]>("terraria")??[]).map(async w=>{
      const {state:current,listening,generation}=await terrariaOverview(w).catch(()=>({state:"unknown",listening:undefined,generation:undefined}));
      const running=current==="running",tmod=w.edition==="tmodloader",tshock=w.edition==="tshock",label=terrariaEditionLabel(w.edition);
      return {owner:w.owner,kind:"terraria",edition:w.edition??"vanilla",game:label,brand:tmod?"terraria-tmodloader":tshock?"terraria-tshock":"terraria",name:w.name,port:w.port,protocol:"TCP",addresses:addresses(w.exposure),exposure:w.exposure??"local",
        state:current==="unknown"?"unknown":running?"running":"stopped",players:null,resources:await resourceUsage({kind:"terraria",server:w},running),
        version:w.version,generation,readiness:listening===undefined?undefined:listening?"Spielport offen":"Spielport noch geschlossen",
        details:[`${label} ${w.version}`,`Dockerstatus: ${current}`,`Port: ${w.port}/TCP`]};
    })),
    Promise.all((get<VeniceWorld[]>("venice-unleashed")??[]).map(async w=>{
      const current=await veniceState(w);
      return {owner:w.owner,kind:"venice-unleashed",game:"Battlefield 3 · Venice Unleashed",brand:"bf3",name:w.name,port:w.port,protocol:"UDP/TCP",addresses:addresses(w.exposure),exposure:w.exposure??"local",
        state:current.state==="unknown"?"unknown":current.running?"running":"stopped",players:null,resources:await resourceUsage({kind:"venice-unleashed",server:w},current.running),
        version:w.vuSource,readiness:current.ready?"Bereit":undefined,details:[`VU-Client: ${w.vuSource??"unbekannt"}`,current.authenticated?"VU/EA-Anmeldung bestätigt":"VU-Anmeldung nicht bestätigt",current.ready?"Server bereit":"Server nicht bereit",
          `Ports: ${veniceTemplate.ports.map(p=>`${w.port+p.hostOffset}→${p.container}/${p.protocol.toUpperCase()}`).join(", ")}`]};
    })),
    Promise.all(DIRECT_GAMES.map(adapter=>Promise.all((get<DirectWorld[]>(adapter.id)??[]).map(async w=>{
      const current=await adapter.status(w).catch(()=>"unknown");
      const running=current==="running";
      const protocols=[...new Set(adapter.template.ports.map(p=>p.protocol.toUpperCase()))].join("/");
      return {owner:w.owner,kind:adapter.id,game:adapter.label,brand:adapter.brand,name:w.name,port:w.port,protocol:protocols,addresses:addresses(w.exposure),exposure:w.exposure??"local",
        state:current==="unknown"?"unknown":running?"running":"stopped",players:null,resources:await resourceUsage({kind:adapter.id as DirectGameId,server:w},running),
        version:w.version,details:[`${adapter.label} ${w.version}${w.versionId?` · ${w.versionId}`:""}`,`Dockerstatus: ${current}`,
          `Ports: ${adapter.template.ports.map(p=>`${w.port+p.hostOffset}→${p.container}/${p.protocol.toUpperCase()}`).join(", ")}`]};
    })))),
    Promise.all((["enshrouded","cs2"] as const).map(kind=>Promise.all((get<World[]>(kind)??[]).map(async w=>{
      const current=await worldDisplay(w).catch(()=>"unknown");
      const running=current==="running"||current==="ready";
      const state=current==="unknown"?"unknown":running?"running":"stopped";
      const game=kind==="cs2"?"Counter-Strike 2":"Enshrouded";
      return {owner:w.owner,kind,game,name:w.name??game,brand:kind==="cs2"?"cs2":"enshrouded",port:w.port,protocol:"UDP",addresses:addresses(w.exposure),exposure:w.exposure??"local",state,players:null,
        resources:await resourceUsage({kind,server:w},running),details:[`Dockerstatus: ${current}`]};
    }))))
  ]);
  const list=[...minecraft,...fivem,...openmp,...steamGroups.flat(),...terraria,...venice,...directGroups.flat(),...worldGroups.flat()];
  const checks=updateChecks(),lastCheck=get<number>(UPDATE_LAST_KEY)??0;
  if(!updateCheckPromise&&step===""&&(Date.now()-lastCheck>30*60*1000||list.some(item=>!checks[updateCheckKey(item.kind,item.owner)])))
    void checkAllUpdates().catch(()=>{});
  const modsKeys=new Set(allManagedTargets().filter(target=>modsSupported(target.kind,target.server)).map(target=>updateCheckKey(target.kind,target.server.owner)));
  return {list:list.map(item=>{
    const key=updateCheckKey(item.kind,item.owner);
    const heap=item.kind==="minecraft"?servers().find(w=>w.owner===item.owner)?.heap:
      isJavaGame(item.kind)?((item as {heap?:number}).heap??javaHeapDefault(item.kind)):undefined;
    const ports=portCandidateDefs(item.kind).filter(p=>!gameWorker||!managementPort(p.id)).map(p=>({port:item.port+(p.hostOffset??0),protocol:p.protocol}));
    if(initializing.has(item.owner))return {...item,ports,relay:relayServerEntries(item.kind,item.owner,item.port,item.exposure),state:"installing",players:null,resources:null,update:null};
    return {...item,ports,relay:relayServerEntries(item.kind,item.owner,item.port,item.exposure),update:checks[key]??null,autoUpdate:autoUpdateEnabled(item.kind,item.owner),modsSupported:modsKeys.has(key),limits:serverResourceSettings(item.kind,item.owner,heap),limitDefaults:recommendedResources(item.kind,heap)};
  }),updatesChecking:!!updateCheckPromise,lastCheck};
});
function managedServer(kind:ManagedKind,owner:string):ManagedServer{
  if(kind==="minecraft"){
    const server=servers().find(w=>w.owner===owner);if(server)return {kind,server};
  }else if(kind==="fivem"){
    const server=fiveMList().find(w=>w.owner===owner);if(server)return {kind,server};
  }else if(kind==="openmp"){
    const server=ompList().find(w=>w.owner===owner);if(server)return {kind,server};
  }else if(isGameId(kind)){
    const server=(get<GameWorld[]>(kind)??[]).find(w=>w.owner===owner);if(server)return {kind,server};
  }else if(kind==="terraria"){
    const server=(get<TerrariaWorld[]>("terraria")??[]).find(w=>w.owner===owner);if(server)return {kind,server};
  }else if(kind==="venice-unleashed"){
    const server=(get<VeniceWorld[]>("venice-unleashed")??[]).find(w=>w.owner===owner);if(server)return {kind,server};
  }else if(isDirectGameId(kind)){
    const server=(get<DirectWorld[]>(kind)??[]).find(w=>w.owner===owner);if(server)return {kind,server};
  }else{
    const server=(get<World[]>(kind)??[]).find(w=>w.owner===owner);if(server)return {kind,server};
  }
  throw Error("Server nicht gefunden. Bitte die Serverübersicht neu laden.");
}
const managedParams=(req:{params:unknown})=>z.strictObject({kind:z.enum(MANAGED_KINDS),owner:z.uuid()}).parse(req.params);
function protectDatabase(owner:string){
  if(get(`database:${owner}`))throw Error("Zuerst die verknüpfte Datenbank sichern und separat löschen.");
}
function linkedSql(owner:string){
  const engine=get<Engine>(`database:${owner}`);
  const resource=databaseId(owner);
  return engine?database(owner,engine,vault.databasePassword(resource),resource):null;
}
const databaseId=(owner:string)=>get<string>(`database-id:${owner}`)??owner;
function fiveMSqlPassword(owner:string){
  return get(`database:${owner}`)&&get(`oxmysql:${owner}`)===true?vault.databasePassword(databaseId(owner)):undefined;
}
const sqlKinds=["minecraft","fivem","openmp"] as const;
type Independent={id:string;name:string;engine:Engine};
const independent=()=>get<Independent[]>("independent-databases")??[];
function sqlTransaction(fn:()=>void){
  db.exec("BEGIN IMMEDIATE");
  try{fn();db.exec("COMMIT");}catch(error){db.exec("ROLLBACK");throw error;}
}
app.get("/api/databases",async()=>{
  const rows=allManagedTargets().filter(t=>t.kind==="minecraft"||t.kind==="openmp"||t.kind==="fivem").map(({kind,server})=>({
    owner:server.owner,kind,server:server.name,name:get<string>(`database-name:${server.owner}`)??server.name,
    engine:get<Engine>(`database:${server.owner}`)
  }));
  const pool=independent().map(({id,name,engine})=>({owner:id,kind:"independent",server:null,name,engine}));
  return {list:await Promise.all([...rows,...pool].map(async row=>{
    const state=row.kind==="independent"?"stopped":await managedRunningState(managedServer(row.kind as ManagedKind,row.owner));
    try{
      const status=row.engine?await linkedSql(row.owner)!.status():null;
      return {...row,state,...status};
    }catch{return {...row,state,unknown:true};}
  }))};
});
app.post("/api/databases",async req=>{
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("create"),name:z.string().trim().min(1).max(64),engine:z.enum(["mariadb","mysql"])}),
    z.strictObject({action:z.literal("assign"),id:z.uuid(),kind:z.enum(sqlKinds),owner:z.uuid(),password:z.string().min(1).max(256)})
  ]).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Datenbank verwalten";
  try{
    const pool=independent();
    if(body.action==="create"){
      if(pool.some(row=>row.name.toLowerCase()===body.name.toLowerCase()))throw Error("Name bereits vergeben.");
      const id=randomUUID(),sql=database(id,body.engine,vault.databasePassword(id,true));
      try{
        await sql.create();
        sqlTransaction(()=>{
          set(`database:${id}`,body.engine);
          set("independent-databases",[...pool,{id,name:body.name,engine:body.engine}]);
        });
      }catch(error){
        await sql.destroy();
        vault.remove("database-password",id);
        throw error;
      }
      return {id};
    }
    checkAdminPassword(body.password);
    const row=pool.find(r=>r.id===body.id);
    if(!row)throw Error("Keine freie Datenbank gefunden.");
    const target=managedServer(body.kind,body.owner);
    if(get(`database:${body.owner}`))throw Error("Server hat bereits eine Datenbank.");
    if(await managedRunningState(target)!=="stopped")throw Error("Spielserver zuerst stoppen.");
    const sql=database(body.owner,row.engine,vault.databasePassword(row.id),row.id);
    await sql.connect(target.server.container,managedVolume(body.kind,body.owner).label);
    sqlTransaction(()=>{
      set(`database:${body.owner}`,row.engine);
      set(`database-id:${body.owner}`,row.id);
      set(`database-name:${body.owner}`,row.name);
      set(`database:${row.id}`,null);
      set("independent-databases",pool.filter(r=>r!==row));
    });
    return {ok:true};
  }finally{step="";}
});
async function saveSql(owner:string){
  const sql=linkedSql(owner);
  if(!sql)return;
  const stopped=!(await sql.status()).running;
  if(stopped)await sql.control("start");
  try{return await sql.backup(data);}
  finally{if(stopped)await sql.control("stop");}
}
function dropSql(owner:string,saved?:SqlBackup){
  if(saved)rmSync(sqlFile(data,owner,saved.id),{force:true});
}
async function snapshot(i:Instance,reason:Backup["reason"]):Promise<Backup>{
  const b=await snapshotFiles(i,reason);
  try{return {...b,sql:await saveSql(i.owner)};}
  catch(error){await dropBackup(i,b);throw error;}
}
function sqlCopies(kind:ManagedKind,owner:string){
  const records=get<{sql?:SqlBackup}[]>(kind==="minecraft"?`copies:${owner}`:`managed-backups:${kind}:${owner}`)??[];
  return records.flatMap(b=>b.sql?[b.sql]:[]);
}
async function prepareDatabase(kind:ManagedKind,server:{owner:string;container:string}){
  const sql=linkedSql(server.owner);
  if(!sql)return;
  if(!(await sql.status()).running)await sql.control("start");
  else await sql.ready();
  await sql.connect(server.container,managedVolume(kind,server.owner).label);
}
const databaseRoute="/api/my-servers/:kind/:owner/database";
function databaseTarget(req:{params:unknown}){
  const free=z.strictObject({kind:z.literal("independent"),owner:z.uuid()}).safeParse(req.params);
  if(free.success){
    const owner=free.data.owner,row=independent().find(r=>r.id===owner);
    if(!row)throw Error("Datenbank nicht gefunden.");
    return {owner,kind:null,target:null,key:`database:${owner}`,engine:row.engine};
  }
  const {kind,owner}=managedParams(req);
  if(!["minecraft","fivem","openmp"].includes(kind))throw Error("Datenbank nicht unterstützt.");
  const key=`database:${owner}`;
  return {kind,owner,key,target:managedServer(kind,owner),engine:get<Engine>(key)};
}
const manualCopies=(resource:string)=>get<SqlBackup[]>(`sql-copies:${resource}`)??[];
app.get(`${databaseRoute}/export`,async(req,reply)=>{
  const {kind,owner,engine}=databaseTarget(req);
  const {id}=z.strictObject({id:z.uuid()}).parse(req.query);
  const resource=databaseId(owner);
  const manual=manualCopies(resource).some(copy=>copy.id===id);
  if(!engine||!manual&&(!kind||!sqlCopies(kind,owner).some(copy=>copy.id===id)))throw Error("SQL-Sicherung fehlt.");
  return reply.type("application/octet-stream").header("Content-Disposition",`attachment; filename="spielhafen-${id}.sql"`)
    .send(createReadStream(sqlFile(data,manual?resource:owner,id)));
});
app.get(`${databaseRoute}/tables`,async req=>{
  const {owner}=databaseTarget(req);
  const {table,offset}=z.strictObject({table:z.string().max(64).optional(),offset:z.coerce.number().int().min(0).max(1000000).default(0)}).parse(req.query);
  const sql=linkedSql(owner);
  if(!sql)throw Error("Keine Datenbank vorhanden.");
  return sql.browse(table,offset);
});
type SqlAccount={login:string;role:z.infer<typeof sqlRole>};
const sqlAccounts=(id:string)=>get<SqlAccount[]>(`sql-users:${id}`)??[];
let sqlUpload:{token:string;resource:string;session:string;expires:number}|undefined;
app.post(`${databaseRoute}/import`,{bodyLimit:64*1024*1024},async req=>{
  const {owner,engine,target,kind}=databaseTarget(req),resource=databaseId(owner);
  if(!engine||!sqlUpload||sqlUpload.expires<Date.now()||sqlUpload.resource!==resource||
    sqlUpload.token!==req.headers["x-sql-upload"]||sqlUpload.session!==currentSession(req)?.key)throw Error("Import erneut bestätigen.");
  sqlUpload=undefined;
  if(step||!Buffer.isBuffer(req.body))throw Error("SQL-Import nicht möglich.");
  const copies=manualCopies(resource);
  if(copies.length>=10)throw Error("Maximal zehn manuelle SQL-Sicherungen.");
  step="SQL-Datei in separater Datenbank prüfen";
  try{
    if(target&&await managedRunningState(target)!=="stopped")throw Error("Spielserver zuerst stoppen.");
    let bytes=req.body;
    if(req.headers["x-extension-hash"]){
      if(kind!=="fivem"&&kind!=="openmp")throw Error("Kein unterstütztes Erweiterungspaket.");
      const {files,report}=await inspectExtension(kind,"package.zip",bytes);
      if(report.hash!==req.headers["x-extension-hash"])throw Error("Paket geändert.");
      const index=z.coerce.number().int().min(0).max(31).parse(req.headers["x-sql-index"]);
      const file=files.find(f=>f.path===report.sql[index]?.path);
      if(!file)throw Error("SQL-Datei fehlt.");
      bytes=file.data;
    }
    const saved=await database(resource,engine,vault.databasePassword(resource)).importFile(data,bytes);
    try{set(`sql-copies:${resource}`,[{...saved,imported:true},...copies]);}
    catch(error){dropSql(resource,saved);throw error;}
    return {ok:true,id:saved.id};
  }finally{step="";}
});
app.get(databaseRoute,async req=>{
  const {owner,engine,kind}=databaseTarget(req);
  if(!engine)return {engine:null};
  try{return {...await linkedSql(owner)!.status(),oxmysql:kind==="fivem"&&get(`oxmysql:${owner}`)===true,users:sqlAccounts(databaseId(owner)),copies:[
    ...manualCopies(databaseId(owner)).map(({id,at,engine,imported})=>({id,at,engine,manual:true,imported})),
    ...(kind?sqlCopies(kind,owner).map(({id,at,engine})=>({id,at,engine})):[])
  ]};}
  catch{return {engine,unknown:true};}
});
app.post(databaseRoute,async(req,reply)=>{
  const {kind,owner,key,target,engine}=databaseTarget(req);
  const resource=databaseId(owner);
  const password=z.string().min(1).max(256);
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("import"),password}),
    z.strictObject({action:z.literal("oxmysql"),enabled:z.boolean(),password}),
    z.strictObject({action:z.literal("edit"),password,table:z.string().max(64),column:z.string().max(64),id:z.string().max(512),old:z.string().max(512).nullable(),value:z.string().max(2048).nullable()}),
    z.strictObject({action:z.literal("user"),password,login:sqlUser,role:sqlRole}),
    z.strictObject({action:z.enum(["user-password","remove-user"]),password,login:sqlUser}),
    z.strictObject({action:z.literal("create"),engine:z.enum(["mariadb","mysql"])}),
    z.strictObject({action:z.enum(["start","restart","stop","backup"])}),
    z.strictObject({action:z.literal("migrate-schema"),password,sql:z.string().min(1).max(16000)}),
    z.strictObject({action:z.literal("event-scheduler"),password,enabled:z.boolean()}),
    z.strictObject({action:z.literal("restore"),id:z.uuid(),password:z.string().min(1).max(256),mode:z.enum(["replace","append","merge"]).default("replace")}),
    z.strictObject({action:z.literal("drop-copy"),id:z.uuid(),password:z.string().min(1).max(256)}),
    z.strictObject({action:z.enum(["delete","credentials","rotate"]),password:z.string().min(1).max(256)})
  ]).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Datenbank verwalten";
  try{
    if("password" in body)checkAdminPassword(body.password);
    if(body.action==="credentials"){
      if(!engine)throw Error("Keine Datenbank vorhanden.");
      return reply.header("Cache-Control","no-store").send({password:vault.databasePassword(resource)});
    }
    if(target&&await managedRunningState(target)!=="stopped")throw Error("Spielserver zuerst stoppen.");
    if(body.action==="create"){
      if(engine||!target||!kind)throw Error("Datenbank bereits vorhanden.");
      const sql=database(owner,body.engine,vault.databasePassword(owner,true));
      await sql.create();
      set(key,body.engine);
      await sql.connect(target.server.container,managedVolume(kind,owner).label);
      return sql.status();
    }
    if(!engine)throw Error("Keine Datenbank vorhanden.");
    const sql=linkedSql(owner)!;
    if(body.action==="oxmysql"){
      if(target?.kind!=="fivem")throw Error("FiveM erforderlich.");
      if(body.enabled){
        const {enabled,items}=await fivemResources(target);
        if(!enabled.includes("oxmysql")||!items.includes("oxmysql"))throw Error("Zuerst oxmysql als Ressource unter Erweiterungen installieren.");
      }
      set(`oxmysql:${owner}`,body.enabled);
      return {ok:true};
    }
    if(body.action==="import"){
      sqlUpload={token:token(),resource,session:currentSession(req)!.key,expires:Date.now()+120000};
      return {token:sqlUpload.token};
    }
    if(body.action==="edit"){
      await sql.edit(body.table,body.column,body.id,body.old,body.value);
      return {ok:true};
    }
    if(body.action==="event-scheduler"){
      await sql.setEventScheduler(body.enabled);
      return sql.status();
    }
    if("login" in body){
      const users=sqlAccounts(resource),existing=users.find(u=>u.login===body.login);
      if(body.action!=="user"&&!existing)throw Error("Benutzer nicht gefunden.");
      if(body.action==="user-password")return {password:vault.sqlKey(resource,body.login)};
      if(!existing&&users.length>=20)throw Error("Maximal 20 zusätzliche Benutzer.");
      const secret=vault.sqlKey(resource,body.login,!existing);
      const remaining=users.filter(u=>u!==existing);
      await sql.user(vault.sqlKey(resource,undefined,true),body.login,body.action==="user"?body.role:"delete",secret);
      if(body.action==="user")remaining.push({login:body.login,role:body.role});
      else vault.remove("sql-user",`${resource}:${body.login}`);
      set(`sql-users:${resource}`,remaining);
      return {ok:true};
    }
    if(body.action==="rotate"){
      const next=vault.pendingDatabasePassword(resource,true)!;
      const changed=database(owner,engine,next,resource);
      if(!(await changed.status()).available)await sql.rotate(next);
      if(!(await changed.status()).available)throw Error("Passwortwechsel nicht bestätigt. Bitte erneut versuchen.");
      vault.commitDatabasePassword(resource);
      return {ok:true};
    }
    const manual=manualCopies(resource);
    const direct=database(resource,engine,vault.databasePassword(resource));
    if(body.action==="migrate-schema"){
      if(manual.length>=10)throw Error("Für die Sicherheitssicherung zuerst Platz unter den manuellen SQL-Sicherungen schaffen.");
      const saved=await direct.migrateSchema(data,body.sql,copy=>set(`sql-copies:${resource}`,[copy,...manual]));
      return {ok:true,id:saved.id};
    }
    if(body.action==="backup"){
      if(manual.length>=10)throw Error("Maximal zehn manuelle SQL-Sicherungen.");
      const saved=await direct.backup(data);
      try{set(`sql-copies:${resource}`,[saved,...manual]);}
      catch(error){dropSql(resource,saved);throw error;}
      return {ok:true};
    }
    if(body.action==="restore"||body.action==="drop-copy"){
      const own=manual.find(b=>b.id===body.id);
      if(body.action==="drop-copy"){
        if(!own)throw Error("Manuelle Sicherung fehlt.");
        dropSql(resource,own);
        set(`sql-copies:${resource}`,manual.filter(b=>b!==own));
        return {ok:true};
      }
      const saved=own||(kind&&sqlCopies(kind,owner).find(b=>b.id===body.id));
      if(!saved)throw Error("SQL-Sicherung fehlt.");
      if(body.action==="restore"){
        if(body.mode!=="replace"&&!own)throw Error("Ergänzen und Zusammenführen sind nur mit manuellen SQL-Sicherungen verfügbar.");
        if(body.mode==="replace")await (own?direct:sql).restore(data,saved,async()=>{});
        else{
          const result=await direct.merge(data,saved,body.mode);
          return {...await sql.status(),imported:result};
        }
      }
      return sql.status();
    }
    if(body.action==="delete"){
      if(manual.length)throw Error("Manuelle SQL-Sicherungen zuerst herunterladen und entfernen.");
      await sql.destroy(target?.server.container);
      sqlTransaction(()=>{
        set(key,null);
        set(`database-id:${owner}`,null);
        set(`database-name:${owner}`,null);
        set(`oxmysql:${owner}`,null);
        if(!target)set("independent-databases",independent().filter(row=>row.id!==owner));
        vault.remove("database-password",resource);
        vault.remove("database-pending",resource);
        vault.remove("sql-manager",resource);
        for(const user of sqlAccounts(resource))vault.remove("sql-user",`${resource}:${user.login}`);
        set(`sql-users:${resource}`,null);
      });
      return {engine:null};
    }
    if(body.action==="start"&&target&&kind)await prepareDatabase(kind,target.server);
    else await sql.control(body.action);
    return sql.status();
  }finally{step="";}
});
async function controlManaged(kind:ManagedKind,owner:string,action:"start"|"stop"|"restart"){
  const target=managedServer(kind,owner);
  const doStop=async()=>{
    switch(target.kind){
      case "minecraft":{
        const i=target.server;
        if(await inspect(i)){await control(i,"stop");await restoreComments(i,get<string[]>("comments:"+i.owner)??[]).catch(()=>{});}
        return;
      }
      case "fivem":await fivemControl(target.server,"stop");return;
      case "openmp":await ompControl(target.server,"stop");return;
      case "enshrouded":case "cs2":await worldControl(target.server,"stop");return;
      case "terraria":await terrariaControl(target.server,"stop");return;
      case "venice-unleashed":await veniceControl(target.server,"stop");return;
      default:
        if(isDirectGameId(target.kind)){await directAdapter(target.kind)!.control(target.server as DirectWorld,"stop");return;}
        await gameControl(target.server as GameWorld,"stop");return;
    }
  };
  const doStart=async()=>{
    switch(target.kind){
      case "minecraft":{
        let i=target.server;
        if(await inspect(i))return;
        if(!i.console){
          const prepared=minecraftLimitsForHeap(i.owner,i.heap);
          const updated=await reconfigure(template,i,{...i},{},undefined,undefined,prepared.settings);
          store(updated);await retire(i);i=updated;
        }
        await remember(i).catch(()=>{});
        await prepareDatabase("minecraft",i);
        await start(i);
        return;
      }
      case "fivem":
        if((await fivemInspect(target.server)).running)return;
        await prepareDatabase("fivem",target.server);
        await fivemControl(target.server,"start",vault.read("cfx-registration-key","global"),fiveMSqlPassword(target.server.owner));return;
      case "openmp":await prepareDatabase("openmp",target.server);await ompControl(target.server,"start");return;
      case "enshrouded":await worldControl(target.server,"start");return;
      case "cs2":
        if(await worldStatus(target.server)==="running")return;
        await worldControl(target.server,"start",vault.read("steam-token",target.server.owner));return;
      case "terraria":await terrariaControl(target.server,"start");return;
      case "venice-unleashed":{
        if(await veniceStatus(target.server)==="running")return;
        const key=vault.readBytes("server-key",target.server.owner),token=vault.read("ea-token",target.server.owner);
        if(!key?.length||!token)throw Error("VU-Server-Key oder EA-Token fehlt im Tresor. Bitte im Tresor ergänzen.");
        await veniceControl(target.server,"start",{key,token});return;
      }
      default:
        if(isDirectGameId(target.kind)){await directAdapter(target.kind)!.control(target.server as DirectWorld,"start");return;}
        if(await gameStatus(target.server as GameWorld)==="running")return;
        await gameControl(target.server as GameWorld,"start",await gameCredentials((target.server as GameWorld).game,target.server.owner));return;
    }
  };
  if(action==="stop"||action==="restart")await doStop();
  if(action==="start"||action==="restart")await doStart();
}
// Delegierte Konten erhalten ausschließlich diese reduzierte Serveransicht.
function memberServer(target:ManagedServer){
  return {id:target.server.owner,name:portServerName(target),game:portServerGameLabel(target)};
}
type NodeLink={origin:string;servers:string[];id:string};
const localLink=()=>get<NodeLink>("node-link");
let linking=false,linkConnected=false;
let receipt:{job:string;ok:boolean}|undefined;
type ConsoleShare={server:string;grant:string;expires:number;commands:boolean;output?:string};
let sharedConsole:ConsoleShare|undefined;
let sharedDocument:SharedDocument|undefined;
function activeDocument(){
  if(sharedDocument&&sharedDocument.expires>Date.now())return sharedDocument;
  sharedDocument=undefined;
}
function publicDocument(){
  const file=activeDocument();
  if(file){const {hash,...view}=file;return view;}
}
function activeConsole(){
  if(sharedConsole&&sharedConsole.expires>Date.now())return sharedConsole;
  sharedConsole=undefined;
}
function consoleInfo(){
  const share=activeConsole();
  if(share)return {server:share.server,commands:share.commands,expires:share.expires};
}
async function consoleSnapshot(targets:ManagedServer[]){
  const share=activeConsole();
  const target=targets.find(t=>t.server.owner===share?.server);
  if(!share||!target)return;
  try{
    const {log}=await managedLogs(target);
    if(activeConsole()!==share)return;
    return {...share,commands:share.commands?Object.keys(nodeCommands(target.kind)):[],log:remoteLog(log)};
  }catch{return;}
}
let offer:z.infer<typeof installOffer>|undefined;
let offerExposure:Exposure="local";
function activeOffer(){
  return offer&&offer.expires>Date.now()?offer:undefined;
}
async function provisionTerraria(link:NodeLink,job:string,plan:z.infer<typeof installPlan>,port:number,exposure:Exposure){
  let ok=false;
  try{
    const installed=await terrariaAction({action:"install",name:plan.name,edition:plan.edition,port,exposure});
    const current=localLink();
    if(current?.id===link.id&&"id" in installed&&installed.id){
      set("node-link",{...current,servers:[...current.servers,installed.id]});
      ok=true;
    }
  }catch{ /* Installation details stay on the local panel. */ }
  if(localLink()?.id===link.id)receipt={job,ok};
}
async function exchange(link:NodeLink,key:string,code?:string){
  const pending=receipt;
  const targets=allManagedTargets().filter(t=>link.servers.includes(t.server.owner));
  const servers=await Promise.all(targets.map(async target=>({...memberServer(target),state:await managedRunningState(target)})));
  const frame=code?undefined:await consoleSnapshot(targets);
  if(!code&&localLink()?.id!==link.id)return;
  if(!code&&!servers.some(s=>s.id===sharedDocument?.server&&s.state==="stopped"))sharedDocument=undefined;
  const nonce=randomUUID();
  const response=await fetch(link.origin+"/api/agent/report",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
    headers:{origin:link.origin,"content-type":"application/json"},
    body:JSON.stringify({key,code,nonce,servers,frame,backup:code?undefined:activeBackup(),document:code?undefined:publicDocument(),result:code?undefined:pending,offer:code?undefined:activeOffer(),platform:process.platform,
      cores:availableParallelism(),memory:totalmem(),free:freemem()})
  });
  if(!response.ok||!response.body)throw Error(`HTTP ${response.status}`);
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let text="";
  for await(const part of response.body){
    text+=decoder.decode(part,{stream:true});
    if(text.length>65536)throw Error();
  }
  text+=decoder.decode();
  const result=z.strictObject({ok:z.literal(true),command:nodeCommand.optional()}).parse(JSON.parse(text));
  if(!code&&localLink()?.id===link.id){
    if(receipt===pending)receipt=undefined;
    const command=result.command;
    if(!command||command.nonce!==nonce)return;
    if(command.action==="install"){
      const allowed=activeOffer();
      if(!allowed||allowed.grant!==command.plan.grant||step||link.servers.length>=32){
        receipt={job:command.job,ok:false};
        return;
      }
      offer=undefined;
      void provisionTerraria(link,command.job,command.plan,allowed.port,offerExposure);
      return;
    }
    const target=targets.find(t=>t.server.owner===command.server);
    let ok=false;
    if(target&&!step&&(command.action==="backup"||command.action==="restore")){
      const permission=activeBackup(),backupId=backupPermission?.backupId;
      if(permission?.grant===command.grant&&permission.server===command.server&&Boolean(backupId)===(command.action==="restore")){
        backupPermission=undefined;
        const finish=(ok:boolean)=>{if(localLink()?.id===link.id)receipt={job:command.job,ok};};
        void runNodeBackup(target,backupId).then(()=>finish(true),()=>finish(false));
      }else receipt={job:command.job,ok:false};
      return;
    }
    if(target&&!step&&command.action!=="backup"&&command.action!=="restore"){
      step="Node: Spielserver steuern";
      try{
        const state=await managedRunningState(target);
        if(state!=="unknown"&&localLink()?.id===link.id){
          if(command.action==="edit"){
            const file=activeDocument();
            if(state!=="stopped"||file?.grant!==command.grant||file.server!==command.server||!file.editable)throw Error();
            sharedDocument=undefined;
            await writeDocument(target,file,command.text);
          }else if(command.action==="console"){
            const share=activeConsole();
            const line=nodeCommands(target.kind)[command.command];
            if(state!=="running"||!line||!share?.commands||share.grant!==command.grant||share.server!==command.server)throw Error();
            const answer=await sendManagedCommand(target,line);
            share.output=remoteLog(answer.output).slice(-2000);
          }else await controlManaged(target.kind,command.server,command.action);
          ok=true;
        }
      }catch{ /* Only send a success flag to the controller. */ }
      finally{step="";}
    }
    if(localLink()?.id===link.id)receipt={job:command.job,ok};
  }
}
function nodeCopies(target:ManagedServer){
  return target.kind==="minecraft"?copies(target.server).map(b=>({id:b.name,at:b.at,sql:!!b.sql})):
    (get<ManagedBackup[]>(`managed-backups:${target.kind}:${target.server.owner}`)??[]).map(b=>({id:b.id,at:b.at,sql:!!b.sql}));
}
app.get("/api/nodes/link",async()=>({
  link:localLink(),connected:linkConnected,servers:allManagedTargets().map(t=>({...memberServer(t),backups:nodeCopies(t),
    world:t.kind==="terraria"&&t.server.edition!=="tmodloader"})),offer:activeOffer(),backup:activeBackup(),
  console:consoleInfo(),document:publicDocument()
}));
function worldPeer(req:FastifyRequest){
  const key=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!key)return;
  const hash=digest(key);
  return fleet().find(n=>n.digest===hash&&n.servers!==undefined);
}
app.post("/api/agent/world",{bodyLimit:worldLimit},async(req,reply)=>{
  const peer=worldPeer(req);
  if(!peer)return forbidden(reply);
  if(Buffer.isBuffer(req.body))return {ticket:publishWorld(peer.id,req.body)};
  const {ticket}=z.strictObject({ticket:z.string().regex(/^[a-f0-9]{48}$/)}).parse(req.body);
  return reply.type("application/octet-stream").send(claimWorld(peer.id,ticket));
});
app.post("/api/nodes/world",async req=>{
  const {server,password,transfer}=z.strictObject({server:z.uuid(),password:z.string().min(1).max(256),
    transfer:z.string().regex(/^[a-f0-9]{48}\.[a-f0-9]{64}$/).optional()}).parse(req.body);
  checkAdminPassword(password);
  const link=localLink(),target=allManagedTargets().find(t=>t.server.owner===server);
  if(!link?.servers.includes(server)||target?.kind!=="terraria"||target.server.edition==="tmodloader"||step)
    throw Error("Freigabe nicht möglich.");
  const key=vault.read("node-link",link.id);
  if(!key)throw Error("Freigabe nicht möglich.");
  step="Terraria-Welt übertragen";
  try{
    if(await managedRunningState(target)!=="stopped")throw Error("Server zuerst stoppen.");
    const data=transfer?undefined:await worldFile(target);
    if(localLink()?.id!==link.id)throw Error("Freigabe nicht möglich.");
    const response=await fetch(link.origin+"/api/agent/world",{method:"POST",redirect:"error",signal:AbortSignal.timeout(180000),
      headers:{origin:link.origin,authorization:`Bearer ${key}`,"content-type":data?"application/octet-stream":"application/json"},
      body:data?new Uint8Array(data):JSON.stringify({ticket:transfer!.split(".")[0]})});
    if(!response.ok||!response.body)throw Error("Weltübertragung fehlgeschlagen.");
    const chunks:Buffer[]=[];
    let size=0;
    for await(const part of response.body){
      size+=part.length;
      if(size>(data?1024:worldLimit))throw Error("Weltübertragung fehlgeschlagen.");
      chunks.push(Buffer.from(part));
    }
    const result=Buffer.concat(chunks);
    if(data){
      const {ticket}=z.strictObject({ticket:z.string().regex(/^[a-f0-9]{48}$/)}).parse(JSON.parse(result.toString()));
      return {transfer:`${ticket}.${worldHash(data)}`};
    }
    checkWorld(result);
    if(worldHash(result)!==transfer!.split(".")[1]||localLink()?.id!==link.id)throw Error("Weltübertragung fehlgeschlagen.");
    await storeManagedSnapshot(target);
    if(localLink()?.id!==link.id)throw Error("Freigabe nicht möglich.");
    await worldFile(target,result);
    return {ok:true};
  }finally{step="";}
});
app.post("/api/nodes/documents",async(req,reply)=>{
  const {server}=z.strictObject({server:z.uuid()}).parse(req.body);
  const target=allManagedTargets().find(t=>t.server.owner===server);
  if(!target||!localLink()?.servers.includes(server))return forbidden(reply);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Freigaben prüfen";
  try{return {files:await documentChoices(target)};}
  finally{step="";}
});
app.post("/api/nodes/link",async req=>{
  const password=z.string().min(1).max(256);
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("disconnect"),password}),
    z.strictObject({action:z.literal("backup"),server:z.uuid().nullable(),backupId:z.string().min(1).max(256).optional(),password}),
    z.strictObject({action:z.literal("document"),server:z.uuid(),path:z.string().min(1).max(256),field:z.string().max(128).optional(),editable:z.boolean(),password}),
    z.strictObject({action:z.literal("close-document"),password}),
    z.strictObject({action:z.literal("console"),server:z.uuid().nullable(),commands:z.boolean(),password}),
    z.strictObject({action:z.literal("offer"),port:installPort.nullable(),password,exposure:exposureSchema.optional()}),
    z.strictObject({action:z.literal("connect"),password,origin:z.string().max(300),
      code:z.string().regex(/^[a-f0-9]{32}$/),servers:z.array(z.uuid()).max(32)})
  ]).parse(req.body);
  checkAdminPassword(body.password);
  if(linking)throw Error("Ein Vorgang läuft bereits.");
  if(body.action==="backup"){
    if(!body.server){backupPermission=undefined;return {ok:true};}
    const link=localLink(),target=allManagedTargets().find(t=>t.server.owner===body.server);
    if(!link||!link.servers.includes(body.server)||!target||step||await managedRunningState(target)!=="stopped"||link.id!==localLink()?.id)
      throw Error("Server zuerst stoppen.");
    const saved=nodeCopies(target).find(b=>b.id===body.backupId);
    if(body.backupId&&!saved)throw Error("Freigabe nicht möglich.");
    const database=backupDatabase(body.server);
    if(saved&&(saved.sql!==!!database||(target.kind==="minecraft"&&database)))
      throw Error("SQL-Zuordnung prüfen. Minecraft mit SQL lokal wiederherstellen.");
    backupPermission={server:body.server,grant:randomUUID(),expires:Date.now()+600000,backupId:saved?.id,restoreAt:saved?.at,sql:!!database,database};
    return {ok:true};
  }
  if(body.action==="close-document"){sharedDocument=undefined;return {ok:true};}
  if(body.action==="document"){
    const link=localLink(),target=allManagedTargets().find(t=>t.server.owner===body.server);
    if(!target||!link?.servers.includes(body.server)||activeDocument())throw Error("Freigabe nicht möglich.");
    if(step)throw Error("Ein Vorgang läuft bereits.");
    step="Freigabe vorbereiten";
    try{
      const file=await prepareDocument(target,body.path,body.field,body.editable);
      if(localLink()?.id!==link.id)throw Error("Freigabe nicht möglich.");
      sharedDocument=file;
      return {ok:true};
    }finally{step="";}
  }
  if(body.action==="console"){
    const server=body.server;
    if(server&&(!localLink()?.servers.includes(server)||!allManagedTargets().some(t=>t.server.owner===server)))
      throw Error("Freigabe nicht möglich.");
    sharedConsole=server?{server,grant:randomUUID(),commands:body.commands,expires:Date.now()+900000}:undefined;
    return {ok:true};
  }
  if(body.action==="offer"){
    const link=localLink();
    if(!link||link.servers.length>=32)throw Error("Freigabe nicht möglich.");
    if(body.port===null){offer=undefined;return {ok:true};}
    if(step)throw Error("Ein Vorgang läuft bereits.");
    await requirePorts("terraria",body.port);
    if(localLink()?.id!==link.id||step)throw Error("Freigabe nicht möglich.");
    offerExposure=body.exposure??"local";
    offer={grant:randomUUID(),port:body.port,expires:Date.now()+600000};
    return {ok:true};
  }
  if(body.action==="disconnect"){
    const previous=localLink();
    set("node-link",null);
    backupPermission=undefined;
    sharedDocument=undefined;
    sharedConsole=undefined;
    offer=undefined;
    if(previous)vault.remove("node-link",previous.id);
    receipt=undefined;
    linkConnected=false;
    return {ok:true};
  }
  const available=new Set(allManagedTargets().map(t=>t.server.owner));
  if(localLink()||body.servers.some(id=>!available.has(id)))throw Error("Freigabe nicht möglich.");
  const origin=body.origin.trim().replace(/\/$/,"");
  if(!(/^https:\/\/[a-z0-9.-]+(:\d+)?$/.test(origin)||
      (process.env.PANEL_NODE_TEST_LOOPBACK==="1"&&/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)))||
      new URL(origin).origin!==origin)throw Error("HTTPS-Adresse des zentralen Panels prüfen.");
  const link={origin,id:randomUUID(),servers:body.servers};
  const key=randomBytes(32).toString("hex");
  linking=true;
  try{
    await exchange(link,key,body.code);
    vault.save("node-link",link.id,key);
    set("node-link",link);
    linkConnected=true;
    return {ok:true};
  }catch{
    throw Error("Kopplung fehlgeschlagen. Adresse und Einmalcode prüfen.");
  }
  finally{linking=false;}
});
async function reportLocalServers(){
  const link=localLink();
  if(link){
    try{
      const key=vault.read("node-link",link.id);
      if(!key)throw Error();
      await exchange(link,key);
      if(localLink()?.id===link.id)linkConnected=true;
    }catch{if(localLink()?.id===link.id)linkConnected=false;}
  }
  setTimeout(reportLocalServers,receipt&&linkConnected?300:6000).unref();
}
app.get("/api/member/servers",async(req,reply)=>{
  const member=currentSession(req)?.member;
  if(!member)return forbidden(reply);
  const targets=allManagedTargets().filter(target=>member.servers.includes(target.server.owner));
  return {list:await Promise.all(targets.map(async target=>({
    ...memberServer(target),state:await managedRunningState(target)
  }))),busy:step!==""};
});
app.post("/api/member/servers/control",async(req,reply)=>{
  const {id,action}=z.strictObject({id:z.uuid(),action:z.enum(["start","stop","restart"])}).parse(req.body);
  const member=currentSession(req)?.member;
  if(member?.role!=="operator"||!member.servers.includes(id))return forbidden(reply);
  const target=allManagedTargets().find(entry=>entry.server.owner===id);
  if(!target)return forbidden(reply);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Spielserver steuern";
  try{
    const state=await managedRunningState(target);
    if(state==="unknown")throw Error("Serverstatus unbekannt. Docker prüfen.");
    await controlManaged(target.kind,id,action);
    return {ok:true};
  }finally{step="";}
});

app.get("/api/members",async()=>({
  members:members().map(memberInfo),servers:allManagedTargets().map(memberServer)
}));
app.post("/api/members",async req=>{
  const adminPassword=z.string().min(1).max(256);
  const password=z.string().min(12).max(256);
  const assignment={role:memberRole,servers:z.array(z.uuid()).max(300)};
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("create"),adminPassword,login:memberLogin,password,...assignment}),
    z.strictObject({action:z.literal("access"),adminPassword,id:z.uuid(),...assignment}),
    z.strictObject({action:z.literal("password"),adminPassword,id:z.uuid(),password}),
    z.strictObject({action:z.literal("delete"),adminPassword,id:z.uuid()})
  ]).parse(req.body);
  checkAdminPassword(body.adminPassword);
  const all=members();
  if("servers" in body){
    const existing=new Set(allManagedTargets().map(target=>target.server.owner));
    if(body.servers.some(id=>!existing.has(id)))throw Error("Mindestens ein zugewiesener Server existiert nicht mehr.");
  }
  if(body.action==="create"){
    if(all.length>=50)throw Error("Maximal 50 zusätzliche Panel-Konten.");
    if(body.login==="admin"||all.some(member=>member.login===body.login))throw Error("Dieser Benutzername ist bereits vergeben.");
    const member:Member={id:randomUUID(),login:body.login,role:body.role,servers:[...new Set(body.servers)],...credential(body.password)};
    saveMembers([...all,member]);
    return memberInfo(member);
  }
  const member=all.find(item=>item.id===body.id);
  if(!member)throw Error("Panel-Konto nicht gefunden.");
  const updated=body.action==="access"?{...member,role:body.role,servers:[...new Set(body.servers)]}:
    body.action==="password"?{...member,...credential(body.password)}:undefined;
  sqlTransaction(()=>{
    saveMembers(all.flatMap(item=>item.id===member.id?(updated?[updated]:[]):[item]));
    revokeAccountAccess(member.id);
    if(body.action==="delete"){
      set(factorKey(member.id),null);
      vault.remove("panel-member-totp",member.id);
    }
  });
  return {ok:true};
});
const TASKS_KEY="automation:tasks";
const allTasks=()=>get<ScheduledTask[]>(TASKS_KEY)??[];
const saveTasks=(list:ScheduledTask[])=>set(TASKS_KEY,list);
function tasksFor(kind:string,owner:string){return allTasks().filter(task=>task.kind===kind&&task.owner===owner);}
function removeAutomation(kind:string,owner:string){
  db.prepare("DELETE FROM settings WHERE k=?").run(resourceKey(kind,owner));
  const all=allTasks(),next=all.filter(task=>!(task.kind===kind&&task.owner===owner));
  if(next.length!==all.length)saveTasks(next);
}
async function purgeManagedBackups(kind:ManagedKind,owner:string){
  const key=`managed-backups:${kind}:${owner}`,list=get<ManagedBackup[]>(key)??[];
  for(const backup of list){try{await deleteManagedBackup({kind,server:{owner}} as ManagedServer,backup);dropSql(owner,backup.sql);}catch{}}
  if(list.length)set(key,null);
}
const taskStepSchema=z.strictObject({action:z.enum(["start","stop","restart","command"]),command:z.string().max(2048).optional(),waitSeconds:z.int().min(0).max(MAX_STEP_WAIT_SECONDS).optional()});
const taskScheduleSchema=z.discriminatedUnion("type",[
  z.strictObject({type:z.literal("interval"),minutes:z.int().min(1).max(10080)}),
  z.strictObject({type:z.literal("daily"),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),days:z.array(z.int().min(0).max(6)).min(1).max(7)}),
  z.strictObject({type:z.literal("once"),at:z.int().positive()})
]);
function taskStepsFor(kind:ManagedKind,steps:TaskStep[]){
  const normalized=normalizeTaskSteps(steps);
  if(normalized.some(step=>step.action==="command")&&!consoleSupport(kind).supported)
    throw Error(consoleSupport(kind).reason??"Für dieses Spiel ist keine Konsoleneingabe verfügbar.");
  return normalized;
}
async function performAutomationTask(task:ScheduledTask,scheduled:boolean){
  const at=Date.now();
  let ok=true,error:string|undefined,missing=false;
  try{
    const target=managedServer(task.kind as ManagedKind,task.owner);
    for(const [index,item] of task.steps.entries()){
      step=`Geplante Aktion · ${task.label} · Schritt ${index+1}/${task.steps.length}`;
      if(item.action==="command")await sendManagedCommand(target,item.command??"");
      else await controlManaged(task.kind as ManagedKind,task.owner,item.action);
      if(item.waitSeconds)await new Promise(resolve=>setTimeout(resolve,item.waitSeconds!*1000));
    }
  }catch(e){
    ok=false;error=e instanceof Error?e.message:String(e);
    if(error.startsWith("Server nicht gefunden"))missing=true;
  }
  const all=allTasks(),index=all.findIndex(item=>item.id===task.id);
  if(index>=0){
    const current=all[index];
    const updated:ScheduledTask={...current,lastRun:{at,ok,error,durationMs:Date.now()-at}};
    if(missing){updated.enabled=false;updated.nextRun=null;}
    else if(scheduled){
      if(current.schedule.type==="once"){updated.enabled=false;updated.nextRun=null;}
      else updated.nextRun=current.enabled?nextOccurrence(current.schedule,Date.now()):null;
    }
    all[index]=updated;saveTasks(all);
  }
  return {ok,error};
}
let automationBusy=false;
async function runAutomationDue(){
  if(moving)return;
  if(automationBusy||step)return;
  const now=Date.now();
  const due=allTasks().filter(task=>isTaskDue(task,now)&&!pendingMove(task.kind,task.owner)).sort((a,b)=>(a.nextRun??0)-(b.nextRun??0))[0];
  if(!due)return;
  automationBusy=true;step=`Geplante Aktion · ${due.label}`;
  try{await performAutomationTask(due,true);}finally{step="";automationBusy=false;}
}
setTimeout(()=>void runAutomationDue(),5000).unref();
setInterval(()=>void runAutomationDue(),15000).unref();
async function renewHytale(){
  for(const w of get<GameWorld[]>("hytale")??[]){
    if(hytale.connected(w.owner)&&await gameStatus(w).catch(()=>"unknown")==="running")
      await hytale.session(w.owner,true).catch(()=>{});
  }
}
setInterval(()=>void renewHytale().catch(()=>{}),15*60*1000).unref();
app.get("/api/my-servers/:kind/:owner/automation",async req=>{
  const {kind,owner}=managedParams(req);
  return {tasks:tasksFor(kind,owner),console:consoleSupport(kind as ManagedKind),now:Date.now()};
});
app.post("/api/my-servers/:kind/:owner/automation",async req=>{
  const {kind,owner}=managedParams(req),k=kind as ManagedKind;
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("create"),label:z.string().trim().max(MAX_TASK_LABEL).optional(),enabled:z.boolean().optional(),schedule:taskScheduleSchema,steps:z.array(taskStepSchema).min(1).max(MAX_TASK_STEPS)}),
    z.strictObject({action:z.literal("update"),id:z.uuid(),label:z.string().trim().max(MAX_TASK_LABEL).optional(),enabled:z.boolean(),schedule:taskScheduleSchema,steps:z.array(taskStepSchema).min(1).max(MAX_TASK_STEPS)}),
    z.strictObject({action:z.enum(["enable","disable","delete","run"]),id:z.uuid()})
  ]).parse(req.body);
  managedServer(k,owner);
  const list=tasksFor(kind,owner);
  if(body.action==="create"||body.action==="update"){
    validateTaskSchedule(body.schedule);
    if(body.schedule.type==="once"&&body.schedule.at<=Date.now()+1000)throw Error("Der einmalige Zeitpunkt muss in der Zukunft liegen.");
    const steps=taskStepsFor(k,body.steps as TaskStep[]);
    const fallbackLabel=steps.length===1?({start:"Server starten",stop:"Server stoppen",restart:"Server neu starten",command:"Konsolenbefehl"})[steps[0].action]:"Ablauf";
    const label=body.label?.trim()||fallbackLabel;
    const now=Date.now();
    if(body.action==="create"){
      const task:ScheduledTask={id:randomUUID(),kind,owner,label,enabled:body.enabled??true,schedule:body.schedule,steps,nextRun:null,createdAt:now};
      task.nextRun=task.enabled?nextOccurrence(task.schedule,now):null;
      saveTasks([...allTasks(),task]);
    }else{
      const current=list.find(task=>task.id===body.id);
      if(!current)throw Error("Aktion nicht gefunden. Bitte neu laden.");
      const updated:ScheduledTask={...current,label,enabled:body.enabled,schedule:body.schedule,steps,nextRun:body.enabled?nextOccurrence(body.schedule,now):null};
      saveTasks(allTasks().map(task=>task.id===current.id?updated:task));
    }
    return {ok:true,tasks:tasksFor(kind,owner)};
  }
  const task=list.find(item=>item.id===body.id);
  if(!task)throw Error("Aktion nicht gefunden. Bitte neu laden.");
  if(body.action==="delete"){
    saveTasks(allTasks().filter(item=>item.id!==task.id));
    return {ok:true,tasks:tasksFor(kind,owner)};
  }
  if(body.action==="enable"||body.action==="disable"){
    const enabled=body.action==="enable";
    const next=enabled?nextOccurrence(task.schedule,Date.now()):null;
    if(enabled&&next===null)throw Error("Der Zeitpunkt dieser einmaligen Aktion liegt in der Vergangenheit. Bitte bearbeiten.");
    saveTasks(allTasks().map(item=>item.id===task.id?{...item,enabled,nextRun:next}:item));
    return {ok:true,tasks:tasksFor(kind,owner)};
  }
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte kurz warten.");
  automationBusy=true;step=`Geplante Aktion · ${task.label}`;
  try{
    const result=await performAutomationTask(task,false);
    if(!result.ok)throw Error(`Aktion fehlgeschlagen: ${result.error??"Unbekannter Fehler"}`);
    return {ok:true,tasks:tasksFor(kind,owner)};
  }finally{step="";automationBusy=false;}
});
// ARK-Mods: Namen zu IDs optional über Steam (ASE) bzw. CurseForge (ASA, nur mit gespeichertem API-Key) anreichern.
// Fehler oder fehlende Keys lassen die Liste bei den reinen IDs; nichts davon blockiert die Mod-Verwaltung.
const modMetadataCache=new Map<string,{at:number;value:ModMetadata|null}>();
const MOD_METADATA_TTL_MS=10*60_000;
function applyModMetadata(entry:ModEntry,info:ModMetadata){
  if(info.title)entry.title=info.title;
  if(info.summary)entry.description=info.summary;
  if(info.url)entry.url=info.url;
}
async function enrichArkMods(overview:ModsOverview){
  if(overview.mode!=="ark-asa"&&overview.mode!=="ark-se")return;
  const now=Date.now(),prefix=`${overview.mode}:`,pending:string[]=[];
  if(modMetadataCache.size>1000)modMetadataCache.clear();
  for(const entry of overview.entries){
    const cached=modMetadataCache.get(prefix+entry.name);
    if(cached&&now-cached.at<MOD_METADATA_TTL_MS){if(cached.value)applyModMetadata(entry,cached.value);}
    else pending.push(entry.name);
  }
  if(!pending.length)return;
  let found:Record<string,ModMetadata>={};
  try{
    if(overview.mode==="ark-asa"){
      const key=vault.read("curseforge-api-key","global");
      if(key)found=await fetchCurseForgeMods(pending,key);
    }else found=await fetchSteamWorkshopDetails(pending);
  }catch{found={};}
  for(const id of pending){
    const info=found[id]??null;
    modMetadataCache.set(prefix+id,{at:now,value:info});
    if(info){const entry=overview.entries.find(item=>item.name===id);if(entry)applyModMetadata(entry,info);}
  }
}
async function modsView(target:ManagedServer){
  const overview=await modsOverview(target);
  try{await enrichArkMods(overview);}catch{}
  return overview;
}
app.post("/api/my-servers/:kind/:owner/extensions",{bodyLimit:64*1024*1024},async req=>{
  const {kind,owner}=managedParams(req);
  if(!["minecraft","openmp","fivem","rust","cs2","terraria"].includes(kind))throw Error("Spiel nicht unterstützt.");
  const {name,install}=z.strictObject({name:z.string().max(184),install:z.string().regex(/^[a-f0-9]{64}$/).optional()}).parse(req.query);
  if(!Buffer.isBuffer(req.body))throw Error("Paket auswählen.");
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step=install?"Erweiterung sichern und installieren":"Erweiterung prüfen";
  try{
    const target=managedServer(kind,owner);
    const extensionKind:ExtensionKind|undefined=kind==="terraria"?(target.kind==="terraria"&&target.server.edition==="tshock"?"tshock":undefined):kind as ExtensionKind;
    if(!extensionKind)throw Error("Spiel nicht unterstützt.");
    if(await managedRunningState(target)!=="stopped")throw Error("Server zuerst stoppen.");
    const {report,bundles}=await inspectExtension(extensionKind,name,req.body);
    const dbEngine=get<Engine>(`database:${owner}`);
    let installed:string[]=[],enabled:string[]=[],missing:string[]=[],order:string[]|undefined;
    if(target.kind==="fivem"){
      const inventory=await fivemResources(target);
      installed=inventory.items;
      enabled=[...inventory.enabled,"mapmanager","chat","spawnmanager","basic-gamemode"];
      const resources=report.resources??[],installedLower=new Set(installed.map(n=>n.toLowerCase())),enabledLower=new Set(enabled.map(n=>n.toLowerCase()));
      const provided=new Map<string,string>();
      for(const [resource,names] of Object.entries(inventory.provides??{}))for(const providedName of names)provided.set(providedName.toLowerCase(),resource);
      if(resources.some(resource=>installedLower.has(resource.name.toLowerCase())))report.blocked.push("exists");
      const declared=resources.flatMap(resource=>resource.dependencies);
      const internal=new Set(resources.flatMap(resource=>[resource.name,...(resource.provides??[])]).map(n=>n.toLowerCase()));
      missing=[...new Set(declared.filter(dep=>!internal.has(dep.toLowerCase())).filter(dep=>{
        const key=dep.toLowerCase(),provider=provided.get(key);
        if(installedLower.has(key))return !enabledLower.has(key);
        return !provider||!installedLower.has(provider.toLowerCase())||!enabledLower.has(provider.toLowerCase());
      }))];
      if(missing.length)report.blocked.push("dependencies");
      if(report.size>32*1024*1024)report.blocked.push("large");
      order=report.order;
    }else if(target.kind==="minecraft"){
      if(!["paper","purpur"].includes(target.server.release.kind??"paper"))report.blocked.push("loader");
      else{
        const jars=await mods(target.server);
        installed=jars.filter(j=>j.enabled).map(j=>j.name.replace(/(?:[-_]\d.*)?\.jar$/i,""));
        if(jars.some(j=>j.name.toLowerCase()===name.toLowerCase()||j.name.replace(/(?:[-_]\d.*)?\.jar$/i,"").toLowerCase()===report.plugin?.toLowerCase()))report.blocked.push("exists");
        missing=report.dependencies.filter(dep=>!installed.some(n=>n.toLowerCase()===dep.toLowerCase()));
        if(missing.length)report.blocked.push("dependencies");
        report.warnings.push("filenames");
      }
    }else if(target.kind==="rust"){
      const inventory=await rustPluginInventory(target);
      if(!inventory.installed)report.blocked.push("framework");
      const existing=new Set(inventory.plugins.map(plugin=>plugin.toLowerCase()));
      if((report.resources??[]).some(resource=>existing.has(`${resource.name}.cs`.toLowerCase())))report.blocked.push("exists");
    }else if(target.kind==="cs2"){
      const inventory=await cs2PluginInventory(target);
      if(!inventory.installed)report.blocked.push("framework");
      const existing=new Set(inventory.plugins.map(plugin=>plugin.toLowerCase()));
      if((report.resources??[]).some(resource=>existing.has(resource.name.toLowerCase())))report.blocked.push("exists");
    }else if(extensionKind==="tshock"&&target.kind==="terraria"){
      const inventory=await tshockPluginInventory(target);
      if(!inventory.installed)report.blocked.push("framework");
      const existing=new Set(inventory.plugins.map(plugin=>plugin.toLowerCase()));
      if((report.resources??[]).some(resource=>existing.has(`${resource.name}.dll`.toLowerCase())))report.blocked.push("exists");
    }
    if(!install){
      const tables=dbEngine&&report.sql.length?await linkedSql(owner)!.browse().then(r=>r.tables).catch(()=>null):null;
      const conflicts=tables&&report.sql.flatMap(s=>s.tables).filter(n=>tables.some(t=>t.toLowerCase()===n.toLowerCase()));
      return {...report,missing,dbEngine,conflicts,enabled:enabled.slice(0,128),order};
    }
    if(install!==report.hash||report.blocked.length)throw Error("Paket oder Voraussetzungen geändert. Erneut prüfen.");
    if(target.kind==="minecraft"){
      await backup(target.server,"manual");
      await mods(target.server,name,req.body);
    }else if(target.kind==="fivem"||target.kind==="openmp"||target.kind==="rust"||target.kind==="cs2"||extensionKind==="tshock"){
      const key=`managed-backups:${kind}:${owner}`,copies=get<ManagedBackup[]>(key)??[];
      if(copies.length>=10)throw Error("Maximal zehn Sicherungen. Zuerst eine alte Sicherung löschen.");
      const saved=await createManagedBackup(target);
      try{
        saved.sql=await saveSql(owner);
        set(key,[saved,...copies]);
      }catch(error){await deleteManagedBackup(target,saved);dropSql(owner,saved.sql);throw error;}
      try{
        if(target.kind==="fivem")await addFivemResources(target,bundles);
        else if(target.kind==="rust")await addRustPlugins(target,bundles);
        else if(target.kind==="cs2")await addCs2Plugins(target,bundles);
        else if(extensionKind==="tshock"&&target.kind==="terraria")await addTShockPlugins(target,bundles);
        else if(target.kind==="openmp"){
          const next=/\.amx$/i.test(name)?await configureOmp(target.server,"custom",req.body):await configureOmpPackage(target.server,req.body);
          set("openmp",ompList().map(i=>i.owner===owner?next:i));
        }else throw Error("Spiel nicht unterstützt.");
      }catch(error){
        try{await restoreManagedBackup(target,saved);}
        catch{throw Error("Installation und Rücksicherung fehlgeschlagen. Sicherung unter Backups prüfen.");}
        throw error;
      }
    }
    return {ok:true};
  }finally{step="";}
});
function libraryInstalled(item:{id:string;provides:string[]},items:string[],meta:{items:Record<string,{resources:string[]}>}){
  const recorded=meta.items[item.id];
  if(recorded)return recorded.resources.every(name=>items.some(installed=>installed.toLowerCase()===name.toLowerCase()));
  return items.some(installed=>installed.toLowerCase()===item.id.toLowerCase());
}
app.get("/api/my-servers/:kind/:owner/extensions/library",async req=>{
  const {kind,owner}=managedParams(req);
  if(kind!=="fivem")throw Error("Bibliothek derzeit nur für FiveM verfügbar.");
  const target=managedServer("fivem",owner);
  const [inventory,meta]=await Promise.all([fivemResources(target),fivemExtensionMeta(target)]);
  const items=await Promise.all(fivemLibrary.map(async item=>{
    let latest:{tag:string;size:number} | null=null,error:unknown=null;
    try{latest=await fetchLibraryRelease(item);}catch(fetchError){error=fetchError instanceof Error?fetchError.message:"GitHub nicht erreichbar.";}
    const installed=libraryInstalled(item,inventory.items,meta);
    const record=meta.items[item.id];
    return {
      id:item.id,description:item.description,provides:item.provides,dependencies:item.dependencies,
      installed,installedVersion:installed?record?.version??null:null,
      latestVersion:latest?.tag??null,size:latest?.size??null,
      updateAvailable:Boolean(latest&&installed&&record?.version!==latest.tag),
      error:error?String(error):null
    };
  }));
  return {items};
});
app.post("/api/my-servers/:kind/:owner/extensions/library",async req=>{
  const {kind,owner}=managedParams(req);
  if(kind!=="fivem")throw Error("Bibliothek derzeit nur für FiveM verfügbar.");
  const target=managedServer("fivem",owner);
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("install"),id:z.string().min(1).max(64)}),
    z.strictObject({action:z.literal("update"),id:z.string().min(1).max(64)}),
    z.strictObject({action:z.literal("dependency"),names:z.array(z.string().min(1).max(80)).min(1).max(20)})
  ]).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Bibliothek prüfen und installieren";
  try{
    if(await managedRunningState(target)!=="stopped")throw Error("Server zuerst stoppen.");
    const inventory=await fivemResources(target),meta=await fivemExtensionMeta(target);
    let ids:string[]=[];
    if(body.action==="install"){
      const item=libraryItem(body.id);
      if(!item)throw Error("Eintrag nicht in der Bibliothek.");
      ids=resolveLibraryDependencies([item.id]).ids.filter(id=>!libraryInstalled(libraryItem(id)!,inventory.items,meta));
      if(!ids.length)throw Error("Bereits installiert. Für eine Aktualisierung die Update-Schaltfläche verwenden.");
    }else if(body.action==="update"){
      const item=fivemLibrary.find(entry=>entry.id===body.id);
      if(!item)throw Error("Eintrag nicht in der Bibliothek.");
      if(!libraryInstalled(item,inventory.items,meta))throw Error("Eintrag ist nicht installiert.");
      ids=[item.id];
    }else{
      const resolved=resolveLibraryDependencies(body.names);
      if(resolved.unknown.length)throw Error(`Nicht in der Bibliothek: ${resolved.unknown.slice(0,8).join(", ")}`);
      ids=resolved.ids.filter(id=>!libraryInstalled(libraryItem(id)!,inventory.items,meta));
      if(!ids.length)throw Error("Alle Abhängigkeiten sind bereits installiert.");
    }
    const downloads:{item:(typeof fivemLibrary)[number];release:{tag:string;digest:string};bundles:{name:string;files:{path:string;data:Buffer}[]}[];report:{resources?:{name:string;dependencies:string[];provides?:string[]}[]}}[]=[];
    for(const id of ids){const item=libraryItem(id)!;downloads.push({item,...await downloadLibraryRelease(item)});}
    const plannedNames=new Set(downloads.flatMap(download=>download.bundles.map(bundle=>bundle.name.toLowerCase())));
    const plannedProvides=new Set(downloads.flatMap(download=>(download.report.resources??[]).flatMap(resource=>[resource.name,...(resource.provides??[])]).map(name=>name.toLowerCase())));
    const enabledLower=new Set([...inventory.enabled,"mapmanager","chat","spawnmanager","basic-gamemode"].map(name=>name.toLowerCase()));
    const installedLower=new Set(inventory.items.map(name=>name.toLowerCase()));
    const provided=new Map<string,string>();
    for(const [resource,names] of Object.entries(inventory.provides??{}))for(const providedName of names)provided.set(providedName.toLowerCase(),resource);
    for(const download of downloads)for(const resource of download.report.resources??[])for(const dependency of resource.dependencies){
      const key=dependency.toLowerCase();
      if(plannedNames.has(key)||plannedProvides.has(key))continue;
      if(installedLower.has(key)&&enabledLower.has(key))continue;
      const provider=provided.get(key);
      if(provider&&installedLower.has(provider.toLowerCase())&&enabledLower.has(provider.toLowerCase()))continue;
      throw Error(`Abhängigkeit ${dependency} für ${download.item.id} fehlt oder ist deaktiviert.`);
    }
    const key=`managed-backups:fivem:${owner}`,copies=get<ManagedBackup[]>(key)??[];
    if(copies.length>=10)throw Error("Maximal zehn Sicherungen. Zuerst eine alte Sicherung löschen.");
    const saved=await createManagedBackup(target);
    try{
      saved.sql=await saveSql(owner);
      set(key,[saved,...copies]);
    }catch(error){await deleteManagedBackup(target,saved);dropSql(owner,saved.sql);throw error;}
    try{
      for(const download of downloads){
        const existing=new Set((await fivemResources(target)).items.map(name=>name.toLowerCase()));
        await addFivemResources(target,download.bundles,download.bundles.some(bundle=>existing.has(bundle.name.toLowerCase())));
      }
      const updated=await fivemExtensionMeta(target);
      for(const download of downloads)updated.items[download.item.id]={
        version:download.release.tag,repository:download.item.repo,digest:download.release.digest,
        resources:download.bundles.map(bundle=>bundle.name),installedAt:Date.now()
      };
      await saveFivemExtensionMeta(target,updated);
    }catch(error){
      try{await restoreManagedBackup(target,saved);}
      catch{throw Error("Installation und Rücksicherung fehlgeschlagen. Sicherung unter Backups prüfen.");}
      throw error;
    }
    return {ok:true,installed:downloads.map(download=>({id:download.item.id,version:download.release.tag,resources:download.bundles.map(bundle=>bundle.name)}))};
  }finally{step="";}
});
app.get("/api/my-servers/:kind/:owner/mods",async req=>{
  const {kind,owner}=managedParams(req);
  const target=managedServer(kind as ManagedKind,owner);
  if(target.kind==="minecraft")throw Error("Minecraft-Mods werden im Minecraft-Serverbereich verwaltet.");
  return modsView(target);
});
app.post("/api/my-servers/:kind/:owner/mods",{bodyLimit:134217728},async req=>{
  const {kind,owner}=managedParams(req);const target=managedServer(kind as ManagedKind,owner);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  const query=z.object({action:z.enum(["add","add-id","remove","toggle"]),filename:z.string().max(220).optional(),name:z.string().min(1).max(220).optional(),enabled:z.enum(["true","false"]).optional()}).parse(req.query);
  step=query.action==="add"||query.action==="add-id"?"Mod hinzufügen":query.action==="toggle"?"Mod umschalten":"Mod entfernen";
  try{
    if(query.action==="add-id"){
      if(Buffer.isBuffer(req.body))throw Error("Bitte eine Mod-ID als JSON senden.");
      const body=z.strictObject({id:z.string().min(1).max(64)}).parse(req.body);
      const result=await modsAddId(target,body.id);
      return {ok:true,...result,overview:await modsView(target)};
    }
    if(query.action==="add"){
      if(!Buffer.isBuffer(req.body))throw Error("Bitte eine Mod-Datei auswählen.");
      if(!query.filename)throw Error("Dateiname fehlt.");
      const result=await modsAdd(target,query.filename,req.body as Buffer);
      return {ok:true,...result,overview:await modsView(target)};
    }
    if(!query.name)throw Error("Name der Mod fehlt.");
    if(query.action==="toggle")await modsToggle(target,query.name,query.enabled==="true");
    else await modsRemove(target,query.name);
    return {ok:true,overview:await modsView(target)};
  }finally{step="";}
});
app.get("/api/my-servers/:kind/:owner/files",async req=>{
  const {kind,owner}=managedParams(req),query=z.object({path:z.string().optional()}).parse(req.query);
  if(step)throw Error("Ein anderer Vorgang läuft. Bitte kurz warten.");
  step="Serverdateien lesen";
  try{return await managedFiles(managedServer(kind as ManagedKind,owner),query.path??"");}
  finally{step="";}
});
app.get("/api/my-servers/:kind/:owner/file",async req=>{
  const {kind,owner}=managedParams(req),query=z.strictObject({path:z.string().min(1).max(240)}).parse(req.query);
  if(step)throw Error("Ein anderer Vorgang läuft. Bitte kurz warten.");
  step="Serverdatei lesen";
  try{return await managedFile(managedServer(kind as ManagedKind,owner),query.path);}
  finally{step="";}
});
app.post("/api/my-servers/:kind/:owner/file",{bodyLimit:300000},async req=>{
  const {kind,owner}=managedParams(req);
  const body=z.strictObject({path:z.string().min(1).max(240),hash:z.hash("sha256"),text:z.string().max(262144)}).parse(req.body);
  if(step)throw Error("Ein anderer Vorgang läuft. Bitte kurz warten.");
  step="Serverdatei speichern";
  try{
    const file=await writeManagedFile(managedServer(kind as ManagedKind,owner),body.path,body.text,body.hash);
    return {ok:true,file};
  }finally{step="";}
});
app.get("/api/my-servers/:kind/:owner/logs",async req=>{
  const {kind,owner}=managedParams(req);
  return {...await managedLogs(managedServer(kind as ManagedKind,owner)),console:consoleSupport(kind as ManagedKind)};
});
app.get("/api/my-servers/:kind/:owner/log-files",async req=>{
  const {kind,owner}=managedParams(req);
  return managedLogFiles(managedServer(kind as ManagedKind,owner));
});
app.get("/api/my-servers/:kind/:owner/log-file",async req=>{
  const {kind,owner}=managedParams(req),query=z.strictObject({path:z.string().min(1).max(240)}).parse(req.query);
  return managedLogFile(managedServer(kind as ManagedKind,owner),query.path);
});
app.post("/api/my-servers/:kind/:owner/console",async req=>{
  const {kind,owner}=managedParams(req),{line}=z.strictObject({line:z.string().min(1).max(2048)}).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte kurz warten.");
  step="Befehl senden";
  try{
    const result=await sendManagedCommand(managedServer(kind as ManagedKind,owner),line);
    return {ok:true,output:result.output};
  }finally{step="";}
});
app.get("/api/my-servers/:kind/:owner/players",async req=>{
  const {kind,owner}=managedParams(req);
  const target=managedServer(kind as ManagedKind,owner);
  const players=await listManagedPlayers(target);
  return {players,console:consoleSupport(kind),at:Date.now()};
});
app.post("/api/my-servers/:kind/:owner/players",async req=>{
  const {kind,owner}=managedParams(req);
  const body=z.strictObject({action:z.enum(["kick","ban"]),id:z.string().min(1).max(128),reason:z.string().max(200).optional()}).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte kurz warten.");
  step=body.action==="kick"?"Spieler kicken":"Spieler bannen";
  try{
    return await manageManagedPlayer(managedServer(kind as ManagedKind,owner),body.action,body.id,body.reason);
  }finally{step="";}
});
const moveRoute="/api/my-servers/:kind/:owner/storage";
app.get(moveRoute,async req=>{
  const {kind,owner}=managedParams(req);
  managedServer(kind,owner);
  const m=get<Move>(moveKey(kind,owner));
  return {enabled:!!process.env.PANEL_STORAGE_ROOT,phase:m?.phase,busy:moving,progress:moving?step:undefined};
});
app.post(moveRoute,async req=>{
  const {kind,owner}=managedParams(req),key=moveKey(kind,owner);
  const {action,id}=z.strictObject({action:z.enum(["plan","move","confirm","rollback","recover"]),id:z.string().optional()}).parse(req.body);
  const target=managedServer(kind,owner),s=originalVolume(kind,owner),previous=get<Move>(key);
  if(step||moving||writerCount>1||draft())throw Error("Anderen Vorgang zuerst abschließen.");
  moving=true;step="Speicher prüfen";
  const hooks={
    progress:(text:string)=>{step=text;},
    control:(action:"start"|"stop")=>controlManaged(kind,owner,action),
    save(m:Move,activate?:boolean){
      db.exec("BEGIN IMMEDIATE");
      try{
        if(activate!==undefined){
          if(managedServer(kind,owner).server.container!==(activate?m.old:m.next))throw Error("Server geändert.");
          persistContainerId(kind,owner,activate?m.next:m.old);
        }
        set(key,m);
        db.exec("COMMIT");
      }catch(e){db.exec("ROLLBACK");throw e;}
      if(activate!==undefined)selectVolume(s.volume,activate?m.destination:undefined);
    }
  };
  try{
    if(previous?.phase==="review"){
      if(action==="rollback")await revertStorage(target,previous,hooks);
      else if(action==="confirm"&&target.server.container===previous.next&&
        await managedRunningState(target)===(previous.running?"running":"stopped"))
        hooks.save({...previous,phase:"confirmed"});
      else throw Error("Status prüfen.");
    }else if(previous?.phase==="copying"||previous?.phase==="staged"){
      if(action!=="recover"||previous.old!==target.server.container)throw Error("Original prüfen.");
      const state=await managedRunningState(target);
      if(state==="unknown")throw Error("Status unbekannt.");
      if(previous.running&&state==="stopped")await hooks.control("start");
      hooks.save({...previous,phase:"failed"});
    }else if(action==="plan")return await migrationPlan(target);
    else if(action==="move"&&id){
      if(previous)set(`${key}:${previous.started}`,previous);
      await moveStorage(target,id,hooks);
    }else throw Error("Aktion ungültig.");
    return {ok:true};
  }catch(e){
    if(e instanceof Error&&!("cmd" in e)&&!e.message.includes("\n")&&e.message.length<160)throw e;
    throw Error("Speicherwechsel fehlgeschlagen. Docker und Serverstatus prüfen.");
  }finally{moving=false;step="";}
});
app.get("/api/my-servers/:kind/:owner/backups",async req=>{
  const {kind,owner}=managedParams(req);
  const backups=get<ManagedBackup[]>(`managed-backups:${kind}:${owner}`)??[];
  return {backups:backups.map(({id,at,terrariaVersion})=>({id,at,terrariaVersion}))};
});
app.get("/api/my-servers/:kind/:owner/backups/:id/export",async(req,reply)=>{
  const {kind,owner,id}=z.strictObject({kind:z.enum(MANAGED_KINDS),owner:z.uuid(),id:z.uuid()}).parse(req.params);
  const target=managedServer(kind as ManagedKind,owner);
  const backup=(get<ManagedBackup[]>(`managed-backups:${kind}:${owner}`)??[]).find(item=>item.id===id);
  if(!backup)throw Error("Backup nicht gefunden. Bitte Liste neu laden.");
  const stream=await exportManagedBackup(target,backup);
  stream.stderr?.on("data",()=>{});
  stream.once("error",()=>{if(!reply.raw.headersSent)reply.code(400).send({error:"Export konnte nicht gestartet werden."});else reply.raw.destroy();});
  reply.raw.on("close",()=>{if(stream.exitCode===null)stream.kill();});
  return reply.header("Content-Type","application/gzip")
    .header("Content-Disposition",`attachment; filename="spielhafen-${kind}-backup-${new Date(backup.at).toISOString().slice(0,10)}.tar.gz"`)
    .send(stream.stdout);
});
app.post("/api/my-servers/:kind/:owner/backups",async req=>{
  const {kind,owner}=managedParams(req),body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("create")}),z.strictObject({action:z.literal("delete"),id:z.uuid()}),
    z.strictObject({action:z.literal("restore"),id:z.uuid()})
  ]).parse(req.body);
  return managedBackupAction(kind,owner,body);
});
async function storeManagedSnapshot(target:ManagedServer){
  const owner=target.server.owner,key=`managed-backups:${target.kind}:${owner}`,backups=get<ManagedBackup[]>(key)??[];
  if(backups.length>=10)throw Error("Maximal 10 Sicherungen pro Server. Bitte zuerst eine alte Sicherung löschen.");
  const backup=await createManagedBackup(target);
  try{
    backup.sql=await saveSql(owner);
    set(key,[backup,...backups]);
  }catch(error){await deleteManagedBackup(target,backup).catch(()=>{});dropSql(owner,backup.sql);throw error;}
}
async function managedBackupAction(kind:ManagedKind,owner:string,body:{action:"create"}|{action:"restore"|"delete";id:string}){
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step=body.action==="create"?"Server-Backup erstellen":body.action==="restore"?"Server-Backup wiederherstellen":"Server-Backup löschen";
  try{
    const target=managedServer(kind as ManagedKind,owner),key=`managed-backups:${kind}:${owner}`,backups=get<ManagedBackup[]>(key)??[];
    if(body.action==="create"){
      await storeManagedSnapshot(target);
    }else{
      const backup=backups.find(item=>item.id===body.id);
      if(!backup)throw Error("Backup nicht gefunden. Bitte Liste neu laden.");
      if(body.action==="restore"){
        if(await managedRunningState(target)!=="stopped")throw Error("Spielserver zuerst stoppen.");
        const sql=linkedSql(owner);
        if(backup.sql){
          if(!sql)throw Error("Passende Datenbank zuerst erstellen.");
          await sql.restore(data,backup.sql,()=>restoreManagedBackup(target,backup));
        }else if(sql)throw Error("Diese Sicherung enthält keine Datenbank. Wiederherstellung abgebrochen.");
        else await restoreManagedBackup(target,backup);
        if(target.kind==="terraria"){
          const checks=updateChecks();
          delete checks[updateCheckKey(kind,owner)];
          db.exec("BEGIN");
          try{
            if(backup.terrariaVersion)persistManagedServer({kind:"terraria",server:{...target.server,version:backup.terrariaVersion}});
            set(UPDATE_CHECKS_KEY,checks);
            db.exec("COMMIT");
          }catch(error){db.exec("ROLLBACK");throw error;}
        }
      }else{await deleteManagedBackup(target,backup);set(key,backups.filter(item=>item.id!==body.id));dropSql(owner,backup.sql);}
    }
    return {ok:true,backups:(get<ManagedBackup[]>(key)??[]).map(({id,at,terrariaVersion})=>({id,at,terrariaVersion}))};
  }finally{step="";}
}
async function runNodeBackup(target:ManagedServer,id?:string){
  if(step||await managedRunningState(target)!=="stopped"||step)throw Error("Server zuerst stoppen.");
  if(target.kind!=="minecraft"){
    await managedBackupAction(target.kind,target.server.owner,id?{action:"restore",id}:{action:"create"});
    return;
  }
  const i=target.server;
  step="Node: Minecraft-Backup";
  try{
    const list=copies(i),saved=list.find(b=>b.name===id);
    if(id&&(!saved||saved.sql||linkedSql(i.owner)))throw Error("Minecraft-SQL lokal wiederherstellen.");
    if(list.length>=100)throw Error("Backup-Limit erreicht.");
    const safety=await snapshot(i,"manual");
    set("copies:"+i.owner,[safety,...list]);
    if(saved){
      const next=await rollback(template,i,saved,minecraftLimitsForHeap(i.owner,i.heap).settings);
      store(next);await retire(i);await remember(next);
    }
  }finally{step="";}
}
const isJavaHeapOption=(kind:string,path:string,key:string)=>isJavaGame(kind)&&path==="panel/server.properties"&&(key==="HeapGiB"||key==="HeapMiB");
app.post("/api/my-servers/:kind/:owner/credential",async(req,reply)=>{
  reply.header("Cache-Control","no-store");
  const {kind,owner}=managedParams(req);
  const body=z.strictObject({password:z.string().min(1).max(256),path:z.string().max(512),key:z.string().max(180)}).parse(req.body);
  const keys=throttleKeys(req,"game-credential");
  if(throttleWait(keys))throw userError("Zu viele Versuche. Bitte später erneut versuchen.");
  try{checkAdminPassword(body.password);}catch(e){throttleFail(keys);throw e;}
  if(step)throw userError("Ein anderer Vorgang läuft.");
  try{return {value:await readGameCredential(managedServer(kind as ManagedKind,owner),body.path,body.key)};}
  catch{throw userError("Kein Spielpasswort verfügbar. Server und Konfiguration prüfen.");}
});
app.get("/api/my-servers/:kind/:owner/config",async req=>{
  const {kind,owner}=managedParams(req);
  if(step)throw Error("Ein anderer Vorgang läuft. Bitte kurz warten.");
  step="Serverkonfiguration lesen";
  try{
    const target=managedServer(kind as ManagedKind,owner),configs=[];
    for(const spec of managedConfigSpecs(kind as ManagedKind)){
      const config=await readManagedConfig(target,spec.path);
      if(isJavaGame(kind)){
        config.options=config.options.filter(option=>!isJavaHeapOption(kind,spec.path,option.key.join(".")));
        for(const key of ["HeapGiB","HeapMiB"])delete (config.values as Record<string,string>)[key];
      }
      configs.push(config);
    }
    return {configs};
  }finally{step="";}
});
app.post("/api/my-servers/:kind/:owner/config",async req=>{
  const {kind,owner}=managedParams(req);
  const body=z.strictObject({path:z.string().min(1).max(256),hash:z.string().max(64),
    changes:z.record(z.string().max(256),z.string().max(256)).refine(value=>Object.keys(value).length<=32&&Object.keys(value).length>0)}).parse(req.body);
  if(Object.keys(body.changes).some(key=>isJavaHeapOption(kind,body.path,key)))
    throw userError("Der Arbeitsspeicher wird über die Auswahl in den Einstellungen verwaltet.",{hint:"Dort Regler oder eigenen Wert wählen; Docker ergänzt automatisch 1024 MiB JVM-Puffer."});
  const spec=managedConfigSpecs(kind as ManagedKind).find(s=>s.path===body.path);
  for(const option of spec?.options??[]){
    const key=option.key.join(".");
    if(option.type!=="password"||!Object.hasOwn(body.changes,key))continue;
    const value=body.changes[key];
    if(value||privileged(key)||kind==="valheim")validateGameAccess(kind,key,value);
  }
  if(kind==="windrose"){
    const key="ServerDescription_Persistent.Password",flag="ServerDescription_Persistent.IsPasswordProtected";
    if(Object.hasOwn(body.changes,key))body.changes[flag]=String(!!body.changes[key]);
    else if(Object.hasOwn(body.changes,flag))throw userError("Passwortschutz über das Beitrittspasswort ändern.");
  }
  if(kind==="ark-survival-ascended"&&body.changes.Mods!==undefined){
    const mods=body.changes.Mods.trim();
    if(mods&&!/^[1-9]\d{0,11}(,[1-9]\d{0,11})*$/.test(mods))
      throw userError("Ungültige Mod-IDs.",{hint:"Nur CurseForge-Projekt-IDs als Zahlen, durch Kommas ohne Leerzeichen getrennt (z. B. 929420,927131). Leer lassen deaktiviert alle Mods."});
    body.changes.Mods=mods;
  }
  if(kind==="ark-se"&&body.changes["ServerSettings.ActiveMods"]!==undefined){
    const mods=body.changes["ServerSettings.ActiveMods"].trim();
    if(mods&&!/^[1-9]\d{0,11}(,[1-9]\d{0,11})*$/.test(mods))
      throw userError("Ungültige Mod-IDs.",{hint:"Nur Steam-Workshop-IDs als Zahlen, durch Kommas ohne Leerzeichen getrennt (z. B. 731604991,1404697612). Leer lassen deaktiviert alle Mods."});
    body.changes["ServerSettings.ActiveMods"]=mods;
  }
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Serverkonfiguration speichern";
  try{
    const target=managedServer(kind as ManagedKind,owner);
    await writeManagedConfig(target,body.path,body.changes,body.hash);
    return {ok:true,config:await readManagedConfig(target,body.path)};
  }finally{step="";}
});
// ---------- Automatische Portprüfung (Katalog-Formulare & Server-Einstellungen) ----------
function portCandidateDefs(kind:string):{id?:string;container?:number;protocol:string;hostOffset?:number}[]{
  if(kind==="minecraft") return [{protocol:"tcp"}];
  if(kind==="fivem") return [{protocol:"tcp"},{protocol:"udp"}];
  if(kind==="openmp"||kind==="enshrouded"||kind==="cs2") return [{protocol:"udp"}];
  if(kind==="terraria") return terrariaTemplate.ports;
  if(kind==="venice-unleashed") return veniceTemplate.ports;
  if(isDirectGameId(kind)) return directAdapter(kind)!.template.ports;
  if(isGameId(kind)) return templateForGame(kind).ports;
  throw Error("Für diesen Server fehlt die Portvorlage.");
}
function allReservedPorts():ReservedPort[]{
  const out:ReservedPort[]=[];
  const add=(owner:string,kind:string,name:string,basePort:number,ports:{protocol:string;hostOffset?:number}[])=>{
    for(const def of ports){
      const protocol=String(def.protocol).toLowerCase();
      if(protocol!=="tcp"&&protocol!=="udp") continue;
      out.push({owner,kind,name,basePort,port:basePort+(def.hostOffset??0),protocol});
    }
  };
  for(const w of servers()) add(w.owner,"minecraft",w.name,w.port,[{protocol:"tcp"}]);
  for(const w of fiveMList()) add(w.owner,"fivem",w.name,w.port,[{protocol:"tcp"},{protocol:"udp"}]);
  for(const w of get<Omp[]>("openmp")??[]) add(w.owner,"openmp",w.name,w.port,[{protocol:"udp"}]);
  for(const w of get<TerrariaWorld[]>("terraria")??[]) add(w.owner,"terraria",w.name,w.port,terrariaTemplate.ports);
  for(const w of get<VeniceWorld[]>("venice-unleashed")??[]) add(w.owner,"venice-unleashed",w.name,w.port,veniceTemplate.ports);
  for(const adapter of DIRECT_GAMES) for(const w of get<DirectWorld[]>(adapter.id)??[]) add(w.owner,adapter.id,(w as {name?:string}).name??adapter.label,w.port,adapter.template.ports);
  for(const kind of ["enshrouded","cs2"] as const) for(const w of get<World[]>(kind)??[]){
    const fallback=kind==="cs2"?"Counter-Strike 2":"Enshrouded";
    add(w.owner,kind,(w as {name?:string}).name??fallback,w.port,[{protocol:"udp"}]);
  }
  for(const kind of GAME_IDS) for(const w of get<GameWorld[]>(kind)??[]) add(w.owner,kind,(w as {name?:string}).name??templateForGame(kind).name,w.port,templateForGame(kind).ports);
  return out;
}
async function inspectPorts(body:{kind:string;owner?:string;port:number},reserved=allReservedPorts()){
  const definitions=portCandidateDefs(body.kind);
  const built=buildCandidatePorts(body.port,definitions);
  if(!built.ok){
    const rangeResult:PortCheckResult={ok:false,port:body.port,code:"range",protocols:[],ports:[],message:rangeMessage(body.port,built.min,built.max)};
    return {...rangeResult,definitions};
  }
  let unchanged=false;
  if(body.owner){
    let target:ManagedServer;
    try{ target=managedServer(body.kind as ManagedKind,body.owner); }
    catch{ throw userError("Server nicht gefunden.",{hint:"Die Serverübersicht neu laden und erneut versuchen."}); }
    unchanged=target.server.port===body.port;
  }
  const result=await checkPorts({base:body.port,candidates:built.ports,reserved,owner:body.owner,unchanged,panelPort:port,
    isFree:(candidatePort,protocol)=>portFree(candidatePort,protocol)});
  return {...result,definitions};
}
async function requirePorts(kind:string,base:number,owner?:string){
  const result=await inspectPorts({kind,port:base,owner});
  if(!result.ok)throw userError(result.message,{hint:"Wähle einen anderen Grundport. Alle Zusatzports werden automatisch angepasst."});
}
app.post("/api/port-check",async req=>{
  const body=z.strictObject({kind:z.enum(MANAGED_KINDS),owner:z.uuid().optional(),port:z.int().min(1024).max(65535),auto:z.boolean().optional()}).parse(req.body);
  const reserved=allReservedPorts();
  const first=await inspectPorts(body,reserved);
  if(!body.auto||body.owner||first.ok||first.code==="range")return first;
  // Begrenzte Suche pro Anfrage. Jede Verschiebung muss mit allen Zusatzports passen.
  for(let base=body.port+1;base<=Math.min(body.port+128,65535);base++){
    const next=await inspectPorts({kind:body.kind,port:base},reserved);
    if(next.code==="range")break;
    if(next.ok)return {...next,replaced:{port:body.port,reason:first.message},message:`Port ${first.conflict?.port??body.port} ist belegt. ${next.message}`};
  }
  return {...first,message:`${first.message} Kein freier Port im Suchbereich. Bitte wähle einen anderen Grundport.`};
});
type PortOverviewEntry={management:boolean;port:number;protocol:"tcp"|"udp";container?:number;label?:string;listeners:string[];free?:boolean|null;conflict?:string};
type PortOverviewRow={owner:string;kind:string;game:string;name:string;basePort:number;exposure:Exposure;state:"running"|"stopped"|"unknown";ports:PortOverviewEntry[];warning?:string};
function portServerGameLabel(target:ManagedServer):string{
  switch(target.kind){
    case "minecraft":return `Minecraft (${target.server.release.kind??"paper"})`;
    case "fivem":return `FiveM ${target.server.edition.toUpperCase()}`;
    case "openmp":return "open.mp";
    case "terraria":return terrariaEditionLabel(target.server.edition);
    case "venice-unleashed":return "Battlefield 3 · Venice Unleashed";
    case "enshrouded":return "Enshrouded";
    case "cs2":return "Counter-Strike 2";
    default:
      if(isDirectGameId(target.kind))return directAdapter(target.kind)!.label;
      if(isGameId(target.kind))return templateForGame(target.kind).name;
      return target.kind;
  }
}
function portServerName(target:ManagedServer):string{
  switch(target.kind){
    case "minecraft":case "fivem":case "openmp":case "terraria":case "venice-unleashed":
      return (target.server as {name?:string}).name?.trim()||portServerGameLabel(target);
    default:{
      const name=(target.server as {name?:string}).name?.trim();
      if(name&&(isDirectGameId(target.kind)||isGameId(target.kind)||target.kind==="enshrouded"||target.kind==="cs2"))return name;
      return portServerGameLabel(target);
    }
  }
}
/** Übersicht aller reservierten Serverports, ihrer Docker-Listener und möglicher Konflikte. */
async function portsOverview(){
  const targets=allManagedTargets(),reserved=allReservedPorts();
  const occupants=new Map<string,{id:string;label:string}[]>();
  const occupy=(key:string,id:string,label:string)=>{
    const list=occupants.get(key)??[];
    if(!list.some(item=>item.id===id))list.push({id,label});
    occupants.set(key,list);
  };
  for(const r of reserved)occupy(`${r.port}/${r.protocol}`,`${r.kind}:${r.owner}`,r.name);
  occupy(`${port}/tcp`,"panel","Spielhafen-Panel");
  let totalPorts=0,published=0,conflicts=0,warnings=0;
  const rows:PortOverviewRow[]=[];
  for(const target of targets){
    const state=await managedRunningState(target);
    const ownId=`${target.kind}:${target.server.owner}`;
    const exposure:Exposure=(target.server as {exposure?:Exposure}).exposure??"local";
    const bindings=new Map<string,string[]>();
    if(state==="running"){
      try{
        const {stdout}=await execFileAsync("docker",["port",target.server.container],{timeout:15000,windowsHide:true});
        for(const item of parseDockerPortOutput(String(stdout))){
          const key=`${item.hostPort}/${item.protocol}`,list=bindings.get(key)??[];
          if(!list.includes(item.hostIp))list.push(item.hostIp);
          bindings.set(key,list);
        }
      }catch{}
    }
    const rowWarnings:string[]=[],ports:PortOverviewEntry[]=[];
    for(const def of portCandidateDefs(target.kind)){
      totalPorts++;
      const protocol=String(def.protocol).toLowerCase() as "tcp"|"udp";
      const hostPort=target.server.port+(def.hostOffset??0),key=`${hostPort}/${protocol}`;
      const other=(occupants.get(key)??[]).filter(item=>item.id!==ownId);
      const entry:PortOverviewEntry={management:managementPort(def.id),port:hostPort,protocol,listeners:bindings.get(key)??[]};
      if(def.container!==undefined)entry.container=def.container;
      if(def.id)entry.label=def.id;
      if(other.length){entry.conflict=other.map(item=>item.label).join(", ");conflicts++;}
      if(state==="running"){
        if(entry.listeners.length)published++;
        if(entry.listeners.some(isWildcardBind)&&exposure==="local")
          rowWarnings.push(`Port ${hostPort}/${protocol.toUpperCase()} ist an alle Schnittstellen gebunden, obwohl „Nur dieser PC“ gewählt ist.`);
      }else if(state==="stopped"){
        const free=await portFree(hostPort,protocol).catch(()=>false);
        entry.free=free;
        if(!free)rowWarnings.push(`Port ${hostPort}/${protocol.toUpperCase()} ist außerhalb des Panels belegt.`);
      }
      ports.push(entry);
    }
    if(state==="running"&&ports.length&&ports.some(entry=>entry.listeners.length===0))
      rowWarnings.push("Docker meldet für mindestens einen reservierten Port keinen Listener (Server startet vielleicht noch).");
    if(state==="unknown")rowWarnings.push("Serverstatus unbekannt; Listener und Verfügbarkeit können nicht geprüft werden.");
    const warning=rowWarnings.length?[...new Set(rowWarnings)].join(" "):undefined;
    if(warning)warnings++;
    rows.push({owner:target.server.owner,kind:target.kind,game:portServerGameLabel(target),name:portServerName(target),basePort:target.server.port,exposure,state,ports,...(warning?{warning}:{})});
  }
  rows.sort((a,b)=>`${a.name} ${a.game}`.localeCompare(`${b.name} ${b.game}`,"de"));
  const panelExposure:("local"|"network")=["127.0.0.1","localhost","::1","[::1]"].includes(listenHost)?"local":"network";
  return {at:Date.now(),panel:{port,bind:listenHost,exposure:panelExposure},summary:{servers:targets.length,ports:totalPorts,published,conflicts,warnings},servers:rows};
}
app.get("/api/ports",async()=>await portsOverview());
function vpsHomePanel(){
  const container=inContainer();
  const localPort=container?Number(process.env.PANEL_PUBLIC_PORT):port;
  const bind=(container?process.env.PANEL_PUBLIC_BIND:listenHost)??"0.0.0.0";
  const address=["0.0.0.0","::","localhost"].includes(bind)?"127.0.0.1":bind;
  return Number.isInteger(localPort)&&localPort>0&&localPort<=65535?{port:localPort,address}:null;
}
function vpsGamePorts(panelPort?:number){
  return allManagedTargets().flatMap(target=>portCandidateDefs(target.kind).flatMap(def=>{
    const port=target.server.port+(def.hostOffset??0);
    if(managementPort(def.id))return [];
    if(def.protocol!=="tcp"&&def.protocol!=="udp"||!usableGamePort(port,def.protocol,panelPort))return [];
    return [{id:`${target.server.owner}:${port}/${def.protocol}`,name:portServerName(target),
      game:portServerGameLabel(target),port,protocol:def.protocol as "tcp"|"udp",purpose:def.id}];
  }));
}
function nodeTunnelPorts(panelPort:number){
  const link=localLink();
  return vpsGamePorts(panelPort).filter(p=>link?.servers.includes(p.id.split(":")[0])&&
    (p.port<7101||p.port>7116)&&!/(?:query.?admin|management|rest|console|api|http|telnet)/i.test(p.purpose??""));
}
app.get("/api/nodes/tunnel",async()=>{
  const link=localLink(),panel=vpsHomePanel();
  if(!link||!panel)throw Error("Freigabe nicht möglich.");
  return {profile:{path:"node",vps:new URL(link.origin).hostname},ports:nodeTunnelPorts(panel.port),panelPort:panel.port,controlPort:7101};
});
app.post("/api/nodes/tunnel",async req=>{
  const body=z.strictObject({password:z.string().min(1).max(256),ports:z.array(z.string().max(64)).min(1).max(48),
    slot:z.int().min(1).max(16),vps:z.string().min(1).max(253)}).parse(req.body);
  checkAdminPassword(body.password);
  const link=localLink(),panel=vpsHomePanel();
  if(!link||!panel)throw Error("Freigabe nicht möglich.");
  const inventory=nodeTunnelPorts(panel.port);
  const games=body.ports.map(id=>{
    const entry=inventory.find(p=>p.id===id);
    if(!entry)throw Error("Freigabe nicht möglich.");
    return {port:entry.port,protocol:entry.protocol};
  });
  const plan={vps:body.vps,nodeSlot:body.slot,games};
  checkTunnelPlan(plan);
  const bundle=buildTunnelBundles(plan,await makeTunnelIdentity());
  return {vps:bundle.vps.toString("base64"),home:bundle.home.toString("base64")};
});
function relayTargets(){
  const panel=vpsHomePanel();
  if(!panel)return [];
  const addresses=get<Record<string,string|string[]>>("relayAddresses")??{};
  const selected=new Set(allManagedTargets().filter(t=>t.server.exposure==="playit").map(t=>t.server.owner));
  return vpsGamePorts(panel.port).map(p=>{const value=addresses[p.id],address=Array.isArray(value)?value[0]??"":value??"";return {...p,selected:selected.has(p.id.split(":")[0]),address}});
}
let relayCache:{until:number;agent:string;result:Promise<Awaited<ReturnType<typeof playitData>>|null>}|undefined;

async function activeRelay(){
  if(storedProfile()?.path!=="relay")return;
  const agent=await networkService(PLAYIT_CONTAINER,PLAYIT_IMAGE).catch(()=>null);
  if(!agent?.running||agent.id!==get<string>("setupRelayStarted"))return;
  const secret=vault.read("playit-agent-secret","global");
  if(secret)return {agent:agent.id,secret};
}
type AutoAgent={id:string;excluded:string[]};
let publishing=false;
const attemptKey=(agent:string,id:string)=>`playit-attempt:${agent}:${id}`;
async function publishSelected(){
  const config=get<AutoAgent>("automaticRelay");
  if(!config||publishing||moving||storedProfile()?.path!=="relay")return;
  publishing=true;
  try{
    const candidates=relayTargets().filter(p=>p.selected&&!p.address&&!config.excluded.includes(p.id.split(":")[0])&&!get(attemptKey(config.id,p.id)));
    if(!candidates.length)return;
    const active=await activeRelay();
    if(!active)return;
    for(const p of candidates){
      const target=allManagedTargets().find(t=>t.server.owner===p.id.split(":")[0]&&t.server.exposure==="playit");
      if(!target||initializing.has(target.server.owner)||await managedRunningState(target)!=="running")continue;
      const snapshot=await playitData(active.secret);
      if(!snapshot.permissions?.is_self_managed||snapshot.agent_id!==config.id||snapshot.pending.length)return;
      const key=attemptKey(config.id,p.id);
      if(playitAddresses(snapshot,p,gameLanAddresses()).length){set(key,"matched");continue;}
      const bindings=await dockerCli(["port",target.server.container],{timeout:5000});
      if(!parseDockerPortOutput(bindings.stdout).some(b=>b.protocol===p.protocol&&b.hostPort===p.port&&b.hostIp==="0.0.0.0"))continue;
      if((await activeRelay())?.agent!==active.agent||moving||get<AutoAgent>("automaticRelay")?.id!==config.id||
        !relayTargets().some(r=>r.id===p.id&&r.selected&&!r.address))return;
      set(key,"requested");
      try{await publishGame(active.secret,snapshot,p,target.kind);}
      catch{set(key,"unconfirmed");}
      relayCache=undefined;
      return;
    }
  }finally{publishing=false;}
}
setInterval(()=>void publishSelected().catch(()=>{}),10000).unref();
app.get("/api/relay/targets",async()=>{
  const enabled=storedProfile()?.path==="relay";
  const ports=relayTargets();
  const active=enabled&&ports.some(p=>p.selected)?await activeRelay():undefined;
  if(active&&(!relayCache||relayCache.agent!==active.agent||relayCache.until<Date.now())){
    relayCache={agent:active.agent,until:Date.now()+15000,result:playitData(active.secret).catch(()=>null)};
  }
  const snapshot=active?await relayCache?.result:null;
  const config=get<AutoAgent>("automaticRelay");
  const mapped=ports.map(p=>({...p,automatic:config&&snapshot?.agent_id===config.id&&!config.excluded.includes(p.id.split(":")[0])?
    get<string>(attemptKey(config.id,p.id))??"waiting":undefined,detected:snapshot&&p.selected?playitAddresses(snapshot,p,gameLanAddresses()):[]}));
  if(snapshot&&relayCache&&relayCache.agent===active?.agent&&mapped.some(p=>p.selected&&!p.detected.length&&!p.address&&p.automatic!=="waiting"))
    relayCache.until=Math.min(relayCache.until,Date.now()+2500);
  return {enabled,agentState:active?"running":"unknown",synced:!!snapshot,pending:!!snapshot?.pending.length,ports:mapped};
});

app.post("/api/relay/targets",async req=>{
  const {id,address}=z.strictObject({id:z.string().max(64),address:z.string().trim().max(255)}).parse(req.body);
  if(!relayTargets().some(p=>p.id===id))throw userError("Spielport nicht mehr verfügbar. Liste aktualisieren.");
  if(address&&(!/^[a-z0-9.-]+:[0-9]{1,5}$/i.test(address)||!normalizeHost(address)||Number(address.split(":")[1])<1||Number(address.split(":")[1])>65535))
    throw userError("Öffentliche Spieladresse als Host:Port eingeben.");
  const values={...get<Record<string,string|string[]>>("relayAddresses")??{}};
  if(address)values[id]=address;else delete values[id];
  set("relayAddresses",values);
  return {ports:relayTargets()};
});
app.get("/api/setup/vps-bundles",async()=>{
  const profile=storedProfile(),panel=vpsHomePanel();
  return {
    profile:profile&&isVpsPath(profile.path)?{path:profile.path,vps:profile.vpsHost,domain:profile.publicHost}:null,
    panelPort:panel?.port??null,controlPort:VPS_CONTROL_PORT,ports:vpsGamePorts(panel?.port)
  };
});
app.post("/api/setup/vps-bundles",async req=>{
  const body=z.strictObject({password:z.string().min(1).max(256),includePanel:z.boolean(),
    ports:z.array(z.string().max(64)).max(48)}).parse(req.body);
  checkAdminPassword(body.password);
  const profile=storedProfile();
  if(!profile||!isVpsPath(profile.path)||!profile.vpsHost)
    throw userError("Eine VPS-Adresse im gespeicherten Zugriffsprofil fehlt.",{hint:"Unter System → Weg & Zugriff VPS-PANEL oder CGNAT wählen, die VPS-Adresse eintragen und speichern."});
  if(profile.path==="vps-panel"&&!body.includePanel)throw Error("Für VPS-PANEL ist der HTTPS-Zugriff auf das Panel erforderlich.");
  const panel=vpsHomePanel();
  if(!panel)
    throw userError("Der veröffentlichte Panel-Port ist unbekannt.",{hint:"In Docker PANEL_PUBLIC_PORT auf den veröffentlichten TCP-Port setzen. So wird dieser Port nie als Spielport freigegeben."});
  if(body.includePanel&&!profile.publicHost)
    throw userError("Domain für den HTTPS-Tunnel fehlt.",{hint:"Die Domain unter „System → Weg & Zugriff“ eintragen und das Profil speichern."});
  const inventory=vpsGamePorts(panel.port);
  const games=body.ports.map(id=>{
    const match=inventory.find(entry=>entry.id===id);
    if(!match)throw Error("Ein ausgewählter Spielport ist nicht mehr verfügbar. Auswahl aktualisieren.");
    return {port:match.port,protocol:match.protocol};
  });
  const plan={vps:profile.vpsHost,panel:body.includePanel?{...panel,domain:profile.publicHost!}:undefined,games};
  checkTunnelPlan(plan);
  const bundle=buildTunnelBundles(plan,await makeTunnelIdentity());
  return {vps:bundle.vps.toString("base64"),home:bundle.home.toString("base64")};
});
app.post("/api/my-servers",async req=>{
  const body=z.strictObject({action:z.enum(["port-check","port"]),kind:z.enum(MANAGED_KINDS),owner:z.uuid(),port:z.int().min(1024).max(65535)}).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step=body.action==="port-check"?"Neuen Spielport prüfen":"Spielport ändern";
  try{
    const target=body.kind==="fivem"?fiveMList().find(w=>w.owner===body.owner):
      body.kind==="openmp"?(get<Omp[]>("openmp")??[]).find(w=>w.owner===body.owner):
      isGameId(body.kind)?(get<GameWorld[]>(body.kind)??[]).find(w=>w.owner===body.owner):
      body.kind==="terraria"?(get<TerrariaWorld[]>("terraria")??[]).find(w=>w.owner===body.owner):
      body.kind==="venice-unleashed"?(get<VeniceWorld[]>("venice-unleashed")??[]).find(w=>w.owner===body.owner):
      isDirectGameId(body.kind)?(get<DirectWorld[]>(body.kind)??[]).find(w=>w.owner===body.owner):
      (get<World[]>(body.kind)??[]).find(w=>w.owner===body.owner);
    if(!target)throw Error("Server nicht gefunden.");
    const gamePorts=body.kind==="fivem"?undefined:
      isGameId(body.kind)?templateForGame(body.kind).ports:
      body.kind==="terraria"?terrariaTemplate.ports:
      body.kind==="venice-unleashed"?veniceTemplate.ports:
      isDirectGameId(body.kind)?directAdapter(body.kind)!.template.ports:undefined;
    const protocols=body.kind==="fivem"?["tcp","udp"] as const:
      gamePorts?[...new Set(gamePorts.map(p=>p.protocol))] as ("tcp"|"udp")[]:["udp"] as const;
    if(target.port===body.port)return {ok:true,unchanged:true,port:body.port,protocols};
    if(body.kind==="fivem"){
      const state=await fivemInspect(target as FiveM);
      if(state.running)throw Error("Server zuerst stoppen und warten, bis der Container gestoppt ist.");
    }else if(body.kind==="openmp"){
      if(await ompRunning(target as Omp))throw Error("Server zuerst stoppen und warten, bis der Container gestoppt ist.");
    }else if(body.kind==="terraria"){
      if(!["exited","created"].includes(await terrariaStatus(target as TerrariaWorld)))
        throw Error("Server zuerst stoppen und warten, bis der Container gestoppt ist.");
    }else if(body.kind==="venice-unleashed"){
      if(!["exited","created"].includes(await veniceStatus(target as VeniceWorld)))
        throw Error("Server zuerst stoppen und warten, bis der Container gestoppt ist.");
    }else if(isDirectGameId(body.kind)){
      if(!["exited","created"].includes(await directAdapter(body.kind)!.status(target as DirectWorld)))
        throw Error("Server zuerst stoppen und warten, bis der Container gestoppt ist.");
    }else if(!["exited","created"].includes(await worldStatus(target as World)))
      throw Error("Server zuerst stoppen und warten, bis der Container gestoppt ist.");
    await requirePorts(body.kind,body.port,body.owner);
    if(body.action==="port-check")return {ok:true,port:body.port,protocols};
    if(body.kind==="fivem"){
      const updated=await changeFivemPort(target as FiveM,body.port);
      set("fivem",fiveMList().map(w=>w.owner===updated.owner?updated:w));
    }else if(body.kind==="openmp"){
      const updated=await changeOmpPort(target as Omp,body.port);
      set("openmp",(get<Omp[]>("openmp")??[]).map(w=>w.owner===updated.owner?updated:w));
    }else if(isGameId(body.kind)){
      const updated=await changeGamePort(target as GameWorld,body.port);
      set(body.kind,(get<GameWorld[]>(body.kind)??[]).map(w=>w.owner===updated.owner?updated:w));
    }else if(body.kind==="terraria"){
      const updated=await changeTerrariaPort(target as TerrariaWorld,body.port);
      set("terraria",(get<TerrariaWorld[]>("terraria")??[]).map(w=>w.owner===updated.owner?updated:w));
    }else if(body.kind==="venice-unleashed"){
      const updated=await changeVenicePort(target as VeniceWorld,body.port);
      set("venice-unleashed",(get<VeniceWorld[]>("venice-unleashed")??[]).map(w=>w.owner===updated.owner?updated:w));
    }else if(isDirectGameId(body.kind)){
      const updated=await directAdapter(body.kind)!.changePort(target as DirectWorld,body.port);
      set(body.kind,(get<DirectWorld[]>(body.kind)??[]).map(w=>w.owner===updated.owner?updated:w));
    }else{
      const updated=await changeWorldPort(target as World,body.port);
      set(body.kind,(get<World[]>(body.kind)??[]).map(w=>w.owner===updated.owner?updated:w));
    }
    return {ok:true,port:body.port};
  }finally{step="";}
});
const creationSchema=z.record(z.string(),z.string().max(4096)).optional();
app.post("/api/creation-draft",async req=>{
  const {kind,variant,draft}=z.strictObject({kind:z.union([z.enum(MANAGED_KINDS),z.literal("dune")]),
    variant:z.string().regex(/^[a-zA-Z0-9_.-]{0,100}$/),draft:z.unknown().optional()}).parse(req.body);
  const key=`creationDraft:${kind}:${variant}`;
  if(draft===null){db.prepare("DELETE FROM settings WHERE k=?").run(key);return {draft:null};}
  const value=draft===undefined?get(key):draft;
  if(value==null)return {draft:null};
  const options=kind==="dune"?[]:managedConfigSpecs(kind).flatMap(s=>s.options);
  try{
    const clean=draft===undefined?readStoredDraft(kind,options,value):parseDraft(kind,options,value);
    if(draft!==undefined)set(key,clean);
    return {draft:clean};
  }catch{throw userError("Entwurf ungültig. Eingaben und Spielversion prüfen.");}
});
app.get("/api/creation/:kind",async req=>{
  const {kind}=z.object({kind:z.enum(MANAGED_KINDS)}).parse(req.params);
  return {options:managedConfigSpecs(kind).flatMap(spec=>spec.options)};
});
type SteamDraft={name?:string;port:number;owner:string;exposure?:Exposure;cpuCores?:number|null;memoryMiB?:number|null;heap?:number;options?:Record<string,string>;planId?:string};
function legacyHytaleHeap(options?:Record<string,string>){
  if(!options)return undefined;
  const mib=options.HeapMiB!==undefined?Number(options.HeapMiB):undefined;
  if(typeof mib==="number"&&Number.isInteger(mib)&&mib>0)return mib;
  const gib=options.HeapGiB!==undefined?Number(options.HeapGiB):undefined;
  return typeof gib==="number"&&Number.isInteger(gib)&&gib>0?gib*1024:undefined;
}
async function gameCredentials(id:GameId,owner:string){
  if(id==="hytale"&&hytale.connected(owner))return hytale.session(owner);
  return vault.requirements(templateForGame(id),owner).map(e=>{
    if(e.status==="fehlt"||e.status==="abgelaufen")throw userError(`${e.title} ${e.status==="fehlt"?"fehlt":"ist abgelaufen"}.`,{hint:"Bitte im Lizenzdialog oder im Tresor einen aktuellen Token speichern."});
    const value=vault.read(e.kind,e.scope);
    if(!value)throw userError(`${e.title} fehlt. Bitte im Tresor speichern.`);
    return value;
  }).join("\n");
}
function csEntries(){
  const d=get<SteamDraft>("cs2Draft");
  return [...(get<World[]>("cs2")??[]),...(d?[d]:[])].map(w=>({...vault.status("steam-token",w.owner),
    server:`CS2 · ${w.port}${w===d?" (Installation)":""}`}));
}
for(const key of ["cs2","enshrouded"] as const){
const game=key==="cs2"?key:undefined;
const worlds=()=>get<World[]>(key)??[];
const pendingWorld=()=>get<SteamDraft>(key+"Draft");
const fallbackWorldName=()=>game?"Counter-Strike 2":"Enshrouded";
app.get("/api/"+key,async()=>({
  pending:pendingWorld(),tokens:game?csEntries():[],list:await Promise.all(worlds().map(async w=>({owner:w.owner,name:w.name??fallbackWorldName(),port:w.port,exposure:w.exposure??"local",state:await worldDisplay(w).catch(()=>"unknown")})))
}));
app.post("/api/"+key,async req=>{
  if(step)throw Error("Ein Vorgang läuft bereits.");
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("prepare"),name:serverName.optional(),port:z.int().min(1024).max(65535),exposure:exposureSchema,cpuCores:z.number().nullable().optional(),memoryMiB:z.int().nullable().optional()}),
    z.strictObject({action:z.literal("decline")}),
    z.strictObject({action:z.literal("install"),creation:creationSchema,port:z.int(),owner:z.uuid(),exposure:exposureSchema,revisions:z.array(z.hash("sha256")).length(game?1:2)}),
    z.strictObject({action:z.enum(["start","stop"]),id:z.uuid()}),
    z.strictObject({action:z.literal("exposure"),id:z.uuid(),exposure:exposureSchema}),
    z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:z.string()})
  ]).parse(req.body);
  started=Date.now();
  reportStep((game?"Counter-Strike 2":"Enshrouded")+" · "+({
    prepare:"Lizenz abrufen",install:"Voraussetzungen prüfen",decline:"Entwurf verwerfen",exposure:"Netzwerkzugriff umstellen",
    start:"Server starten",stop:"Server stoppen",delete:"Server löschen"
  })[body.action]);
  try{
    const list=worlds();
    const pending=pendingWorld();
    if(body.action==="decline"){
      if(game&&pending?.owner)vault.forget(pending.owner);
      set(key+"Draft",null);return {ok:true};
    }
    if(body.action==="prepare"||body.action==="install"){
      await requirePorts(key,body.port);
      const terms=await cancellableInstall(()=>agreements(game));
      if(body.action==="prepare"){
        const name=body.name??pending?.name??fallbackWorldName();
        set(key+"Draft",{name,port:body.port,owner:pending?.owner??randomUUID(),exposure:body.exposure,cpuCores:body.cpuCores,memoryMiB:body.memoryMiB});
        return {terms};
      }
      if(pending?.port!==body.port||pending.owner!==body.owner||terms.some((t,n)=>t.revision!==body.revisions[n]))
        throw Error("Entwurf oder Lizenz geändert. Bitte neu prüfen.");
      if((pending.exposure??"local")!==(body.exposure??"local"))throw Error("Netzwerkeinstellung geändert. Bitte Lizenzdialog neu öffnen.");
      const gslt=game?vault.read("steam-token",pending.owner):null;
      if(game&&!gslt)throw Error("Steam-Token für App 730 zuerst speichern.");
      for(const t of terms)db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",t.url,t.revision,new Date().toISOString());
      let created:World|undefined;
      try{
        await cancellableInstall(async()=>{
          const initial=creationChanges(key,managedConfigSpecs(key),body.creation??{});
          const limits=parseResourceLimits(pending.cpuCores,pending.memoryMiB,recommendedResources(key));
          created=await createWorld(body.port,reportStep,game,pending.owner,pending.exposure,pending.name??fallbackWorldName());
          await applyManagedCreationOptions(key,created,initial);
          created=await applyCreateResources(key,pending.owner,created,limits);
          db.exec("BEGIN");
          try{set(key,[...list,created]);set(key+"Draft",null);db.exec("COMMIT");}catch(e){db.exec("ROLLBACK");throw e;}
          reportStep((game?"Counter-Strike 2":"Enshrouded")+" · Server starten");
          await initializeGame(key,created.owner,()=>worldControl(created!,"start",gslt));
          set(key,worlds().map(v=>v.owner===created!.owner?created!:v));
        });
      }catch(error){
        if(created&&(error instanceof InstallCancelled||error instanceof CreationWriteError)){
          set(key,worlds().filter(v=>v.owner!==created!.owner));set(key+"Draft",pending);
          await discardWorld(created);
        }
        throw error;
      }
    }else{
      const w=list.find(i=>i.owner===body.id);
      if(!w)throw Error("Server fehlt.");
      if(body.action==="delete"&&body.confirm!==String(w.port))throw Error("Port stimmt nicht überein.");
      if(body.action==="exposure"){
        const next=await changeWorldExposure(w,body.exposure);
        set(key,list.map(v=>v.owner===w.owner?next:v));
        return {ok:true};
      }
      await worldControl(w,body.action,game&&body.action==="start"?vault.read("steam-token",w.owner):null);
      if(body.action==="delete"){
        set(key,list.filter(i=>i!==w));
        if(game)vault.forget(w.owner);
        removeAutomation(key,w.owner);await purgeManagedBackups(key,w.owner);
        await removeImageIfUnused(`spielhafen-${key}:1`);
      }
    }
    return {ok:true};
  }finally{step=lastStep="";started=changed=0;transfer=undefined;installAborting=false;}
});
}
app.get("/api/game/:id",async req=>{
  const id=z.strictObject({id:z.string()}).parse(req.params).id;
  if(!isGameId(id))throw Error("Dieses Spiel ist noch nicht integriert.");
  const t=templateForGame(id),pending=get<SteamDraft>(id+"Draft")??null;
  const credentials=pending?vault.requirements(t,pending.owner):[];
  return {pending,credentials,connected:id==="hytale"&&!!pending&&hytale.connected(pending.owner),token:credentials[0]??null,files:kitImport(id,data),
    list:await Promise.all((get<GameWorld[]>(id)??[]).map(async w=>({owner:w.owner,name:w.name??t.name,port:w.port,exposure:w.exposure??"local",state:await gameDisplay(w).catch(()=>"unknown")}))),
     template:{id,name:t.name,diskMiB:t.diskMiB,ports:t.ports,requiresToken:t.requirements.some(r=>r.type==="secret"),options:t.configs.flatMap(c=>c.options)}};
});
app.post("/api/game/:id",async req=>{
  if(step)throw Error("Ein Vorgang läuft bereits.");
  const id=z.strictObject({id:z.string()}).parse(req.params).id;
  if(!isGameId(id))throw Error("Dieses Spiel ist noch nicht integriert.");
  const t=templateForGame(id),name=t.name;
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("prepare"),name:serverName.optional(),port:z.int().min(1024).max(65535),exposure:exposureSchema,cpuCores:z.number().nullable().optional(),memoryMiB:z.int().nullable().optional(),heap:z.int().min(MIN_JAVA_HEAP_MIB).max(MAX_JAVA_HEAP_MIB).optional(),options:z.record(z.string(),z.string().max(100)).optional(),planId:z.uuid().optional()}),
    z.strictObject({action:z.literal("decline")}),
    z.strictObject({action:z.literal("install"),creation:creationSchema,owner:z.uuid(),revisions:z.array(z.hash("sha256")).length(t.requirements.filter(r=>r.type==="eula").length)}),
    z.strictObject({action:z.enum(["start","stop"]),id:z.uuid()}),
    z.strictObject({action:z.literal("exposure"),id:z.uuid(),exposure:exposureSchema}),
    z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:z.string()})
  ]).parse(req.body);
  started=Date.now();
  reportStep(name+" · "+({prepare:"Lizenz abrufen",install:"Voraussetzungen prüfen",decline:"Entwurf verwerfen",exposure:"Netzwerkzugriff umstellen",start:"Server starten",stop:"Server stoppen",delete:"Server löschen"})[body.action]);
  try{
    const list=()=>get<GameWorld[]>(id)??[], pending=get<SteamDraft>(id+"Draft");
    if(body.action==="decline"){
      if(pending&&id==="hytale")hytale.cancel(pending.owner);
      if(pending)vault.forget(pending.owner);
      set(id+"Draft",null);return {ok:true};
    }
    if(body.action==="prepare"||body.action==="install"){
      if(body.action==="prepare"){
        if(body.planId&&!plans().some(p=>p.id===body.planId&&p.integration===id))throw userError("Bauplan nicht integriert. Im Reiter Baupläne zuerst integrieren.");
        if(id==="space-engineers"&&!body.planId)throw userError("Space Engineers zuerst über den Reiter Baupläne integrieren.");
        const options=isKit(id)?kitSettings(t,body.options):{},java=isJavaGame(id);
        const legacyHeap=id==="hytale"?legacyHytaleHeap(pending?.options):undefined;
        const heap=java?parseJavaHeap(id,body.heap??pending?.heap??legacyHeap):undefined;
        const limits=parseResourceLimits(body.cpuCores,java?undefined:body.memoryMiB,recommendedResources(id,heap));
        await requirePorts(id,body.port);
        const terms=await cancellableInstall(()=>gameAgreements(id));
        set(id+"Draft",{name:body.name??pending?.name??name,port:body.port,owner:pending?.owner??randomUUID(),exposure:body.exposure,...limits,...(heap!==undefined?{heap}:{}),options,planId:body.planId});
        return {terms};
      }
      if(!pending||pending.owner!==body.owner)throw Error("Entwurf fehlt oder wurde geändert. Bitte Lizenzdialog neu öffnen.");
      const java=isJavaGame(id);
      const heap=java?parseJavaHeap(id,pending.heap??(id==="hytale"?legacyHytaleHeap(pending.options):undefined)):undefined;
      const source=kitImport(id,data,true);
      await requirePorts(id,pending.port);
      const terms=await cancellableInstall(()=>gameAgreements(id));
      if(terms.some((v,n)=>v.revision!==body.revisions[n]))throw Error("Lizenztext hat sich geändert. Bitte erneut lesen.");
      for(const term of terms)db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",term.url,term.revision,new Date().toISOString());
      const gslt=await gameCredentials(id,pending.owner);
      let created:GameWorld|undefined;
      try{
        await cancellableInstall(async()=>{
          const initial=creationChanges(id,managedConfigSpecs(id),body.creation??{});
          const limits=parseResourceLimits(pending.cpuCores,java?undefined:pending.memoryMiB,recommendedResources(id,heap));
          created=await createGame(id,pending.port,reportStep,pending.owner,pending.exposure,pending.options,source?.folder,pending.name??name,heap);
          await applyManagedCreationOptions(id,created,initial);
          created=await applyCreateResources(id,pending.owner,created,limits);
          set(id,[...list(),created]);set(id+"Draft",null);
          reportStep(name+" · Server starten");
          await initializeGame(id,created.owner,()=>gameControl(created!,"start",gslt));
        });
      }catch(error){
        if(created&&(error instanceof InstallCancelled||error instanceof CreationWriteError)){
          set(id,list().filter(v=>v.owner!==created!.owner));set(id+"Draft",pending);
          await discardGame(created);
        }
        throw error;
      }
      return {ok:true};
    }
    const w=list().find(v=>v.owner===body.id);
    if(!w)throw Error("Server fehlt.");
    if(body.action==="delete"&&body.confirm!==String(w.port))throw Error("Port stimmt nicht überein.");
    if(body.action==="exposure"){
      const next=await changeGameExposure(w,body.exposure);
      set(id,list().map(v=>v.owner===w.owner?next:v));return {ok:true};
    }
    const gslt=body.action==="start"?await gameCredentials(id,w.owner):null;
    await gameControl(w,body.action,gslt);
    if(body.action==="delete"){
      set(id,list().filter(v=>v.owner!==w.owner));
      if(id==="hytale")hytale.cancel(w.owner);
      vault.forget(w.owner);
      removeAutomation(id,w.owner);await purgeManagedBackups(id,w.owner);
      await removeImageIfUnused(`spielhafen-${id}:1`);
    }
    return {ok:true};
  }finally{step=lastStep="";started=changed=0;transfer=undefined;installAborting=false;}
});
type VeniceDraft={name:string;owner:string;port:number;exposure?:Exposure;bf3Path:string;cpuCores?:number|null;memoryMiB?:number|null};
const veniceList=()=>get<VeniceWorld[]>("venice-unleashed")??[];
app.get("/api/terraria",async()=>({
  list:await Promise.all((get<TerrariaWorld[]>("terraria")??[]).map(async w=>({owner:w.owner,name:w.name,port:w.port,version:w.version,edition:w.edition??"vanilla",exposure:w.exposure??"local",state:await terrariaDisplay(w).catch(()=>"unknown")}))),
  template:{id:terrariaTemplate.id,name:terrariaTemplate.name,diskMiB:terrariaTemplate.diskMiB,ports:terrariaTemplate.ports}
}));
app.post("/api/terraria",async req=>terrariaAction(req.body));
async function terrariaAction(input:unknown){
  if(step)throw Error("Ein Vorgang läuft bereits.");
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("install"),creation:creationSchema,name:serverName,port:z.int().min(1024).max(65535),exposure:exposureSchema,cpuCores:z.number().nullable().optional(),memoryMiB:z.int().nullable().optional(),edition:z.enum(["vanilla","tmodloader","tshock"]).optional()}),
    z.strictObject({action:z.enum(["start","stop"]),id:z.uuid()}),
    z.strictObject({action:z.literal("exposure"),id:z.uuid(),exposure:exposureSchema}),
    z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:z.string()})
  ]).parse(input);
  started=Date.now();
  const edition:TerrariaEdition=body.action==="install"?body.edition??"vanilla":"vanilla";
  reportStep(terrariaEditionLabel(edition)+" · "+({install:"Voraussetzungen prüfen",exposure:"Netzwerkzugriff umstellen",start:"Server starten",stop:"Server stoppen",delete:"Server löschen"})[body.action]);
  try{
    const list=()=>get<TerrariaWorld[]>("terraria")??[];
    if(body.action==="install"){
      await requirePorts("terraria",body.port);
      let created:TerrariaWorld|undefined;
      try{
        await cancellableInstall(async()=>{
          const initial=creationChanges("terraria",managedConfigSpecs("terraria"),body.creation??{});
          const limits=parseResourceLimits(body.cpuCores,body.memoryMiB,recommendedResources("terraria"));
          created=await createTerraria(body.name,body.port,reportStep,undefined,body.exposure,edition);
          await applyManagedCreationOptions("terraria",created,initial);
          created=await applyCreateResources("terraria",created.owner,created,limits);
          set("terraria",[...list(),created]);
          reportStep(`${terrariaEditionLabel(created.edition)} · Server starten`);
          await initializeGame("terraria",created.owner,()=>terrariaControl(created!,"start"));
        });
      }catch(error){
        if(created&&(error instanceof InstallCancelled||error instanceof CreationWriteError)){
          set("terraria",list().filter(v=>v.owner!==created!.owner));
          await discardTerraria(created);
        }
        throw error;
      }
      return {ok:true,id:created?.owner};
    }
    const w=list().find(v=>v.owner===body.id);
    if(!w)throw Error("Server fehlt.");
    if(body.action==="delete"&&body.confirm!==String(w.port))throw Error("Port stimmt nicht überein.");
    if(body.action==="exposure"){
      const next=await changeTerrariaExposure(w,body.exposure);
      set("terraria",list().map(v=>v.owner===w.owner?next:v));return {ok:true};
    }
    await terrariaControl(w,body.action);
    if(body.action==="delete"){
      set("terraria",list().filter(v=>v.owner!==w.owner));
      removeAutomation("terraria",w.owner);await purgeManagedBackups("terraria",w.owner);
      await removeImageIfUnused(terrariaImage(w));
    }
    return {ok:true};
  }finally{step=lastStep="";started=changed=0;transfer=undefined;installAborting=false;}
}
app.get("/api/venice",async()=>{
  const pending=get<VeniceDraft>("veniceDraft")??null,hostFolder=get<string>("bf3HostFolder")??null;
  let hostValid=false;
  try{hostValid=!!hostFolder&&validateBf3Folder(hostFolder)===hostFolder;}catch{}
  return {
    pending,host:{path:hostFolder,valid:hostValid},
    key:pending?vault.status("server-key",pending.owner):null,
    token:pending?vault.status("ea-token",pending.owner):null,
    list:await Promise.all(veniceList().map(async w=>{
      const state=await veniceState(w);
      return {owner:w.owner,name:w.name,port:w.port,exposure:w.exposure??"local",state:state.state,ready:state.ready,authenticated:state.authenticated};
    })),
    template:{id:veniceTemplate.id,name:veniceTemplate.name,diskMiB:veniceTemplate.diskMiB,ports:veniceTemplate.ports}
  };
});
app.get("/api/venice/folders",async req=>{
  const {path}=z.object({path:z.string().max(1000).optional()}).parse(req.query);
  return listHostFolders(path);
});
app.post("/api/venice/host-folder",async req=>{
  const {path}=z.strictObject({path:z.string().min(1).max(1000)}).parse(req.body);
  const resolved=validateBf3Folder(path);
  set("bf3HostFolder",resolved);
  return {ok:true,path:resolved};
});
app.post("/api/venice",async req=>{
  if(step)throw Error("Ein Vorgang läuft bereits.");
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("prepare"),name:serverName,port:z.int().min(1024).max(65535),exposure:exposureSchema,cpuCores:z.number().nullable().optional(),memoryMiB:z.int().nullable().optional()}),
    z.strictObject({action:z.literal("decline")}),
    z.strictObject({action:z.literal("install"),creation:creationSchema,owner:z.uuid(),revisions:z.array(z.hash("sha256")).length(1)}),
    z.strictObject({action:z.enum(["start","stop"]),id:z.uuid()}),
    z.strictObject({action:z.literal("exposure"),id:z.uuid(),exposure:exposureSchema}),
    z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:z.string()})
  ]).parse(req.body);
  started=Date.now();
  reportStep("Battlefield 3 · "+({prepare:"Lizenz abrufen",install:"Voraussetzungen prüfen",decline:"Entwurf verwerfen",exposure:"Netzwerkzugriff umstellen",start:"Server starten",stop:"Server stoppen",delete:"Server löschen"})[body.action]);
  try{
    const list=()=>veniceList(),pending=get<VeniceDraft>("veniceDraft");
    if(body.action==="decline"){
      if(pending)vault.forget(pending.owner);
      set("veniceDraft",null);return {ok:true};
    }
    if(body.action==="prepare"){
      const host=get<string>("bf3HostFolder");
      if(!host)throw Error("Bitte zuerst den Battlefield-3-Spielordner auf dem Host auswählen.");
      const bf3Path=validateBf3Folder(host);
      await requirePorts("venice-unleashed",body.port);
      const terms=await cancellableInstall(()=>veniceAgreements());
      set("veniceDraft",{name:body.name,owner:pending?.owner??randomUUID(),port:body.port,exposure:body.exposure,bf3Path,cpuCores:body.cpuCores,memoryMiB:body.memoryMiB});
      return {terms};
    }
    if(body.action==="install"){
      if(!pending||pending.owner!==body.owner)throw Error("Entwurf fehlt oder wurde geändert. Bitte Bedingungen erneut laden.");
      await requirePorts("venice-unleashed",pending.port);
      const bf3Path=validateBf3Folder(pending.bf3Path);
      const terms=await cancellableInstall(()=>veniceAgreements());
      if(terms.some((v,n)=>v.revision!==body.revisions[n]))throw Error("Lizenztext hat sich geändert. Bitte erneut lesen.");
      const key=vault.readBytes("server-key",pending.owner),token=vault.read("ea-token",pending.owner);
      if(!key?.length)throw Error("VU-Server-Key fehlt. Bitte server.key zuerst hochladen.");
      if(!token)throw Error("EA-Token fehlt. Bitte zuerst im Setup speichern.");
      for(const term of terms)db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",term.url,term.revision,new Date().toISOString());
      let created:VeniceWorld|undefined;
      try{
        await cancellableInstall(async()=>{
          const initial=creationChanges("venice-unleashed",managedConfigSpecs("venice-unleashed"),body.creation??{});
          const limits=parseResourceLimits(pending.cpuCores,pending.memoryMiB,recommendedResources("venice-unleashed"));
          created=await createVenice(pending.name,pending.port,bf3Path,reportStep,pending.owner,pending.exposure);
          await applyManagedCreationOptions("venice-unleashed",created,initial);
          created=await applyCreateResources("venice-unleashed",pending.owner,created,limits);
          set("venice-unleashed",[...list(),created]);set("veniceDraft",null);
          reportStep("Battlefield 3 · Server starten");
          await initializeGame("venice-unleashed",created.owner,()=>veniceControl(created!,"start",{key:key!,token:token!}));
        });
      }catch(error){
        if(created&&(error instanceof InstallCancelled||error instanceof CreationWriteError)){
          set("venice-unleashed",list().filter(v=>v.owner!==created!.owner));set("veniceDraft",pending);
          await discardVenice(created);
        }
        throw error;
      }
      return {ok:true,id:created?.owner};
    }
    const w=list().find(v=>v.owner===body.id);
    if(!w)throw Error("Server fehlt.");
    if(body.action==="delete"&&body.confirm!==String(w.port))throw Error("Port stimmt nicht überein.");
    if(body.action==="exposure"){
      const next=await changeVeniceExposure(w,body.exposure);
      set("venice-unleashed",list().map(v=>v.owner===w.owner?next:v));return {ok:true};
    }
    let secrets:{key:Buffer;token:string}|undefined;
    if(body.action==="start"){
      const key=vault.readBytes("server-key",w.owner),token=vault.read("ea-token",w.owner);
      if(!key?.length||!token)throw Error("VU-Server-Key oder EA-Token fehlt im Tresor. Bitte im Tresor ergänzen.");
      secrets={key,token};
    }
    await veniceControl(w,body.action,secrets);
    if(body.action==="delete"){
      set("venice-unleashed",list().filter(v=>v.owner!==w.owner));
      vault.forget(w.owner);
      removeAutomation("venice-unleashed",w.owner);await purgeManagedBackups("venice-unleashed",w.owner);
      await removeImageIfUnused(VENICE_IMAGE);
    }
    return {ok:true};
  }finally{step=lastStep="";started=changed=0;transfer=undefined;installAborting=false;}
});
type DirectDraft={name:string;owner:string;port:number;exposure?:Exposure;versionId?:string;cpuCores?:number|null;memoryMiB?:number|null;options?:Record<string,string>};
class CreationWriteError extends Error{}
async function applyManagedCreationOptions(kind:ManagedKind,server:{owner:string;container:string},files:Map<string,Record<string,string>>){
  const target={kind,server} as ManagedServer;
  let index=0;
  for(const [path,changes] of files){
    reportStep(`Spieleinstellungen schreiben und prüfen: ${++index} / ${files.size}`);
    try{
      const config=await readManagedConfig(target,path);
      await writeManagedConfig(target,path,changes,config.hash);
    }catch{throw new CreationWriteError("Einstellungen konnten nicht gespeichert werden. Datei prüfen: "+path);}
  }
}
for(const adapter of DIRECT_GAMES){
  const draftKey=`directDraft:${adapter.id}`,listKey=adapter.id,t=adapter.template,route="/api/"+adapter.id;
  app.get(route,async()=>{
    const pending=get<DirectDraft>(draftKey)??null;
    const [versions,terms]=await Promise.all([adapter.versions(),adapter.terms()]);
     return {pending,versions,terms,template:{id:adapter.id,name:t.name,diskMiB:t.diskMiB,ports:t.ports,options:t.configs.flatMap(c=>c.options)}};
  });
  app.post(route,async req=>{
    if(step)throw Error("Ein Vorgang läuft bereits.");
    const body=z.discriminatedUnion("action",[
       z.strictObject({action:z.literal("prepare"),name:serverName,port:z.int().min(1024).max(65535),exposure:exposureSchema,versionId:z.string().min(1).max(64).optional(),
         cpuCores:z.number().nullable().optional(),memoryMiB:z.int().nullable().optional(),options:z.record(z.string(),z.string().max(256)).optional()}),
      z.strictObject({action:z.literal("decline")}),
      z.strictObject({action:z.literal("install"),creation:creationSchema,owner:z.uuid(),revisions:z.array(z.hash("sha256")).length(1)}),
      z.strictObject({action:z.enum(["start","stop"]),id:z.uuid()}),
      z.strictObject({action:z.literal("exposure"),id:z.uuid(),exposure:exposureSchema}),
      z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:z.string()})
    ]).parse(req.body);
    started=Date.now();
    reportStep(adapter.label+" · "+({prepare:"Lizenz abrufen",install:"Voraussetzungen prüfen",decline:"Entwurf verwerfen",exposure:"Netzwerkzugriff umstellen",start:"Server starten",stop:"Server stoppen",delete:"Server löschen"})[body.action]);
    try{
      const list=()=>get<DirectWorld[]>(listKey)??[],pending=get<DirectDraft>(draftKey);
      if(body.action==="decline"){set(draftKey,null);return {ok:true};}
      if(body.action==="prepare"){
        const versions=await adapter.versions();
        const versionId=body.versionId??versions[0]?.id;
        if(!versionId||!versions.some(v=>v.id===versionId))throw Error("Gewählte Version ist nicht verfügbar.");
        await requirePorts(adapter.id,body.port);
        const terms=await cancellableInstall(()=>adapter.terms());
         set(draftKey,{name:body.name,owner:pending?.owner??randomUUID(),port:body.port,exposure:body.exposure,versionId,cpuCores:body.cpuCores,memoryMiB:body.memoryMiB});
        return {terms};
      }
      if(body.action==="install"){
        if(!pending||pending.owner!==body.owner)throw Error("Entwurf fehlt oder wurde geändert. Bitte Bedingungen erneut laden.");
        await requirePorts(adapter.id,pending.port);
        const terms=await cancellableInstall(()=>adapter.terms());
        if(terms.length!==body.revisions.length||terms.some((term,index)=>term.revision!==body.revisions[index]))throw Error("Lizenztext hat sich geändert. Bitte erneut lesen.");
        for(const term of terms)db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",term.url,term.revision,new Date().toISOString());
        let created:DirectWorld|undefined;
        try{
          await cancellableInstall(async()=>{
             const initial=creationChanges(adapter.id as ManagedKind,managedConfigSpecs(adapter.id as ManagedKind),body.creation??{});
             const limits=parseResourceLimits(pending.cpuCores,pending.memoryMiB,recommendedResources(adapter.id));
             created=await adapter.create({name:pending.name,port:pending.port,versionId:pending.versionId},reportStep,pending.owner,pending.exposure);
             await applyManagedCreationOptions(adapter.id as ManagedKind,created,initial);
            created=await applyCreateResources(adapter.id,pending.owner,created,limits);
            set(listKey,[...list(),created]);set(draftKey,null);
            reportStep(adapter.label+" · Server starten");
            await initializeGame(adapter.id as ManagedKind,created.owner,()=>adapter.control(created!,"start"));
          });
        }catch(error){
          if(created&&(error instanceof InstallCancelled||error instanceof CreationWriteError)){
            set(listKey,list().filter(v=>v.owner!==created!.owner));set(draftKey,pending);
            await adapter.discard(created);
          }
          throw error;
        }
        return {ok:true,id:created?.owner};
      }
      const w=list().find(v=>v.owner===body.id);
      if(!w)throw Error("Server fehlt.");
      if(body.action==="delete"&&body.confirm!==String(w.port))throw Error("Port stimmt nicht überein.");
      if(body.action==="exposure"){
        const next=await adapter.changeExposure(w,body.exposure);
        set(listKey,list().map(v=>v.owner===w.owner?next:v));return {ok:true};
      }
      await adapter.control(w,body.action);
      if(body.action==="delete"){
        set(listKey,list().filter(v=>v.owner!==w.owner));
        removeAutomation(adapter.id,w.owner);await purgeManagedBackups(adapter.id as ManagedKind,w.owner);
        await removeImageIfUnused(adapter.image);
        for(const image of adapter.extraImages??[])await removeImageIfUnused(image);
      }
      return {ok:true};
    }finally{step=lastStep="";started=changed=0;transfer=undefined;installAborting=false;}
  });
}
const ompList=()=>get<Omp[]>("openmp")??[];
app.get("/api/openmp",async()=>{
  const list=await Promise.all(ompList().map(async i=>{
    const running=await ompRunning(i).catch(()=>null);
    const players=running?await ompPing(i.port).catch(()=>null):null;
    return {...i,running,players};
  }));
  return {list,version:ompVersion};
});
app.post("/api/openmp",{bodyLimit:134217728},async req=>{
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Open.mp prüfen";
  try{
    const list=ompList();
    const upload=Buffer.isBuffer(req.body);
    const install=async(name:string,port:number,exposure:Exposure|undefined,start:OmpStart,rconPassword:unknown,resources?:{cpuCores?:number|null;memoryMiB?:number|null})=>{
      const password=validateOmpRconPassword(rconPassword);
      const join=req.headers["x-openmp-join-password"];
      const slots=req.headers["x-openmp-slots"];
      const changes=creationChanges("openmp",managedConfigSpecs("openmp"),{
        ...(slots===undefined?{}:{max_players:z.string().regex(/^[1-9]\d{0,3}$/).parse(slots)}),
        ...(join===undefined?{}:{password:z.string().regex(/^[A-Za-z0-9_.@!-]{1,32}$/).parse(join)})
      });
      await requirePorts("openmp",port);
      step="Open.mp und Linux-Laufzeit installieren";
      let created:Omp|undefined,packageInfo:{imported:number;skipped:number;mode:string}|undefined;
      try{
        await cancellableInstall(async()=>{
          const limits=parseResourceLimits(resources?.cpuCores,resources?.memoryMiB,recommendedResources("openmp"));
          const result=await installOmp(name,port,exposure,start,password);
          created=result.server;
          if(changes){
            await applyManagedCreationOptions("openmp",created,changes);
          }
          packageInfo=result.packageInfo;
          created=await applyCreateResources("openmp",result.server.owner,result.server,limits);
          set("openmp",[...ompList(),created]);
          await initializeGame("openmp",created.owner,()=>ompControl(created!,"start"));
        });
      }catch(error){
        if(created&&(error instanceof InstallCancelled||error instanceof CreationWriteError)){
          set("openmp",ompList().filter(v=>v.owner!==created!.owner));
          await discardOmp(created);
        }
        throw error;
      }
      if(!created)throw Error("open.mp-Installation lieferte keinen Server.");
      return {id:created.owner,...(packageInfo?{packageInfo}:{})};
    };
    if(upload){
      const query=z.object({
        id:z.uuid().optional(),action:z.literal("install").optional(),mode:z.enum(["amx","package"]).optional(),
        name:z.string().optional(),port:z.coerce.number().int().optional(),exposure:exposureSchema.optional(),
        cpuCores:z.string().optional(),memoryMiB:z.string().optional()
      }).parse(req.query);
      const limitParam=(value:string|undefined)=>{
        if(value===undefined||value==="")return undefined;
        if(value==="unlimited")return null;
        const parsed=Number(value);
        if(!Number.isFinite(parsed))throw Error("Ungültiger Ressourcenwert.");
        return parsed;
      };
      if(query.action==="install"){
        const name=serverName.parse(query.name),port=z.int().min(1024).max(65535).parse(query.port);
        return await install(name,port,query.exposure,{mode:query.mode==="package"?"package":"custom",bytes:req.body as Buffer},req.headers["x-openmp-rcon-password"],{cpuCores:limitParam(query.cpuCores),memoryMiB:limitParam(query.memoryMiB)});
      }
      if(!query.id)throw Error("Server-ID für den Upload fehlt.");
      const i=list.find(v=>v.owner===query.id);
      if(!i)throw Error("Open.mp-Server fehlt.");
      const next=query.mode==="package"?await configureOmpPackage(i,req.body as Buffer):await configureOmp(i,"custom",req.body as Buffer);
      set("openmp",list.map(v=>v===i?next:v));
      return {ok:true,...(query.mode==="package"?{packageInfo:{mode:next.mode}}:{})};
    }
    const body=z.discriminatedUnion("action",[
      z.strictObject({action:z.literal("install"),name:serverName,port:z.int().min(1024).max(65535),exposure:exposureSchema,rconPassword:z.string().max(128).optional(),cpuCores:z.number().nullable().optional(),memoryMiB:z.int().nullable().optional()}),
      z.strictObject({action:z.enum(["start","stop"]),id:z.uuid()}),
      z.strictObject({action:z.literal("exposure"),id:z.uuid(),exposure:exposureSchema}),
      z.strictObject({action:z.literal("delete"),id:z.uuid(),confirm:serverName}),
      z.strictObject({action:z.literal("mode"),id:z.uuid(),mode:z.enum(["gungame","derby","simpletdm"])}),
      z.strictObject({action:z.literal("rcon"),id:z.uuid(),rconPassword:z.string().min(1).max(256)})
    ]).parse(req.body);
    if(body.action==="install")return await install(body.name,body.port,body.exposure,{mode:"gungame"},body.rconPassword,{cpuCores:body.cpuCores,memoryMiB:body.memoryMiB});
    const i=list.find(v=>v.owner===body.id);
    if(!i)throw Error("Open.mp-Server fehlt.");
    if(body.action==="exposure"){
      const next=await changeOmpExposure(i,body.exposure);
      set("openmp",list.map(v=>v.owner===i.owner?next:v));
    }else if(body.action==="mode"){
      const next=await configureOmp(i,body.mode);
      set("openmp",list.map(v=>v===i?next:v));
    }else if(body.action==="rcon"){
      await changeOmpRconPassword(i,body.rconPassword);
    }else{
      if(body.action==="delete"&&body.confirm!==i.name)throw Error("Servername stimmt nicht überein.");
      if(body.action==="delete")protectDatabase(i.owner);
      if(body.action==="start")await prepareDatabase("openmp",i);
      await ompControl(i,body.action);
      if(body.action==="delete"){
        set("openmp",list.filter(v=>v!==i));
        removeAutomation("openmp",i.owner);await purgeManagedBackups("openmp",i.owner);
        await removeImageIfUnused(`spielhafen-openmp:${ompVersion}`);
      }
    }
    return {ok:true};
  }finally{step="";installAborting=false;}
});
app.get("/api/:id/console",async req=>({...await consoleOutput(selected(req)),console:consoleSupport("minecraft")}));
app.post("/api/:id/console",async req=>{
  const i=selected(req);
  const {line}=z.strictObject({line:z.string()}).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Befehl senden";
  try{
    await sendConsole(i,line);
    return {ok:true};
  }finally{step="";}
});
type Policy={hours:number;keep:number;due:number;error?:string};
const policy=(i:Instance)=>get<Policy>("policy:"+i.owner)??{hours:0,keep:5,due:0};
const copies=(i:Instance)=>get<Backup[]>("copies:"+i.owner)??[];
function store(i:Instance){set("servers",servers().map(s=>s.owner===i.owner?i:s));}
async function start(i:Instance){
  if(i.worldVersion&&compare(i.worldVersion,i.release.version)>0)throw Error("Zum Schutz der Welt ist der Start gesperrt. Sicherung als eigenen Server öffnen.");
  await control(i,"start");
  store({...i,worldVersion:i.release.version});
}
const standardKey=(r:Release)=>`defaults:${r.kind??"paper"}:${r.version}:${r.build}:${r.loader?r.loader+":":""}${r.checksums.sha256}:server.properties`;
async function standard(r:Release){
  const key=standardKey(r);
  const saved=get<{raw:string;hash:string}>(key);
  if(saved&&saved.hash===sha(saved.raw))return saved;
  step=`Originale Einstellungen für ${r.version} erzeugen`;
  const raw=await generateDefaults(template,r);
  const record={raw,hash:sha(raw)};
  set(key,record);
  return record;
}
async function prune(i:Instance,keep:number){
  const items=copies(i);
  while(items.length>keep){
    await dropBackup(i,items.at(-1)!);
    dropSql(i.owner,items.at(-1)!.sql);
    items.pop();
    set("copies:"+i.owner,items);
  }
}
async function backup(i:Instance,reason:Backup["reason"]){
  const running=await inspect(i);
  if(running)await control(i,"stop");
  try{
    step="Sicherung kopieren und vergleichen";
    if(running)await restoreComments(i,get<string[]>("comments:"+i.owner)??[]);
    const b=await snapshot(i,reason);
    set("copies:"+i.owner,[b,...copies(i)]);
    await prune(i,policy(i).keep);
    return b;
  }finally{if(running)await start(i);}
}
app.get("/api/:id/backups",async req=>{
  const i=selected(req);
  return {policy:policy(i),backups:copies(i).map(({name,at,reason,release})=>({name,at,reason,version:release.version,build:release.build}))};
});
app.post("/api/:id/backups",async req=>{
  const i=selected(req);
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("schedule"),hours:z.int().min(0).max(720),keep:z.int().min(1).max(100)}),
    z.strictObject({action:z.literal("manual")}),
    z.strictObject({action:z.enum(["rollback","clone"]),name:z.string()})
  ]).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Sicherung vorbereiten";
  try{
    if(body.action==="schedule"){
      await prune(i,body.keep);
      set("policy:"+i.owner,{hours:body.hours,keep:body.keep,due:body.hours?Date.now()+body.hours*3600000:0});
    }else if(body.action==="manual")await backup(i,"manual");
    else{
      const b=copies(i).find(b=>b.name===body.name);
      if(!b)throw Error("Sicherung nicht gefunden. Bitte neu laden.");
      const prepared=minecraftLimitsForHeap(i.owner,i.heap);
      if(body.action==="clone"){
        step="Sicherung in neues Volume kopieren";
        const clone=await cloneBackup(template,i,b,await portFor(allReservedPorts()),prepared.settings);
        saveResourceSettings("minecraft",clone.owner,prepared.settings);
        set("servers",[...servers(),clone]);
      }else{
        step="Version und Einstellungen zurücksetzen";
        const next=await rollback(template,i,b,prepared.settings);
        store(next);
        await retire(i);
        await remember(next);
      }
    }
    return {ok:true};
  }finally{step="";}
});
async function runDue(){
  if(moving)return;
  if(step)return;
  for(const i of servers()){
    if(pendingMove("minecraft",i.owner))continue;
    const p=policy(i);
    if(!p.hours||p.due>Date.now())continue;
    step="Geplante Sicherung";
    try{
      await backup(i,"scheduled");
      set("policy:"+i.owner,{...p,due:Date.now()+p.hours*3600000,error:undefined});
    }catch{
      set("policy:"+i.owner,{...p,due:Date.now()+900000,error:"Sicherung oder Neustart fehlgeschlagen. Server, Docker und Speicher prüfen. Neuer Versuch in 15 Minuten."});
    }finally{step="";}
  }
}
setInterval(()=>void runDue(),30000).unref();
async function scheduledDockerCleanup(){
  if(step)return;
  try{await cleanupDocker({maxImageAgeHours:24*7,buildCacheUntil:"168h"});}catch{}
}
if(!gameWorker){
  setTimeout(()=>void scheduledDockerCleanup(),60000).unref();
  setInterval(()=>void scheduledDockerCleanup(),24*60*60*1000).unref();
}
app.get("/api/resources",async()=>({
  defaults:Object.fromEntries((["minecraft",...MANAGED_KINDS] as string[]).filter((k,i,a)=>a.indexOf(k)===i).map(kind=>[kind,recommendedResources(kind)])),
  host:await hostResources()
}));
app.post("/api/my-servers/:kind/:owner/resources",async req=>{
  const {kind,owner}=managedParams(req);
  const body=z.strictObject({cpuCores:z.number().nullable(),memoryMiB:z.int().nullable(),autoRestart:z.boolean(),heap:z.int().min(MIN_JAVA_HEAP_MIB).max(MAX_JAVA_HEAP_MIB).optional()}).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Serverressourcen speichern";
  try{
    const target=managedServer(kind,owner),java=isJavaGame(kind);
    const currentHeap=java?javaHeapOf(kind,owner):undefined;
    const requestedHeap=java?(kind==="minecraft"?currentHeap:parseJavaHeap(kind,body.heap??currentHeap)):undefined;
    const current=serverResourceSettings(kind,owner,currentHeap);
    const limits=parseResourceLimits(body.cpuCores,java?undefined:body.memoryMiB,recommendedResources(kind,requestedHeap));
    const heapChanged=java&&requestedHeap!==currentHeap;
    const limitsChanged=limits.cpuCores!==current.cpuCores||limits.memoryMiB!==current.memoryMiB||heapChanged;
    const restartChanged=body.autoRestart!==current.autoRestart;
    if(!limitsChanged&&!restartChanged)return {ok:true,resources:{...current,...(java?{heap:requestedHeap}:{})}};
    const state=await managedRunningState(target);
    if(state==="unknown")throw Error("Serverstatus unbekannt. Ressourcen können nicht geändert werden.");
    const container=String(target.server.container);
    if(limitsChanged){
      if(state==="running")throw Error("Server zuerst stoppen, um CPU oder Arbeitsspeicher zu ändern.");
      const env=java&&kind!=="minecraft"?{SPIELHAFEN_JAVA_HEAP_MIB:String(requestedHeap)}:undefined;
      const next=await recreateContainerWithLimits(container,limits,body.autoRestart,env);
      persistContainerId(kind,owner,next);
      if(java&&kind!=="minecraft")persistJavaHeap(kind,owner,requestedHeap!);
    }else if(restartChanged){
      await setContainerRestartPolicy(container,body.autoRestart);
    }
    const settings:ResourceSettings={...limits,autoRestart:body.autoRestart};
    saveResourceSettings(kind,owner,settings);
    return {ok:true,resources:{...settings,...(java?{heap:requestedHeap}:{})}};
  }finally{step="";}
});
app.get("/api/changelog",async()=>{
  let releases:ReturnType<typeof parseChangelog>=[];
  try{releases=parseChangelog(readFileSync("CHANGELOG.md","utf8"),6);}catch{}
  return {version:assetVersion,releases};
});
app.get("/api/status",async()=>{
  const list=await Promise.all(servers().map(async i=>({...i,status:initializing.has(i.owner)?"Wird installiert":await state(i).catch(()=>"Docker nicht erreichbar"),
    limits:serverResourceSettings("minecraft",i.owner,i.heap),limitDefaults:recommendedResources("minecraft",i.heap)})));
  const d=draft();
  return {profiles,draft:d?{...d,secrets:vault.requirements(template,d.scope)}:null,step,heap:template.heapMiB,termsUrl,servers:list,contact:get("contact")||"",
    hasServers:allManagedTargets().length>0,instance:list[0]??null,status:list[0]?.status??null};
});
app.post("/api/:id/manage",async req=>{
  const i=selected(req);
  const body=z.discriminatedUnion("action",[
    z.strictObject({action:z.literal("delete"),confirm:serverName}),
    z.strictObject({action:z.literal("player"),command:z.string(),player:z.string().default("")}),
    z.strictObject({action:z.literal("edit"),name:serverName,port:z.int().min(1024).max(65535),heap:z.int(),
      version,hash:z.hash("sha256"),changes:z.record(z.string(),z.string()),start:z.boolean(),exposure:exposureSchema,consent:z.string().optional(),
      updateBuild:z.boolean().optional(),ticket:z.string().optional(),choices:z.record(z.string(),z.enum(["mine","new"])).optional()})
  ]).parse(req.body);
  if(step)throw Error("Ein Vorgang läuft bereits.");
  step="Server prüfen";
  try{
    if(body.action==="player"){
      await command(i,body.command,body.player);
      return {ok:true};
    }
    if(await inspect(i))throw Error("Server zuerst stoppen.");
    const remaining=servers().filter(s=>s.owner!==i.owner);
    if(body.action==="delete"){
      if(body.confirm!==i.name)throw Error("Servername stimmt nicht überein.");
      protectDatabase(i.owner);
      await prune(i,0);
      await retire(i,true);
      set("servers",remaining);
      vault.forget(i.owner);
      set("comments:"+i.owner,null);
      removeAutomation("minecraft",i.owner);
      return {ok:true};
    }
    if(compare(body.version,i.release.version)<0)throw Error("Downgrade gesperrt.");
    if(body.port!==i.port)await requirePorts("minecraft",body.port,i.owner);
    let release=i.release;
    let merge:{text:string;backup:Backup}|undefined;
    if(body.version!==i.release.version||body.updateBuild){
      if(i.release.kind&&i.release.kind!=="paper")throw Error("Für diese Serverart die neue Version als eigenen Server installieren.");
      const rev=await revision();
      if(!db.prepare("SELECT 1 FROM consents WHERE revision=? AND url=?").get(rev,termsUrl)){
        if(body.consent!==rev)return {consent:rev};
        db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",termsUrl,rev,new Date().toISOString());
      }
      release=await resolveRelease("paper",body.version);
      if(release.checksums.sha256===i.release.checksums.sha256)throw Error("Der neueste stabile Build ist bereits installiert.");
      const old=await standard(i.release),fresh=await standard(release);
      const current=await files(i);
      if(body.hash!==current.hash)throw Error("Einstellungen geändert. Bitte neu laden.");
      const edited=properties(current.raw,body.changes).text;
      const ticket=sha(JSON.stringify([old.hash,sha(edited),fresh.hash,release.checksums.sha256]));
      const result=mergeConfig("properties",old.raw,edited,fresh.raw,body.ticket===ticket?body.choices:{});
      if(result.conflicts.length)return {ticket,conflicts:result.conflicts};
      merge={text:result.text,backup:await backup(i,"upgrade")};
      step="Geprüftes Upgrade anwenden";
    }else step="Einstellungen speichern";
    const prepared=minecraftLimitsForHeap(i.owner,body.heap);
    const updated=await reconfigure(template,i,{...i,name:body.name,heap:body.heap,port:body.port,exposure:body.exposure,release,
      backup:merge?.backup.name??i.backup},body.changes,body.hash,merge,prepared.settings);
    if(prepared.memoryAdjusted)saveResourceSettings("minecraft",i.owner,prepared.settings);
    store(updated);
    if(i.container!==updated.container)await retire(i);
    if(body.start){
      try{
        await remember(updated);
        await prepareDatabase("minecraft",updated);
        await start(updated);
      }catch(error){
        if(!merge||await inspect(updated))throw error;
        const reverted=await rollback(template,updated,merge.backup,prepared.settings);
        store(reverted);
        await retire(updated);
        await remember(reverted);
        throw Error("Start fehlgeschlagen. Vorherige Version und Einstellungen wiederhergestellt. Docker und Port prüfen.");
      }
    }
    return {ok:true};
  }finally{step="";}
});
app.post("/api/action",async req=>{
  const {creation,action,heap,revision:seen,id,name,port:requestedPort,version:requested,kind,exposure,cpuCores}=z.strictObject({
    port:z.int().min(1024).max(65535).optional(),
    creation:creationSchema,action:z.enum(["prepare","save","decline","accept","install","start","restart","stop"]),
    id:z.uuid().optional(),name:serverName.optional(),version:version.optional(),kind:kindSchema.optional(),
    heap:z.int().optional(),revision:z.string().optional(),exposure:exposureSchema.optional(),cpuCores:z.number().nullable().optional()
  }).parse(req.body);
  if(step) throw Error("Ein Vorgang läuft bereits. Bitte warten.");
  step="Voraussetzungen prüfen";
  try {
    if(action==="start" || action==="restart" || action==="stop"){
      let i=find(id);
      step=action==="start"?"Server starten":action==="stop"?"Server stoppen":"Server neu starten";
      if(action!=="start"){
        await control(i,"stop");
        await restoreComments(i,get<string[]>("comments:"+i.owner)??[]);
      }
      if(action!=="stop"&&!await inspect(i)){
        if(!i.console){
          const prepared=minecraftLimitsForHeap(i.owner,i.heap);
          const updated=await reconfigure(template,i,{...i},{},undefined,undefined,prepared.settings);
          set("servers",servers().map(s=>s.owner===i.owner?updated:s));
          await retire(i);i=updated;
        }
        await remember(i).catch(()=>{});
        await prepareDatabase("minecraft",i);
        await start(i);
      }
      return {ok:true};
    }
    if(action==="decline"){db.exec("DELETE FROM local_import");uploads.clear();archiveRequest="";const d=draft();if(d?.scope)vault.forget(d.scope);set("draft",null);return {ok:true};}
    if(action==="prepare"){
      const prev=draft();
      const current=prev?.release.kind??kind??"paper";
      if(prev&&kind&&kind!==(prev.release.kind??"paper"))throw Error("Bitte zuerst die offene Installation abschließen oder abbrechen.");
      const profile=profiles.find(p=>p.id===current)!;
      step=`${profile.label}: kompatible Versionen ermitteln`;
      const [release,rev]=await cancellableInstall(()=>Promise.all([prev?.release ?? resolveRelease(current),revision()]));
      set("draft",{update:prev?.update,scope:prev?.scope??token(),release,revision:rev,heap:prev?.heap??(profile.content==="mods"?3072:template.heapMiB!.default),name:prev?.name??`${profile.label} ${servers().length+1}`,exposure:prev?prev.exposure??"local":"network",
         port:prev?.port,cpuCores:prev?.cpuCores===undefined?2:prev.cpuCores,accepted:prev?.revision===rev && prev.accepted});
      return {ok:true};
    }
    const d=draft();
    if(!d) throw Error("Bitte Installation erneut öffnen.");
    if(d.release.pack&&requested&&requested!==d.release.version)throw Error("Minecraft-Version wird vom Pack festgelegt.");
    if(name)d.name=name;
    if(!d.update&&requestedPort!==undefined)d.port=requestedPort;
    if(exposure)d.exposure=exposure;
    if(requested&&requested!==d.release.version)d.release=await resolveRelease(d.release.kind??"paper",requested);
    set("draft",d);
    if(heap!==undefined){paperArgs(template,heap);d.heap=heap;set("draft",d);}
    if(cpuCores!==undefined){d.cpuCores=cpuCores;set("draft",d);}
    if(action==="save") return {ok:true};
    const rev=await revision();
    if(rev!==d.revision || rev!==seen){
      set("draft",{...d,revision:rev,accepted:false});
      throw Error("Lizenzstand geändert. Bitte erneut lesen und entscheiden.");
    }
    if(action==="accept"){
      db.prepare("INSERT INTO consents VALUES(?,?,?,?)").run("admin",termsUrl,rev,new Date().toISOString());
      set("draft",{...d,accepted:true});
      return {ok:true};
    }
    if(!d.accepted) throw Error("Die Lizenzentscheidung fehlt.");
    for(const r of vault.requirements(template,d.scope))if(!vault.read(r.kind,r.scope))throw Error("Benötigter Schlüssel fehlt.");
    if(d.heap+1024>await capacity())throw Error("Docker hat zu wenig RAM. Heap verkleinern oder Docker mehr Speicher geben.");
    const pack=d.release.pack;
    const overlayBase=(d.release.kind==="forge"||d.release.kind==="neoforge")&&d.release.loader?{kind:d.release.kind,mc:d.release.version,pin:d.release.loader}:undefined;
    const prepared=pack?.source==="Import"?await localPlan(Buffer.from(db.prepare("SELECT bytes FROM local_import WHERE id=1").get()!.bytes as Uint8Array),overlayBase):
      pack?await cancellableInstall(()=>plan(choice.parse(pack),cfKey(),s=>{step=s;},uploads)).catch(e=>{
      if(e instanceof ManualArchive){archiveRequest=e.details.hash;return e;}
      throw e;
    }):undefined;
    if(prepared instanceof ManualArchive)return {missing:prepared.details};
    if(pack&&prepared){
      if(prepared.pack.digest!==pack.digest||prepared.release.loader!==d.release.loader)throw Error("Pack wurde geändert. Bitte neu auswählen.");
      if(prepared.pack.missing.some(m=>!uploads.has(m.hash))){
        d.release.pack=prepared.pack;set("draft",d);
        throw Error("Fehlende Dateien hochladen.");
      }
      await packSpace(pack.space);
      if(d.update){
        const i=find(d.update);
        if(await inspect(i)||i.release.pack?.project!==pack.project)throw Error("Server zuerst stoppen.");
        const preparedLimits=minecraftLimitsForHeap(i.owner,d.heap);
        await backup(i,"upgrade");
        const runtime=await install(template,d.release,d.heap,s=>{step=s;},i.port,d.name,false);
        try{
          const next=await packContainer(template,{...i,heap:d.heap,exposure:d.exposure},d.release,preparedLimits.settings);
          try{await applyPack(i,prepared,uploads,s=>{step=s;},runtime);}
          catch(e){await retire(next);throw e;}
          next.release.pack=prepared.pack;
          store(next);
          if(preparedLimits.memoryAdjusted)saveResourceSettings("minecraft",i.owner,preparedLimits.settings);
          set("draft",null);uploads.clear();
          await retire(i);
        }finally{await retire(runtime,true);}
        return {ok:true};
      }
    }
    initialProperties("",creation??{});
    const creationLimits=parseResourceLimits(d.cpuCores,undefined,recommendedResources("minecraft",d.heap));
    const port=await portFor(allReservedPorts(),d.port);
    await requirePorts("minecraft",port);
    let created:Instance|undefined;
    try{
      await cancellableInstall(async()=>{
        created=await install(template,d.release,d.heap,s=>{step=s;},port,d.name,false,raw=>{
          const key=standardKey(d.release);
          if(!get(key))set(key,{raw,hash:sha(raw)});
        },d.exposure);
        created=await applyCreateResources("minecraft",created.owner,created,creationLimits);
        if(prepared){
          await applyPack(created,prepared,uploads,s=>{step=s;});
          created.release.pack=prepared.pack;
        }
        step="Minecraft-Einstellungen vor der Weltgenerierung prüfen";
        await initializeProperties(created,creation??{});
        set("servers",[...servers(),created]);
        await initializeGame("minecraft",created.owner,()=>start(created!));
      });
    }catch(error){
      if(created){
        set("servers",servers().filter(v=>v.owner!==created!.owner));
        await discardInstance(created);
      }
      throw error;
    }
    if(!created)throw Error("Minecraft-Installation lieferte keinen Server.");
    vault.bind(template,d.scope,created.owner);
    db.exec("DELETE FROM local_import");
    set("draft",null);
    uploads.clear();
    return {ok:true};
  } finally {step="";installAborting=false;}
});
if(gameWorker){
  const {serveGames}=await import("./game-worker.ts");
  await app.ready();
  serveGames(async(path,body,headers)=>{
    const res=await app.inject({method:body?"POST":"GET",url:"/api/"+path,headers,payload:body});
    if(res.statusCode>=400){
      const message=String(res.json().error);
      throw Error(message.startsWith("Docker-Befehl")?"docker":message.includes("Anbieter")?"provider":message.includes("Eingaben")?"input":"adapter");
    }
    const result=res.json();
    if(path==="my-servers"){
      for(const row of result.list){
        const key="capacity:"+row.owner;
        if(row.players?.max&&row.players.max!==get(key))set(key,row.players.max);
        row.capacity=get(key);
      }
    }
    return result;
  });
}else{
  await app.listen({host:listenHost,port});
  void reportLocalServers();
  void runDue();
  console.log(origin);
}
