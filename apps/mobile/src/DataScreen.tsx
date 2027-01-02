import {phone,Bar} from './phone';
import React,{useState} from 'react';
import {View,Text,ScrollView,Alert,Pressable,Switch} from 'react-native';
import {router} from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import {File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {useStore} from './store';
import SyncPanel from './SyncPanel';
import {PublicSheetPanel} from './PublicSheetPanel';
import {NotificationSettings} from './NotificationSettings';
import {Icon} from './Icon';
import {MenuRow} from './catalog-ui';
import {Page,Button,Section,Body,Field,Label,Pill,openURL,usePalette} from './ui';
import {parseBackup,parseActions,parseHistoryInput,mergeBackup,mergeHistory,applyActions,providers,type Provider,type Action,type Snapshot,type HistoryEntry} from './model';
type Pending={type:'backup';value:Snapshot;label:string}|{type:'history';value:HistoryEntry[];label:string}|{type:'ai';value:Action[];label:string};
export type SettingsPanel='menu'|'sync'|'backup'|'import'|'notifications'|'private';
export function DataScreen({panel='menu',initialMode='backup'}:{panel?:SettingsPanel;initialMode?:'backup'|'history'|'ai'}){
 const {fullSnapshot:snapshot,change,loaded,storageError,preferBroadcast,setEdition,hideNsfw,savingFilter,filterError,setFilter}=useStore(),p=usePalette();
 const setPanel=(next:Exclude<SettingsPanel,'menu'>)=>router.push({pathname:'/settings/[panel]',params:{panel:next}});
 const [mode,setMode]=useState<'backup'|'history'|'ai'>(initialMode),[provider,setProvider]=useState<Provider>('DMM TV'),[input,setInput]=useState(''),[pending,setPending]=useState<Pending|null>(null),[error,setError]=useState(''),[info,setInfo]=useState('');
 function edit(v:string){setInput(v);setPending(null);setError('');setInfo('')}
 function select(m:typeof mode){setMode(m);setPending(null);setError('');setInfo('')}
 async function pick(){try{const r=await DocumentPicker.getDocumentAsync({type:['application/json','text/plain'],copyToCacheDirectory:true});if(r.canceled)return;const a=r.assets[0];if(a.size!=null&&a.size>1_000_000)throw Error('1MB以内のファイルを選択してください');if(a.file){edit(await a.file.text());return}const f=new File(a.uri);if(f.size>1_000_000)throw Error('ファイルが大きすぎます');edit(await f.text())}catch(e){setError((e as Error).message)}}
 async function paste(){try{edit(await Clipboard.getStringAsync())}catch{setError('クリップボードを読み込めませんでした')}}
 async function copy(){try{await Clipboard.setStringAsync(JSON.stringify(snapshot,null,2));setInfo('バックアップをコピーしました。視聴履歴などの個人データを含みます。')}catch{setError('コピーできませんでした')}}
 async function save(){try{if(!await Sharing.isAvailableAsync()){await copy();return}const f=new File(Paths.cache,'anichan-backup-'+Date.now()+'.json');try{f.create();f.write(JSON.stringify(snapshot,null,2));await Sharing.shareAsync(f.uri,{mimeType:'application/json',dialogTitle:'アニちゃんのバックアップ'})}finally{if(f.exists)f.delete()}}catch(e){setError((e as Error).message)}}
 function review(){setError('');setInfo('');setPending(null);try{
  if(mode==='backup'){const value=parseBackup(input);mergeBackup(snapshot,value);setPending({type:'backup',value,label:'作品 '+value.works.length+'件 · お気に入り '+value.collection.favorites.length+'件 · カテゴリ '+value.collection.categories.length+'件 · 視聴履歴 '+value.collection.history.length+'件を既存データと統合します。'})}
  if(mode==='history'){const value=parseHistoryInput(input,provider);mergeHistory(snapshot.collection.history,value);setPending({type:'history',value,label:value.length+'件の視聴履歴を統合します。\n'+value.slice(0,8).map(h=>h.title+'（'+h.provider+'）').join('\n')+(value.length>8?'\nほか '+(value.length-8)+'件':'')})}
  if(mode==='ai'){const value=parseActions(input,snapshot.works);applyActions(snapshot.collection,value);setPending({type:'ai',value,label:value.map(a=>{const w=snapshot.works.find(w=>w.key===a.id)!;return w.title+'：'+(a.op==='favorite'?(a.value?'お気に入りに追加':'お気に入りから除外'):'カテゴリ「'+a.category+'」に追加')}).join('\n')})}
 }catch(e){setError((e as Error).message)}}
 function apply(){if(!pending)return;const selected=pending;try{change(s=>selected.type==='backup'?mergeBackup(s,selected.value):{...s,collection:selected.type==='history'?{...s.collection,history:mergeHistory(s.collection.history,selected.value)}:applyActions(s.collection,selected.value)});setPending(null);setInput('');setInfo('確認した変更を適用しました。端末内に保存されます。')}catch(e){setError((e as Error).message)}}
 return <Page>{phone?<Bar title={{menu:'設定',sync:'作品一覧の更新',private:'プライベートAPI',backup:'バックアップ',import:'データ取り込み',notifications:'通知'}[panel]}/>:<View style={{paddingHorizontal:16,paddingVertical:6,alignItems:'flex-start'}}><Pressable accessibilityRole="button" accessibilityLabel="戻る" hitSlop={8} style={{width:36,height:36,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:p.surface2}} onPress={()=>{router.back()}}><Icon name="back" color={p.text} size={23}/></Pressable></View>}<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:phone?16:20,paddingBottom:40,gap:15,maxWidth:850,width:'100%',alignSelf:'center'}}>{!phone&&<Text style={{fontWeight:'800',fontSize:25,color:p.text}}>{{menu:'設定',sync:'作品一覧の更新',private:'プライベートAPI',backup:'バックアップ',import:'データ取り込み',notifications:'通知'}[panel]}</Text>}{!phone&&panel==='menu'&&<Body muted>作品とコレクションの設定</Body>}{!!storageError&&<Text style={{color:p.danger}}>{storageError}</Text>}
 <>{panel==='menu'&&<View style={{gap:18}}><View>
  <Label>作品の表示</Label>
  <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:15,borderBottomColor:p.line,borderBottomWidth:0.5}}>
   <View style={{flex:1,gap:5}}>
    <Text style={{color:p.text,fontSize:15,fontWeight:'500'}}>NSFWタグの作品を非表示</Text>
    <Text style={{color:p.sub,fontSize:12,lineHeight:18}}>この端末で、ジャンル・タグ・カテゴリに「NSFW」がある作品を一覧や履歴から隠し、通知も停止します。登録内容は残ります。</Text>
   </View>
   <Switch accessibilityLabel="NSFWタグの作品を非表示" value={hideNsfw} disabled={savingFilter} onValueChange={setFilter} trackColor={{true:'#007AFF'}}/>
  </View>
  {phone&&<View style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:15,borderBottomColor:p.line,borderBottomWidth:0.5}}>
   <View style={{flex:1,gap:5}}>
    <Text style={{color:p.text,fontSize:15,fontWeight:'500'}}>通常版を優先</Text>
    <Text style={{color:p.sub,fontSize:12,lineHeight:18}}>オンエア版・健全版などを先に表示します。オフにすると別版を優先します。版の記載がある作品は詳細画面でも切り替えられます。NSFWの非表示設定が優先されます。</Text>
   </View>
   <Switch accessibilityLabel="通常版を優先" value={preferBroadcast} disabled={savingFilter} onValueChange={setEdition} trackColor={{true:'#007AFF'}}/>
  </View>}
  {!!filterError&&<Text accessibilityRole="alert" style={{color:p.danger}}>{filterError}</Text>}
 </View>
 <View><Label>一般</Label><MenuRow title="通知" detail="配信予定・端末内通知" onPress={()=>setPanel('notifications')}/></View><View><Label>同期設定</Label><MenuRow title="作品一覧の更新" detail="公開Googleスプレッドシート" onPress={()=>setPanel('sync')}/><MenuRow title="プライベートAPI（任意）" detail="端末間のコレクション共有" onPress={()=>setPanel('private')}/></View><View><Label>データ</Label><MenuRow title="バックアップ" detail="JSONを保存・コピー" onPress={()=>setPanel('backup')}/><MenuRow title="データ取り込み" detail="バックアップ・視聴履歴・AI操作" onPress={()=>setPanel('import')}/></View></View>}{panel==='notifications'&&<NotificationSettings/>}{panel==='sync'&&<PublicSheetPanel/>}{panel==='private'&&<SyncPanel/>}{panel==='backup'&&<Section><Label>バックアップ</Label><Body muted>作品 / お気に入り / 分類 / 視聴履歴 / 通知希望をJSONで出力します。</Body><Button primary label="JSONファイルを共有・保存" onPress={()=>void save()}/><Button label="JSONをコピー" onPress={()=>void copy()}/>{!!error&&<Text style={{color:p.danger}}>{error}</Text>}{!!info&&<Text style={{color:p.green}}>{info}</Text>}</Section>}{panel==='import'&&
 <Section><Label>取り込み形式</Label><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><Pill label="バックアップ" selected={mode==='backup'} onPress={()=>select('backup')}/><Pill label="視聴履歴" selected={mode==='history'} onPress={()=>select('history')}/><Pill label="AI操作" selected={mode==='ai'} onPress={()=>select('ai')}/></View>
 {mode==='history'&&<><Body muted>配信サービスから利用者本人が取得した履歴を、1作品1行のテキストまたはJSONで貼り付けます。ログイン情報やCookieは入力しないでください。</Body><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{providers.map(v=><Pill key={v} label={v==='manual'?'手動':v} selected={provider===v} onPress={()=>{setProvider(v);setPending(null)}}/>)}</View><Button label="DMM TV公式の視聴履歴案内" onPress={()=>void openURL('https://support.dmm.com/dmm-tv/article/47605')}/><Button label="ABEMA公式の視聴履歴案内" onPress={()=>void openURL('https://help.abema.tv/hc/ja/articles/360020600092')}/></>}
 {mode==='ai'&&<Body muted>AIが生成した version:1 / actions のJSONのみ。対応操作は favorite と category です。適用前に全操作を確認できます。</Body>}
 {mode==='backup'&&<Body muted>アニちゃんのversion:1バックアップ、または作品一覧を含むJSONを読み込み、既存データと統合します。</Body>}
 <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button label="ファイルを選ぶ" onPress={()=>void pick()}/></View><View style={{flex:1}}><Button label="貼り付け" onPress={()=>void paste()}/></View></View>
 <Field multiline value={input} onChangeText={edit} placeholder={mode==='history'?'作品タイトルを1行に1件、または履歴JSON':mode==='ai'?'{"version":1,"actions":[...]}':'{"version":1,"collection":{...},"works":[...]}'}/>
 <Button primary label="変更内容を確認" disabled={!input.trim()||!loaded||!!storageError} onPress={review}/>{pending&&<><Label>適用予定</Label><Body>{pending.label}</Body><Button primary label="確認して適用" onPress={apply}/><Button label="キャンセル" onPress={()=>setPending(null)}/></>}{!!error&&<Text style={{color:p.danger,fontSize:14}}>{error}</Text>}{!!info&&<Text style={{color:p.green,fontSize:14}}>{info}</Text>}</Section>}</></ScrollView></Page>
}
