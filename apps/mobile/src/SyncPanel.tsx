import React,{useCallback,useEffect,useRef,useState} from 'react';
import {View,Text,TextInput,Linking,AppState} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {useStore} from './store';
import {Body,Button,Field,Label,Section,usePalette} from './ui';
import {connection,getCatalog,getCollection,putCollection,mergeCatalog,mergeRemoteCollection,Conflict,type RemoteCollection} from './sync';
import {getConnection,saveConnection,removeConnection,canSaveConnection} from './credentials';
import type {Collection} from './model';
import {privateFetch} from './network';
import {authBase,startPair,pollPair,revokeSession,validateAuthorizationURL,isExpired,PairExpired,type Pairing,type OwnerSession} from './google-auth';
import {readSession,writeSession,clearSession} from './session-storage';

type Pending={mode:'pull';remote:RemoteCollection}|{mode:'push';collection:Collection;revision:number};
function counts(c:Collection){return 'お気に入り '+c.favorites.length+'件／カテゴリ '+c.categories.length+'件／視聴履歴 '+c.history.length+'件'}
export default function SyncPanel(){
 const p=usePalette(),{fullSnapshot:snapshot,change,loaded,storageError}=useStore();
 const [base,setBase]=useState(''),[token,setToken]=useState(''),[canSave,setCanSave]=useState(false),[remembered,setRemembered]=useState(false);
 const [busy,setBusy]=useState(false),[checking,setChecking]=useState(false),[initializing,setInitializing]=useState(true),[revision,setRevision]=useState<number|null>(null),[pending,setPending]=useState<Pending|null>(null),[info,setInfo]=useState(''),[error,setError]=useState('');
 const [mode,setMode]=useState<'google'|'legacy'>('google'),[pair,setPair]=useState<Pairing|null>(null),[session,setSession]=useState<OwnerSession|null>(null),[browserOpened,setBrowserOpened]=useState(false),[appActive,setAppActive]=useState(AppState.currentState==='active');
 const mounted=useRef(true),busyRef=useRef(false),checkingRef=useRef(false),pairRef=useRef<Pairing|null>(null),sessionRef=useRef<OwnerSession|null>(null),nextPollAt=useRef(0);
 function reset(){setRevision(null);setPending(null);setInfo('');setError('');setRemembered(false)}
 function assignPair(value:Pairing|null){pairRef.current=value;nextPollAt.current=0;setPair(value);if(!value)setBrowserOpened(false)}
 function assignSession(value:OwnerSession|null){sessionRef.current=value;setSession(value)}
 useEffect(()=>{mounted.current=true;let active=true;(async()=>{try{
  const able=await canSaveConnection();const [saved,owner]=await Promise.all([able?getConnection():Promise.resolve(null),readSession()]);
  if(!active)return;setCanSave(able);
  if(owner){setBase(owner.base);sessionRef.current=owner;setSession(owner);setMode('google')}
  else if(saved){const c=connection(saved.base,saved.token);setBase(c.base);setToken(c.token);setRemembered(true);setMode('legacy')}
 }catch{if(active)setError('接続設定を読み込めませんでした')}finally{if(active)setInitializing(false)}})();
 const subscription=AppState.addEventListener('change',next=>setAppActive(next==='active'));
 return()=>{active=false;mounted.current=false;pairRef.current=null;subscription.remove()}
 },[]);
 useEffect(()=>{if(!session)return;
  const timer=setTimeout(()=>{if(sessionRef.current!==session)return;sessionRef.current=null;setSession(null);setRevision(null);setPending(null);setInfo('Googleログインの有効期限が切れました。再ログインしてください。');void clearSession().catch(()=>{})},Math.max(0,Date.parse(session.expiresAt)-Date.now()));
  return()=>clearTimeout(timer)
 },[session]);
 const ready=loaded&&!storageError&&!busy&&!checking&&!initializing;
 const hasConnection=mode==='google'?!!session&&!isExpired(session.expiresAt):!!base&&!!token;
 function activeConnection(){if(mode==='google'){if(!session||isExpired(session.expiresAt))throw Error('Googleでログインしてください');return connection(session.base,session.token)}return connection(base,token)}
 async function run(fn:()=>Promise<void>){if(busyRef.current||checkingRef.current)return;busyRef.current=true;setBusy(true);setError('');setInfo('');try{await fn()}catch(e){if(e instanceof Conflict){setRevision(null);setPending(null)}if(mounted.current)setError(e instanceof Error?e.message:'操作に失敗しました')}finally{busyRef.current=false;if(mounted.current)setBusy(false)}}
 async function catalog(){await run(async()=>{const r=await getCatalog(activeConnection(),privateFetch);change(s=>mergeCatalog(s,r.works));setInfo('作品 '+r.works.length+'件を取り込みました。視聴データは変更していません。')})}
 async function pull(){await run(async()=>{setPending(null);setRevision(null);const r=await getCollection(activeConnection(),privateFetch);mergeRemoteCollection(snapshot,r);setPending({mode:'pull',remote:r})})}
 function confirmPull(){if(pending?.mode!=='pull')return;const r=pending.remote;try{change(s=>mergeRemoteCollection(s,r));setRevision(r.revision);setPending(null);setInfo('サーバーのデータを端末へ統合しました。サーバーは変更していません。')}catch{setError('統合できませんでした。データ件数を確認してください。')}}
 function preparePush(){if(revision===null)return;try{activeConnection();setPending({mode:'push',collection:snapshot.collection,revision});setError('');setInfo('')}catch(e){setError((e as Error).message)}}
 async function confirmPush(){if(pending?.mode!=='push')return;const saved=pending;await run(async()=>{const r=await putCollection(activeConnection(),saved.collection,saved.revision,privateFetch);setRevision(r.revision);setPending(null);setInfo('端末のコレクションをサーバーへ保存しました。（更新版 '+r.revision+'）')})}
 async function remember(){await run(async()=>{await saveConnection(connection(base,token));setRemembered(true);setInfo('接続情報をこの端末の安全なストレージへ保存しました。')})}
 async function forget(){await run(async()=>{if(canSave)await removeConnection();setBase('');setToken('');reset();setInfo('接続設定を消去しました。作品・視聴データは残っています。')})}
 async function beginGoogle(){await run(async()=>{const root=authBase(base);setBase(root);assignPair(await startPair(root,privateFetch));setInfo('コードを確認してGoogleログインを開いてください。')})}
 async function openGoogle(){if(!pair||isExpired(pair.expiresAt))return;await run(async()=>{const url=validateAuthorizationURL(pair.authorizationUrl,pair.deviceCode,pair.verificationCode,base);setBrowserOpened(true);try{await Linking.openURL(url)}catch{setBrowserOpened(false);throw Error('Googleログインを開けませんでした')}setInfo('システムブラウザの認証完了後、この画面に戻ってください。')})}
 async function copyCode(){if(pair)try{await Clipboard.setStringAsync(pair.verificationCode);setInfo('確認コードをコピーしました。')}catch{setError('確認コードをコピーできませんでした')}}
 const checkPair=useCallback(async(current:Pairing)=>{
  if(checkingRef.current||busyRef.current||pairRef.current!==current||!mounted.current||Date.now()<nextPollAt.current)return;
  nextPollAt.current=Date.now()+current.pollIntervalSeconds*1000;checkingRef.current=true;setChecking(true);setError('');
  try{
   const result=await pollPair(base,current,privateFetch);
   if(!mounted.current||pairRef.current!==current){if(result.status==='authorized')await revokeSession(result.session,privateFetch).catch(()=>{});return}
   if(result.status==='pending'){if(isExpired(current.expiresAt))throw new PairExpired();setInfo('Google側の認証と確認コードの入力が完了するのを待っています。');return}
   pairRef.current=null;setPair(null);setBrowserOpened(false);
   if(result.status==='denied'){setInfo('Googleログインが拒否・キャンセルされました。');return}
   const owner=result.session;sessionRef.current=owner;setSession(owner);setBase(owner.base);setToken('');setRevision(null);setPending(null);
   let stored=false;try{stored=await writeSession(owner)}catch{/* keep active in memory */}
   if(!mounted.current)return;
   try{const r=await getCatalog(owner,privateFetch);if(mounted.current){change(s=>mergeCatalog(s,r.works));setInfo('Googleログイン完了。作品 '+r.works.length+'件を取り込みました。'+(!stored?'（接続情報は画面内のみ保持）':''))}}
   catch{if(mounted.current)setInfo('Googleログインは完了しました。作品の取得は失敗したため、作品を取得ボタンで再試行できます。')}
  }catch(e){if(mounted.current){if(e instanceof PairExpired){pairRef.current=null;setPair(null)}setBrowserOpened(false);setError(e instanceof Error?e.message:'認証結果を確認できませんでした')}}finally{checkingRef.current=false;if(mounted.current)setChecking(false)}
 },[base,change]);
 useEffect(()=>{if(!pair)return;const timer=setTimeout(()=>{if(pairRef.current===pair&&!checkingRef.current){pairRef.current=null;setPair(null);setBrowserOpened(false);setError('認証コードの有効期限が切れました。Googleログインをやり直してください。')}},Math.max(0,Date.parse(pair.expiresAt)-Date.now()));return()=>clearTimeout(timer)},[pair]);
 useEffect(()=>{
  if(!pair||!browserOpened||!appActive)return;
  const timer=setInterval(()=>void checkPair(pair),pair.pollIntervalSeconds*1000);
  return()=>clearInterval(timer)
 },[pair,browserOpened,appActive,checkPair]);
 async function logout(){if(!session)return;await run(async()=>{await revokeSession(session,privateFetch);assignSession(null);setToken('');reset();try{await clearSession()}catch{setError('サーバーでログアウトしましたが、端末の保存情報を削除できませんでした。');return}setInfo('Googleログインを解除しました。端末内の作品・視聴データは残っています。')})}
 function switchMode(next:'google'|'legacy'){if(busy||checking||session||initializing||next===mode)return;assignPair(null);setMode(next);reset()}
 function editBase(s:string){if(busy||checking||session||pair||initializing)return;if(s!==base){setBase(s);setToken('');reset()}}
 return <Section><Label>プライベートAPI（任意）</Label><Body muted>通常は端末内だけで利用できます。Googleで認証するか、所有者専用APIトークンで接続してください。認証情報はバックアップや作品URLに含めません。</Body>
  {session||pair?<Body muted>接続先：{base}</Body>:<Field value={base} onChangeText={editBase} placeholder="HTTPS API URL"/>}
  {!session&&<View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><Button label="Googleログイン" primary={mode==='google'} onPress={()=>switchMode('google')} disabled={busy||checking}/><Button label="トークンで接続" primary={mode==='legacy'} onPress={()=>switchMode('legacy')} disabled={busy||checking}/></View>}
  {mode==='google'&&<>{session?<><Body>Googleで認証済み · 24時間セッション</Body><Body muted>有効期限：{new Date(session.expiresAt).toLocaleString('ja-JP')}</Body><Button label="ログアウト" onPress={()=>void logout()} disabled={busy||checking}/></>:pair?<><Label>ブラウザで入力する確認コード</Label><View style={{backgroundColor:p.surface2,borderRadius:12,padding:16,alignItems:'center',gap:4}}><Text selectable style={{color:p.text,fontSize:27,fontWeight:'800',letterSpacing:3}}>{pair.verificationCode}</Text><Body muted>このコードはGoogle認証後の確認ページへ入力してください。</Body></View>
  <Button label="確認コードをコピー" onPress={()=>void copyCode()} disabled={busy||checking}/>
  <Button primary label="Googleログインを開く" onPress={()=>void openGoogle()} disabled={busy||checking}/>
  <Button label={checking?'認証結果を確認中…':'認証結果を確認'} onPress={()=>void checkPair(pair)} disabled={busy||checking}/>
  <Button label="キャンセル" onPress={()=>{assignPair(null);setError('');setInfo('ログインを中止しました。')}} disabled={busy||checking}/>
  </>:<Button primary label="Googleでログイン" onPress={()=>void beginGoogle()} disabled={!ready||!base}/>}</>}
  {mode==='legacy'&&<><TextInput value={token} onChangeText={s=>{if(!busy){setToken(s);reset()}}} editable={!busy} placeholder="プライベートトークン" placeholderTextColor={p.sub} secureTextEntry autoCorrect={false} autoCapitalize="none" textContentType="none" style={{minHeight:48,borderRadius:14,padding:14,backgroundColor:p.surface2,color:p.text,fontSize:16}} accessibilityLabel="プライベートトークン"/>
  <Body muted>{remembered?'接続設定を端末に保存済み':canSave?'接続設定は未保存です（任意で端末の安全なストレージへ保存）':'接続設定はこの画面を開いている間のみ保持します'}</Body>
  <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{canSave&&<Button label="接続設定を保存" onPress={()=>void remember()} disabled={busy||!base||!token}/>}<Button label="接続設定を消去" onPress={()=>void forget()} disabled={busy}/></View></>}
  {hasConnection&&<><Button primary label={busy?'通信中…':'作品を取得（読み取り専用）'} onPress={()=>void catalog()} disabled={!ready}/>
  <Button label="コレクションを取得・確認" onPress={()=>void pull()} disabled={!ready}/>
  <Button label="端末のコレクションを送信・確認" onPress={preparePush} disabled={!ready||revision===null||!!pending}/>
  <Body muted>{revision===null?'送信はサーバーのコレクションを取得・統合した後に利用できます。':'サーバー確認済み更新版: '+revision}</Body></>}
  {pending?.mode==='pull'&&<><Label>端末へ統合する内容</Label><Body>サーバー: {counts(pending.remote.collection)}。既存データと統合し、同じ作品の通知希望はサーバーの設定を優先します。</Body><Button primary label="確認して端末へ統合" disabled={!ready} onPress={confirmPull}/><Button label="キャンセル" onPress={()=>setPending(null)} disabled={busy}/></>}
  {pending?.mode==='push'&&<><Label>サーバーへ送信する内容</Label><Body>{counts(pending.collection)}。視聴履歴・カテゴリ・お気に入り・通知希望をサーバーに保存します。リビジョンが変わっていた場合は送信を拒否し、上書きしません。</Body><Button primary label="確認してサーバーに送信" disabled={!ready} onPress={()=>void confirmPush()}/><Button label="キャンセル" onPress={()=>setPending(null)} disabled={busy}/></>}
  {!!error&&<Text style={{color:p.danger,fontSize:14}}>{error}</Text>}{!!info&&<Text style={{color:p.green,fontSize:14}}>{info}</Text>}
 </Section>
}
