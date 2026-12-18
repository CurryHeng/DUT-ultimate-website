import { syncPublic } from "./backup/public.mjs";

console.log(await syncPublic(".cloudbase/public-data/archive"));
