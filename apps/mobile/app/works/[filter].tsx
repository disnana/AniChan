import React,{useMemo} from 'react';
import {View,Text,Pressable} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {Page,WorkList,Empty,usePalette} from '../../src/ui';
import {Icon} from '../../src/Icon';
import {useStore} from '../../src/store';
export default function WorksPage(){
 const {filter,season,category}=useLocalSearchParams<{filter:string;season?:string;category?:string}>(),{snapshot}=useStore(),p=usePalette();
 const c=snapshot.collection;
 const works=useMemo(()=>{
  const list=snapshot.works.filter(w=>!season||w.season===season),featured=list.find(w=>!!w.image)||list.find(w=>!!w.pv);
  if(filter==='favorites')return list.filter(w=>c.favorites.includes(w.key));
  if(filter==='category')return list.filter(w=>(c.assignments[w.key]||[]).includes(category||''));
  if(filter==='dmm')return list.filter(w=>w.key!==featured?.key&&!!w.link&&w.status.includes('見放題'));
  if(filter==='upcoming')return list.filter(w=>w.key!==featured?.key&&(list.length<9||!(w.link&&w.status.includes('見放題'))));
  return list;
 },[snapshot.works,c,filter,season,category]);
 const title=filter==='favorites'?'お気に入り':filter==='category'?(category||'カテゴリ'):filter==='dmm'?'DMM TVで見放題・予定':filter==='upcoming'?'放送・配信予定':'すべての作品';
 return <Page><View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:10,gap:10}}><Pressable accessibilityRole="button" accessibilityLabel="戻る" onPress={()=>router.back()} hitSlop={10}><Icon name="back" color={p.text}/></Pressable><Text numberOfLines={1} style={{color:p.text,fontSize:20,fontWeight:'700',flex:1}}>{title}</Text><Text style={{color:p.sub,fontSize:12}}>{works.length}件</Text></View><WorkList variant="compact" works={works} favorites={c.favorites} empty={<Empty full title="作品がありません" subtitle="作品カードのハートや詳細から追加できます。"/>}/></Page>
}
