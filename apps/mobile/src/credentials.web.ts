import type {Connection} from './sync';
export async function getConnection():Promise<Connection|null>{return null}
export async function saveConnection(_c:Connection){throw Error('この環境では接続情報を保存できません')}
export async function removeConnection(){}
export async function canSaveConnection(){return false}
