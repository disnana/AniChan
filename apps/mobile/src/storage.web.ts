export async function readLocal(key:string){return globalThis.localStorage.getItem(key)}
export async function writeLocal(key:string,value:string){globalThis.localStorage.setItem(key,value)}
