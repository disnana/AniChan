import {phone} from './phone';
import React,{createContext,useContext,useEffect,useState,useRef,useCallback} from 'react';
import {readLocal,writeLocal} from './storage';
import demo from '../../../shared/catalog.json';
import {initialSnapshot,parseBackup,mergeBackup,type Snapshot,type Work,type Collection} from './model';
import {groupEditions} from './editions';
import {splitCatalog} from './visibility';
const EDITION_KEY='anichan.preferBroadcast.v1';
const VISIBILITY_KEY='anichan.hideNsfw.v1';
const KEY='anichan.collection.v1';
const defaultState=initialSnapshot(demo as Work[]);
type Store={preferBroadcast:boolean;setEdition:(value:boolean)=>Promise<void>;hidden:Work[];snapshot:Snapshot;fullSnapshot:Snapshot;hideNsfw:boolean;savingFilter:boolean;filterError:string;setFilter:(value:boolean)=>Promise<void>;loaded:boolean;storageError:string;change:(fn:(s:Snapshot)=>Snapshot)=>void;collection:(fn:(c:Collection)=>Collection)=>void};
const Context=createContext<Store|null>(null);
const read=()=>readLocal(KEY);
const write=(value:string)=>writeLocal(KEY,value);
export function StoreProvider({children}:{children:React.ReactNode}){
  const [snapshot,setSnapshot]=useState(defaultState),[loaded,setLoaded]=useState(false),[storageError,setStorageError]=useState('');
  const [preferBroadcast,setPreferBroadcast]=useState(true);
  const [hideNsfw,setHideNsfw]=useState<boolean|null>(null);
  const [savingFilter,setSavingFilter]=useState(false);
  const [filterError,setFilterError]=useState('');
  useEffect(()=>{
    let active=true;
    Promise.all([readLocal(VISIBILITY_KEY),readLocal(EDITION_KEY)]).then(([value,edition])=>{
      if(!active)return;
      setPreferBroadcast(edition!=='0');
      setHideNsfw(value==='1');
    }).catch(()=>{
      if(!active)return;
      setHideNsfw(true);
      setFilterError('表示設定を読み込めなかったため、NSFW作品を非表示にしています。');
    });
    return ()=>{active=false};
  },[]);
  const savePreference=useCallback(async(key:string,value:boolean)=>{
    setSavingFilter(true);
    try{
      await writeLocal(key,value?'1':'0');
      if(key===EDITION_KEY)setPreferBroadcast(value);
      else setHideNsfw(value);
      setFilterError('');
    }catch{
      setFilterError('表示設定を保存できませんでした。もう一度お試しください。');
    }finally{setSavingFilter(false)}
  },[]);
  const {visible,hidden}=React.useMemo(()=>splitCatalog(phone?groupEditions(snapshot):snapshot,hideNsfw!==false,phone),[snapshot,hideNsfw]);
  const latest=useRef(snapshot), queue=useRef(Promise.resolve());
  useEffect(()=>{let active=true;read().then(raw=>{
    if(!active)return;
    if(raw){const stored=parseBackup(raw);const merged=mergeBackup(defaultState,stored);latest.current=merged;setSnapshot(merged);}
  }).catch(()=>{if(active)setStorageError('保存データを読み込めませんでした。元データを上書きしないでください。');}).finally(()=>{if(active)setLoaded(true)});return()=>{active=false}},[]);
  const change=useCallback((fn:(s:Snapshot)=>Snapshot)=>{
    if(!loaded||storageError)throw Error('端末保存の準備ができていません');
    const next=fn(latest.current);if(next===latest.current)return;latest.current=next;setSnapshot(next);
    const data=JSON.stringify(next);
    queue.current=queue.current.catch(()=>{}).then(()=>write(data)).catch(()=>{setStorageError('端末への保存に失敗しました。バックアップをコピーしてください。');});
  },[loaded,storageError]);
  const collection=useCallback((fn:(c:Collection)=>Collection)=>change(s=>({...s,collection:fn(phone?groupEditions(s).collection:s.collection)})),[change]);
  if(hideNsfw===null)return null;
  return <Context.Provider value={{preferBroadcast,setEdition:value=>savePreference(EDITION_KEY,value),hidden,snapshot:visible,fullSnapshot:snapshot,hideNsfw,savingFilter,filterError,setFilter:value=>savePreference(VISIBILITY_KEY,value),loaded,storageError,change,collection}}>{children}</Context.Provider>;
}
export function useStore(){const store=useContext(Context);if(!store)throw Error('Store unavailable');return store}
