import React,{useState,useMemo} from 'react';
import {View,Text} from 'react-native';
import {Page,Header,WorkList,Pills,usePalette,Label,Body} from '../../src/ui';
import {useStore} from '../../src/store';
export default function Home(){
 const {snapshot,storageError}=useStore(),[season,setSeason]=useState(''),p=usePalette();
 const seasons=useMemo(()=>['',...new Set(snapshot.works.map(w=>w.season).filter(Boolean))], [snapshot.works]);
 const list=useMemo(()=>snapshot.works.filter(w=>!season||w.season===season),[snapshot.works,season]);
 return <Page><Header title="アニちゃん" subtitle="あなたのアニメの相棒"/><View style={{marginBottom:12}}><Pills values={seasons} value={season} onChange={setSeason}/></View><WorkList works={list} favorites={snapshot.collection.favorites} head={<View style={{gap:8,marginBottom:4}}>{storageError&&<Text style={{color:p.danger,fontSize:13}}>{storageError}</Text>}<Label>{season?season+'アニメ':'作品一覧'} · {list.length}件</Label><Body muted>初期表示は公開デモ作品です。実際の作品はマイリストのデータ管理から取り込めます。</Body></View>}/></Page>
}
