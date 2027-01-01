import * as SecureStore from 'expo-secure-store';
import {validateSession,type OwnerSession} from './google-auth';
const KEY='anichan.owner-session.v1';
export async function readSession():Promise<OwnerSession|null>{
 if(!await SecureStore.isAvailableAsync())return null;
 const raw=await SecureStore.getItemAsync(KEY);if(!raw)return null;
 try{const x=JSON.parse(raw);return validateSession(x.base,x.token,x.expiresAt)}catch{await SecureStore.deleteItemAsync(KEY);return null}
}
export async function writeSession(s:OwnerSession):Promise<boolean>{
 if(!await SecureStore.isAvailableAsync())return false;
 await SecureStore.setItemAsync(KEY,JSON.stringify(s),{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});return true;
}
export async function clearSession(){if(await SecureStore.isAvailableAsync())await SecureStore.deleteItemAsync(KEY)}
