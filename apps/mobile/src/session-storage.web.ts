import type {OwnerSession} from './google-auth';
export async function readSession():Promise<OwnerSession|null>{return null}
export async function writeSession(_s:OwnerSession):Promise<boolean>{return false}
export async function clearSession(){}
