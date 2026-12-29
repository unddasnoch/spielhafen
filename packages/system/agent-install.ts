import {readFileSync} from "node:fs";
import {stringify} from "yaml";

export const agentSource=()=>readFileSync("packages/system/spielhafen-agent.mjs","utf8").replaceAll("\r\n","\n");
export function agentCompose(){
  return stringify({
    name:"spielhafen-node",
    services:{agent:{
      image:"node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f",
      user:"node",read_only:true,cap_drop:["ALL"],security_opt:["no-new-privileges:true"],
      restart:"unless-stopped",pids_limit:64,mem_limit:"128m",
      volumes:["identity:/home/node","./agent.mjs:/agent.mjs:ro"],
      command:["node","/agent.mjs","--service"],
      logging:{options:{"max-size":"2m","max-file":"2"}}
    }},
    volumes:{identity:{}}
  },{lineWidth:0});
}

export function agentInstaller(){
  return `#!/bin/sh
set -eu
umask 077
docker compose version >/dev/null
docker info >/dev/null
directory="$HOME/.spielhafen-node"
mkdir -p "$directory"
cd "$directory"
if [ -e compose.yaml ]; then
  echo "Already installed. Run: cd ~/.spielhafen-node && docker compose up -d"
  exit 1
fi
printf 'Panel URL (https://...): '
read -r panel
case "$panel" in https://*) ;; *) echo "HTTPS required"; exit 1;; esac
tmp=$(mktemp ./compose.XXXXXXXX)
trap 'rm -f "$tmp"' EXIT
cat > "$tmp" <<'SPIELHAFEN_SOURCE'
${agentSource()}
SPIELHAFEN_SOURCE
chmod 644 "$tmp"
mv "$tmp" agent.mjs
cat > "$tmp" <<'SPIELHAFEN_COMPOSE'
${agentCompose()}SPIELHAFEN_COMPOSE
docker compose -f "$tmp" config -q
docker compose -f "$tmp" run --rm agent node /agent.mjs "\${panel%/}" --pair
mv "$tmp" compose.yaml
docker compose up -d
echo "Installed. Status: cd ~/.spielhafen-node && docker compose ps"
`;
}
