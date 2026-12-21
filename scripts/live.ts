import { latest, revision } from "../packages/sources/paper.ts";
await Promise.all([latest().then(console.log), revision().then(hash => console.log("EULA", hash))]);
