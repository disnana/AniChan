import Storage from 'expo-sqlite/kv-store';
export async function readLocal(key:string){return Storage.getItem(key)}
export async function writeLocal(key:string,value:string){await Storage.setItem(key,value)}
