import type {Template} from "../templates/index.ts";
import type {Exposure} from "./network.ts";
import type {UpdateCheck} from "./versions.ts";

export type DirectTerm={id:string;label:string;url:string;revision:string};
export type DirectVersion={id:string;label:string;version:string};
export type DirectWorld={owner:string;container:string;name:string;port:number;version:string;versionId?:string;exposure?:Exposure};
export type DirectAdapter={
  id:string;
  label:string;
  brand:string;
  image:string;
  extraImages?:string[];
  template:Template;
  versions():Promise<DirectVersion[]>;
  terms():Promise<DirectTerm[]>;
  create(input:{name:string;port:number;versionId?:string},progress:(s:string)=>void,owner?:string,exposure?:Exposure):Promise<DirectWorld>;
  status(w:DirectWorld):Promise<string>;
  control(w:DirectWorld,action:"start"|"stop"|"delete"):Promise<void>;
  changeExposure(w:DirectWorld,exposure:Exposure):Promise<DirectWorld>;
  changePort(w:DirectWorld,port:number):Promise<DirectWorld>;
  discard(w:DirectWorld):Promise<void>;
  checkUpdate?(w:DirectWorld):Promise<UpdateCheck>;
  update?(w:DirectWorld,progress:(s:string)=>void):Promise<DirectWorld>;
};
