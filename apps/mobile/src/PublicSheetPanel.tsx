import React,{createContext,useContext,useEffect,useState,useRef,useCallback} from 'react';
import {AppState,View,Text} from 'react-native';
import {readLocal,writeLocal} from './storage';
import {useStore} from './store';
import {ANICHAN_SOURCE,isAniChanCatalog,getPublicCatalog,mergePublicCatalog,sheetSource,sourceURL,type SheetSource} from './public-sheet';
import {publicFetch} from './public-sheet-network';
import {Body,Button,Field,Label,Section,usePalette} from './ui';
const KEY='anichan.public-sheet.v1',TTL=6*60*60*1000;
// Public metadata-only catalog. No account or credentials are included in the app.
const DEFAULT_SOURCE:SheetSource={id:process.env.EXPO_PUBLIC_ANICHAN_SHEET_ID||ANICHAN_SOURCE.id,gid:process.env.EXPO_PUBLIC_ANICHAN_SHEET_GID||ANICHAN_SOURCE.gid};
type Config={source:SheetSource;lastSuccess:number;count:number};
type SheetContext={config:Config|null;ready:boolean;busy:boolean;message:string;error:string;refresh:(input?:string)=>Promise<void>;disconnect:()=>Promise<void>};
const Context=createContext<SheetContext|null>(null);
export function PublicSheetProvider({children}:{children:React.ReactNode}){
 const {loaded,storageError,change}=useStore();
 const [config,setConfig]=useState<Config|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const current=useRef<Config|null>(null),inFlight=useRef(false),lastAttempt=useRef(0);
 useEffect(()=>{let live=true;readLocal(KEY).then(raw=>{
  if(!live)return;
  if(raw===null||raw===undefined){const initial={source:sheetSource(sourceURL(DEFAULT_SOURCE)),lastSuccess:0,count:0};current.current=initial;setConfig(initial);return}
  if(!raw)return;
  const value=JSON.parse(raw);
  if(!value||!value.source)return;
  const src=sheetSource(sourceURL(value.source));
  const saved={source:src,lastSuccess:Number.isFinite(value.lastSuccess)?Number(value.lastSuccess):0,count:Number.isInteger(value.count)?Number(value.count):0};
  current.current=saved;setConfig(saved);
 }).catch(()=>{if(live)setError('公開シート設定を読み込めませんでした')}).finally(()=>{if(live)setReady(true)});return()=>{live=false}},[]);
 const refresh=useCallback(async(input?:string)=>{
  if(!ready||!loaded||storageError||inFlight.current)return;
  let src:SheetSource;
  try{if(input!==undefined)src=sheetSource(input);else if(current.current)src=current.current.source;else return}catch(e){setError((e as Error).message);return}
  inFlight.current=true;lastAttempt.current=Date.now();setBusy(true);setError('');setMessage('');
  try{
   let editionsLoaded=true;
   const works=await getPublicCatalog(src,publicFetch,()=>{editionsLoaded=false});
   change(s=>mergePublicCatalog(s,works));
   const saved={source:src,lastSuccess:Date.now(),count:works.length,editionsLoaded};
   await writeLocal(KEY,JSON.stringify(saved));current.current=saved;setConfig(saved);
   if(!editionsLoaded)setError('配信版一覧を取得できませんでした。別版のリンクを表示するには再度更新してください。');
   setMessage(works.length+'作品を更新しました。お気に入り・履歴はそのままです。');
  }catch(e){setError((e as Error).message)}finally{inFlight.current=false;setBusy(false)}
 },[ready,loaded,storageError,change]);
 const disconnect=useCallback(async()=>{
  if(inFlight.current)return;
  inFlight.current=true;setBusy(true);
  try{await writeLocal(KEY,'');current.current=null;setConfig(null);setMessage('自動更新を解除しました。端末内の作品は残ります。');setError('')}catch{setError('設定を保存できませんでした')}finally{inFlight.current=false;setBusy(false)}
 },[]);
 useEffect(()=>{
  if(!ready||!loaded||storageError)return;
  const auto=()=>{const saved=current.current;if(saved&&Date.now()-saved.lastSuccess>=TTL&&Date.now()-lastAttempt.current>=60_000)void refresh()};
  auto();const listener=AppState.addEventListener('change',state=>{if(state==='active')auto()});return()=>listener.remove();
 },[ready,loaded,storageError,refresh]);
 return <Context.Provider value={{config,ready,busy,message,error,refresh,disconnect}}>{children}</Context.Provider>
}
export function usePublicSheet(){const ctx=useContext(Context);if(!ctx)throw Error('Public sheet provider unavailable');return ctx}
export function PublicSheetPanel(){
 const ctx=usePublicSheet(),p=usePalette();
 const {config,ready,busy,error,message,refresh,disconnect}=ctx;
 const [input,setInput]=useState(()=>sourceURL(DEFAULT_SOURCE));
 useEffect(()=>{if(config)setInput(sourceURL(config.source))},[config]);
 return <View style={{gap:13}}>
  <Section>
   <Label>公開作品一覧</Label>
   <Body muted>Googleスプレッドシートの公開作品データを取得します。アカウントやトークンは不要です。視聴履歴やお気に入りはGoogleに送信しません。</Body>
   <Field value={input} onChangeText={setInput} placeholder="公開スプレッドシートのURLまたはID"/>
   <Button primary label={busy?'更新中…':config?'作品一覧を更新':'接続して作品一覧を取得'} onPress={()=>void refresh(input)} disabled={!ready||busy||!input.trim()}/>
   {!!config&&<><Body muted>{config.lastSuccess?'最終更新：'+new Date(config.lastSuccess).toLocaleString('ja-JP')+' · '+config.count+'作品':'初回取得前'}</Body><Body muted>起動時・アプリ復帰時に、6時間以上経過していれば自動で更新します。</Body><Button label="自動更新を解除" disabled={busy} onPress={()=>void disconnect()}/></>}
   {!!message&&<Text style={{color:p.green,fontSize:13,lineHeight:19}}>{message}</Text>}
   {!!error&&<Text style={{color:p.danger,fontSize:13,lineHeight:19}}>{error}</Text>}
  </Section>
 </View>
}
