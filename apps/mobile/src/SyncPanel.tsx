import React,{useEffect,useState} from 'react';
import {View,Text,TextInput} from 'react-native';
import {useStore} from './store';
import {Body,Button,Field,Label,Section,usePalette} from './ui';
import {connection,getCatalog,getCollection,putCollection,mergeCatalog,mergeRemoteCollection,Conflict,type RemoteCollection} from './sync';
import {getConnection,saveConnection,removeConnection,canSaveConnection} from './credentials';
import type {Collection} from './model';
import {privateFetch} from './network';

type Pending={mode:'pull';remote:RemoteCollection}|{mode:'push';collection:Collection;revision:number};
function counts(c:Collection){return 'お気に入り '+c.favorites.length+'件／カテゴリ '+c.categories.length+'件／視聴履歴 '+c.history.length+'件'}
export default function SyncPanel(){
  const p=usePalette(),{snapshot,change,loaded,storageError}=useStore();
  const [base,setBase]=useState(''),[token,setToken]=useState(''),[canSave,setCanSave]=useState(false),[remembered,setRemembered]=useState(false);
  const [busy,setBusy]=useState(false),[revision,setRevision]=useState<number|null>(null),[pending,setPending]=useState<Pending|null>(null),[info,setInfo]=useState(''),[error,setError]=useState('');
  useEffect(()=>{let active=true;(async()=>{try{const able=await canSaveConnection();const saved=able?await getConnection():null;if(!active)return;setCanSave(able);if(saved){const c=connection(saved.base,saved.token);setBase(c.base);setToken(c.token);setRemembered(true)}}catch{if(active)setError('接続設定を読み込めませんでした')}})();return()=>{active=false}},[]);
  const ready=loaded&&!storageError&&!busy;
  function reset(){setRevision(null);setPending(null);setInfo('');setError('');setRemembered(false)}
  async function run(fn:()=>Promise<void>){if(busy)return;setBusy(true);setError('');setInfo('');try{await fn()}catch(e){if(e instanceof Conflict){setRevision(null);setPending(null)}setError(e instanceof Error?e.message:'操作に失敗しました')}finally{setBusy(false)}}
  async function catalog(){await run(async()=>{const r=await getCatalog(connection(base,token),privateFetch);change(s=>mergeCatalog(s,r.works));setInfo('作品 '+r.works.length+'件を取り込みました。視聴データは変更していません。')})}
  async function pull(){await run(async()=>{setPending(null);setRevision(null);const r=await getCollection(connection(base,token),privateFetch);mergeRemoteCollection(snapshot,r);setPending({mode:'pull',remote:r})})}
  function confirmPull(){if(pending?.mode!=='pull')return;const r=pending.remote;try{change(s=>mergeRemoteCollection(s,r));setRevision(r.revision);setPending(null);setInfo('サーバーのデータを端末へ統合しました。サーバーは変更していません。')}catch{setError('統合できませんでした。データ件数を確認してください。')}}
  function preparePush(){if(revision===null)return;try{connection(base,token);setPending({mode:'push',collection:snapshot.collection,revision});setError('');setInfo('')}catch(e){setError((e as Error).message)}}
  async function confirmPush(){if(pending?.mode!=='push')return;const saved=pending;await run(async()=>{const r=await putCollection(connection(base,token),saved.collection,saved.revision,privateFetch);setRevision(r.revision);setPending(null);setInfo('端末のコレクションをサーバーへ保存しました。（更新版 '+r.revision+'）')})}
  async function remember(){await run(async()=>{await saveConnection(connection(base,token));setRemembered(true);setInfo('接続情報をこの端末の安全なストレージへ保存しました。')})}
  async function forget(){await run(async()=>{if(canSave)await removeConnection();setBase('');setToken('');reset();setInfo('接続設定を消去しました。作品・視聴データは残っています。')})}
  return <Section><Label>プライベートAPI（任意）</Label><Body muted>アカウントを作らず、所有者専用HTTPS APIに接続できます。通常は端末内だけで利用可能です。トークンは接続設定にのみ使用し、バックアップや作品URLに含めません。</Body>
    <Field value={base} onChangeText={s=>{if(!busy){setBase(s);reset()}}} placeholder="HTTPS API URL"/>
    <TextInput value={token} onChangeText={s=>{if(!busy){setToken(s);reset()}}} editable={!busy} placeholder="プライベートトークン" placeholderTextColor={p.sub} secureTextEntry autoCorrect={false} autoCapitalize="none" textContentType="none" style={{minHeight:48,borderRadius:14,padding:14,backgroundColor:p.surface2,color:p.text,fontSize:16}} accessibilityLabel="プライベートトークン"/>
    <Body muted>{remembered?'接続設定を端末に保存済み':canSave?'接続設定は未保存です（任意で端末の安全なストレージへ保存）':'接続設定はこの画面を開いている間のみ保持します'}</Body>
    <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{canSave&&<Button label="接続設定を保存" onPress={()=>void remember()} disabled={busy||!base||!token}/>}<Button label="接続設定を消去" onPress={()=>void forget()} disabled={busy}/></View>
    <Button primary label={busy?'通信中…':'作品を取得（読み取り専用）'} onPress={()=>void catalog()} disabled={!ready||!base||!token}/>
    <Button label="コレクションを取得・確認" onPress={()=>void pull()} disabled={!ready||!base||!token}/>
    <Button label="端末のコレクションを送信・確認" onPress={preparePush} disabled={!ready||revision===null||!!pending}/>
    <Body muted>{revision===null?'送信はサーバーのコレクションを取得・統合した後に利用できます。':'サーバー確認済み更新版: '+revision}</Body>
    {pending?.mode==='pull'&&<><Label>端末へ統合する内容</Label><Body>サーバー: {counts(pending.remote.collection)}。既存データと統合し、同じ作品の通知希望はサーバーの設定を優先します。</Body><Button primary label="確認して端末へ統合" disabled={!ready} onPress={confirmPull}/><Button label="キャンセル" onPress={()=>setPending(null)} disabled={busy}/></>}
    {pending?.mode==='push'&&<><Label>サーバーへ送信する内容</Label><Body>{counts(pending.collection)}。視聴履歴・カテゴリ・お気に入り・通知希望をサーバーに保存します。リビジョンが変わっていた場合は送信を拒否し、上書きしません。</Body><Button primary label="確認してサーバーに送信" disabled={!ready} onPress={()=>void confirmPush()}/><Button label="キャンセル" onPress={()=>setPending(null)} disabled={busy}/></>}
    {!!error&&<Text style={{color:p.danger,fontSize:14}}>{error}</Text>}{!!info&&<Text style={{color:p.green,fontSize:14}}>{info}</Text>}
  </Section>
}
