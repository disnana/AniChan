import React,{useState,useMemo} from 'react';
import {View,Text,ScrollView,Pressable} from 'react-native';
import {router} from 'expo-router';
import {Page,Header,WorkList,usePalette,Empty} from '../../src/ui';
import {CategoryTabs,Highlights,Shelf,SectionHeading} from '../../src/catalog-ui';
import {useStore} from '../../src/store';
import {type Work} from '../../src/model';
const seasonLabels:Record<string,string>={'冬':'冬アニメ','春':'春アニメ','夏':'夏アニメ','秋':'秋アニメ'};
export default function Home(){
 const {snapshot,storageError}=useStore(),[season,setSeason]=useState(''),[expanded,setExpanded]=useState<{title:string;works:Work[]}|null>(null),p=usePalette();
 const seasons=useMemo(()=>[{id:'',label:'すべて'},...new Set(snapshot.works.map(w=>w.season).filter(Boolean))].map(s=>typeof s==='string'?{id:s,label:seasonLabels[s]||s}:s),[snapshot.works]);
 const list=useMemo(()=>snapshot.works.filter(w=>!season||w.season===season),[snapshot.works,season]);
 const dmm=list.filter(w=>!!w.link&&w.status.includes('見放題')),future=list.filter(w=>!w.status||w.status==='未発表'||!w.air),favorite=list.filter(w=>snapshot.collection.favorites.includes(w.key));
 const highlights=list.filter(w=>!!w.pv);
 function show(title:string,works:Work[]){setExpanded({title,works})}
 return <Page>
  <Header title={expanded?.title||'アニちゃん'} action={expanded?<Pressable accessibilityRole="button" onPress={()=>setExpanded(null)} hitSlop={12}><Text style={{color:p.accent,fontSize:14,fontWeight:'700'}}>戻る</Text></Pressable>:<Pressable accessibilityRole="button" onPress={()=>router.push('/data')} hitSlop={12}><Text style={{color:p.sub,fontSize:14,fontWeight:'600'}}>設定</Text></Pressable>}/>
  {!expanded&&<CategoryTabs values={seasons} value={season} onChange={v=>{setSeason(v);setExpanded(null)}}/>}
  {expanded?<WorkList variant="compact" works={expanded.works} favorites={snapshot.collection.favorites}/>:<ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={{paddingTop:17,paddingBottom:30}} showsVerticalScrollIndicator={false}>
   {!!storageError&&<Text style={{color:p.danger,fontSize:13,marginHorizontal:16,marginBottom:12}}>{storageError}</Text>}
   {highlights.length>0&&<><SectionHeading title="公式PV"/><Highlights works={highlights}/></>}
   <Shelf title="放送・配信予定" works={list} favorites={snapshot.collection.favorites} action={()=>show('放送・配信予定',list)}/>
   <Shelf title="DMM TV 見放題・予定" works={dmm} favorites={snapshot.collection.favorites} action={()=>show('DMM TV 見放題・予定',dmm)}/>
   <Shelf title="お気に入り" works={favorite} favorites={snapshot.collection.favorites} action={()=>show('お気に入り',favorite)}/>
   <Shelf title="続報待ち・配信未発表" works={future} favorites={snapshot.collection.favorites} action={()=>show('続報待ち・配信未発表',future)}/>
   {!list.length&&<Empty title="作品がありません" subtitle="別の時期の作品を確認できます。"/>}
  </ScrollView>}
 </Page>
}
