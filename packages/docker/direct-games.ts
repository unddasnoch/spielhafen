import {bedrockAdapter} from "./bedrock.ts";
import {factorioAdapter} from "./factorio.ts";
import {windroseAdapter} from "./windrose.ts";
import {COD_PROFILE_IDS,makeCodAdapter} from "./cod.ts";
import {codBo3Adapter} from "./cod-bo3.ts";
import type {DirectAdapter} from "./direct.ts";

export const DIRECT_IDS=["bedrock","factorio","windrose",...COD_PROFILE_IDS,"cod-bo3"] as const;
export type DirectGameId=typeof DIRECT_IDS[number];
export const DIRECT_GAMES:DirectAdapter[]=[bedrockAdapter,factorioAdapter,windroseAdapter,...COD_PROFILE_IDS.map(makeCodAdapter),codBo3Adapter];
export const isDirectGameId=(value:string):value is DirectGameId=>(DIRECT_IDS as readonly string[]).includes(value);
export const directAdapter=(id:string)=>DIRECT_GAMES.find(game=>game.id===id);
export const directLabel=(id:string)=>`local.gameserverpanel.${id}`;
