import {bedrockAdapter} from "./bedrock.ts";
import {factorioAdapter} from "./factorio.ts";
import {windroseAdapter} from "./windrose.ts";
import type {DirectAdapter} from "./direct.ts";

export const DIRECT_IDS=["bedrock","factorio","windrose"] as const;
export type DirectGameId=typeof DIRECT_IDS[number];
export const DIRECT_GAMES:DirectAdapter[]=[bedrockAdapter,factorioAdapter,windroseAdapter];
export const isDirectGameId=(value:string):value is DirectGameId=>(DIRECT_IDS as readonly string[]).includes(value);
export const directAdapter=(id:string)=>DIRECT_GAMES.find(game=>game.id===id);
export const directLabel=(id:string)=>`local.gameserverpanel.${id}`;
