import React, {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {AppState,Linking,Switch,View} from 'react-native';
import {useStore} from './store';
import {readLocal,writeLocal} from './storage';
import {Body,Button,Label,Section,usePalette} from './ui';
import {jstNotificationTime,type NotificationPlan} from './notification-plan';
import {notificationsAvailable,readNotificationPermission,requestNotificationPermission,syncNotifications,type Permission} from './notifications';

const KEY = 'anichan.local-notifications.enabled.v1';
type State = {
  enabled: boolean | null; operating: boolean; syncing: boolean; permission: Permission;
  result: (NotificationPlan & {failed:number}) | null; error: string; change: (next:boolean)=>Promise<void>;
  authorize: ()=>Promise<void>; refresh: ()=>void;
};
const Context = createContext<State | null>(null);
const canSchedule = (permission:Permission) => permission === 'granted' || permission === 'limited';
// This is shared by the single provider and a replacement after a layout remount.
let pendingSync: Promise<void> = Promise.resolve();
export function NotificationProvider({children}:{children:React.ReactNode}) {
  const {snapshot,loaded,storageError} = useStore();
  const [enabled,setEnabled] = useState<boolean | null>(null);
  const [operating,setOperating] = useState(false);
  const operatingRef = useRef(false);
  const [syncing,setSyncing] = useState(false);
  const [permission,setPermission] = useState<Permission>(notificationsAvailable?'ask':'unsupported');
  const [result,setResult] = useState<State['result']>(null);
  const [initError,setInitError] = useState('');
  const [operationError,setOperationError] = useState('');
  const [syncError,setSyncError] = useState('');
  const [revision,setRevision] = useState(0);
  const refresh = useCallback(()=>setRevision(x=>x+1),[]);
  useEffect(()=>{
    let active = true;
    if (!notificationsAvailable) {setEnabled(false); return;}
    void readLocal(KEY).then(value => {if (active) setEnabled(value === '1');})
      .catch(() => {if (active) setInitError('端末の通知設定を読み込めませんでした。');});
    return () => {active = false;};
  },[]);
  useEffect(()=>{
    if (!notificationsAvailable) return;
    const sub = AppState.addEventListener('change', next => {if (next === 'active') refresh();});
    return () => sub.remove();
  },[refresh]);
  useEffect(()=>{
    if (!notificationsAvailable || enabled === null || operating) return;
    if (enabled && (!loaded || storageError)) return;
    let current = true;
    setSyncing(true);
    setSyncError('');
    pendingSync = pendingSync.catch(()=>{}).then(async ()=>{
      if (!current) return;
      // Turning off must cancel scheduled jobs even if the permission read fails.
      if (!enabled) {
        const cancelled = await syncNotifications(undefined);
        if (current) setResult(cancelled);
      }
      const status = await readNotificationPermission();
      if (!current) return;
      setPermission(status);
      if (enabled) {
        const synced = await syncNotifications(canSchedule(status) ? snapshot : undefined);
        if (current) setResult(synced);
      }
    }).catch(()=>{if (current) setSyncError('通知の予約状況を確認できませんでした。');})
      .finally(()=>{if (current) setSyncing(false);});
    return () => {current = false;};
  },[enabled,loaded,operating,revision,snapshot,storageError]);
  const transact = useCallback(async (next?:boolean)=>{
    if (!notificationsAvailable || enabled === null || operatingRef.current) return;
    operatingRef.current = true;
    setOperating(true);
    setOperationError('');
    try {
      if (next !== undefined) {
        await writeLocal(KEY,next?'1':'0');
        setEnabled(next);
      }
      if (next !== false) {
        const status = await readNotificationPermission();
        setPermission(status === 'ask' ? await requestNotificationPermission() : status);
      }
    } catch {
      setOperationError('端末の通知設定を変更できませんでした。');
    } finally {
      operatingRef.current = false;
      setOperating(false);
      refresh();
    }
  },[enabled,refresh]);
  return <Context.Provider value={{enabled,operating,syncing,permission,result,error:initError||operationError||syncError,change:transact,authorize:()=>transact(),refresh}}>{children}</Context.Provider>;
}

const permissionLabel: Record<Permission,string> = {
  granted:'許可済み',limited:'静かに配信',ask:'未許可',denied:'端末設定で無効',unsupported:'この環境では使えません',
};
export function NotificationSettings() {
  const state = useContext(Context);
  const palette = usePalette();
  if (!state) return null;
  const {enabled,operating,syncing,permission,result,error,change,authorize,refresh} = state;
  const showSchedule = enabled && canSchedule(permission);
  return <Section>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}>
      <Label>作品の通知</Label>
      <Switch
        accessibilityLabel="作品の通知"
        disabled={!notificationsAvailable || enabled === null || operating}
        value={enabled === true}
        onValueChange={next=>void change(next)}
        trackColor={{false:palette.line,true:palette.accent}}
      />
    </View>
    <Body muted>各作品で選んだ通知をこの端末で予約します。確定した日時だけが対象です。</Body>
    <Body>通知の許可：{permissionLabel[permission]}</Body>
    {syncing ? <Body muted>予約を確認中…</Body> : showSchedule && !result ? <Body muted>予約状況は未確認です。</Body> : showSchedule && result ? <>
      <Body>予約済み：{result.items.length}件</Body>
      {result.items.slice(0,5).map(item=><Body key={item.id} muted>
        {jstNotificationTime.format(item.at)}（日本時間） · {item.title} · {item.source}
      </Body>)}
      {result.items.length>5 && <Body muted>ほか {result.items.length-5}件</Body>}
      {result.unknown>0 && <Body muted>日時が未確定：{result.unknown}件</Body>}
      {result.passed>0 && <Body muted>通知時刻が過ぎたため予約しない：{result.passed}件</Body>}
      {result.overLimit>0 && <Body muted>予約上限のため保留：{result.overLimit}件</Body>}
    </> : enabled === false && notificationsAvailable ? <Body muted>通知はオフです。</Body> : null}
    {!syncing && !!result?.failed && <Body>予約または取消に失敗した操作が {result.failed} 件あります。</Body>}
    {enabled && permission==='ask' && <Button label="通知を許可する" onPress={()=>void authorize()} disabled={operating}/>}
    {enabled && permission==='denied' && <Button label="端末の設定を開く" onPress={()=>void Linking.openSettings().catch(()=>{})}/>}
    {error && <Body>{error}</Body>}
    {(error || !!result?.failed) && enabled!==null && <Button label="予約状況を更新" onPress={refresh} disabled={operating || syncing}/>}
    <Body muted>未発表の続報は、アプリを閉じた状態では受け取れません。次にアプリで情報を更新したときに予約が変更されます。</Body>
  </Section>;
}
