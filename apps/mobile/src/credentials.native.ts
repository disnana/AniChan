import * as SecureStore from 'expo-secure-store';
import type {Connection} from './sync';
const KEY='anichan.private-api.v1';
export async function getConnection():Promise<Connection|null>{
  const raw=await SecureStore.getItemAsync(KEY);if(!raw)return null;return JSON.parse(raw) as Connection;
}
export async function saveConnection(c:Connection){await SecureStore.setItemAsync(KEY,JSON.stringify(c),{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});}
export async function removeConnection(){await SecureStore.deleteItemAsync(KEY)}
export async function canSaveConnection(){return SecureStore.isAvailableAsync()}
