// Disposable legacy data for the G03 interoperability test, never a user path.
import {DatabaseSync} from "node:sqlite";
import {Vault} from "../packages/secrets/vault.ts";
import {mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes,argon2Sync} from "node:crypto";
const root=mkdtempSync(join(tmpdir(),"sh-g03-"));
const db=new DatabaseSync(join(root,"panel.db"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;
CREATE TABLE settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE consents(user TEXT,url TEXT,revision TEXT,at TEXT);
CREATE TABLE local_import(id INTEGER PRIMARY KEY,bytes BLOB NOT NULL);
CREATE TABLE hytale_refresh(owner TEXT PRIMARY KEY,until_ms INTEGER);
INSERT INTO local_import VALUES(1,X'00010203');
INSERT INTO consents VALUES('demo','example','v1','today'),('demo','example','v1','today');`);
const vault=new Vault(db,join(root,"panel.key"));
vault.save("panel-totp","global","JBSWY3DPEHPK3PXP");
vault.saveBytes("server-key","sample",randomBytes(64));
const put=(key,value)=>db.prepare("INSERT INTO settings VALUES(?,?)").run(key,JSON.stringify(value));
const salt=randomBytes(24).toString("hex");
put("admin",{salt,digest:argon2Sync("argon2id",{message:"fixture-only-password",nonce:salt,memory:65536,passes:3,parallelism:1,tagLength:32}).toString("hex")});
put("twoFactor",{enabled:true,recovery:[]});
put("panelMembers",[{id:"guest-id",login:"guest",role:"operator",servers:[]}]);
put("setup",{completed:true});
put("creationDraft:valheim:",{name:"Wald"});
put("automation:tasks",[{id:"task",enabled:true}]);
put("nodes",[{id:"remote"}]);
for(const [i,kind] of ["servers","valheim","terraria"].entries()){
  const owner=`12345678-0000-4000-8000-00000000000${i}`;
  put(kind,[{owner,container:"engine-"+i,name:"Hafen "+i,port:24000+i}]);
  if(i===0)put("copies:"+owner,[{name:"backup-example",at:123}]);
}
// Export the uncheckpointed WAL together with the main file in the same process.
import {readFileSync} from "node:fs";
import {rmSync} from "node:fs";
const output=mkdtempSync(join(tmpdir(),"sh-export-"));
for(const part of ["panel.db","panel.db-wal","panel.key"])writeFileSync(join(output,part),readFileSync(join(root,part)),{mode:0o600});
db.close();rmSync(root,{recursive:true});
console.log(output);
