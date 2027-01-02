import {phone,Bar} from '../../src/phone';
import React,{useMemo,useState,useEffect} from 'react';
import {View,Text,Pressable,StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {pageWindow} from '../../src/pagination';
import {router,useLocalSearchParams} from 'expo-router';
import {Page,WorkList,Empty,usePalette} from '../../src/ui';
import {Icon} from '../../src/Icon';
import {useStore} from '../../src/store';
import {buildSearchIndex,searchWorks} from '../../src/search-index';
export default function WorksPage(){
 const {filter,season,category,query,genre,platform,fee}=useLocalSearchParams<{filter:string;season?:string;category?:string;query?:string;genre?:string;platform?:string;fee?:string}>(),{snapshot}=useStore(),p=usePalette();
 const c=snapshot.collection,insets=useSafeAreaInsets(),[requestedPage,setRequestedPage]=useState(0);
 const index=useMemo(()=>filter==='search'?buildSearchIndex(snapshot.works):null,[filter,snapshot.works]);
 const works=useMemo(()=>{
  if(filter==='search'&&index)return searchWorks(index,{query,genre,platform,fee,season});
  const list=snapshot.works.filter(w=>!season||w.season===season),featured=list.find(w=>!!w.image)||list.find(w=>!!w.pv);
  if(filter==='favorites')return list.filter(w=>c.favorites.includes(w.key));
  if(filter==='category')return list.filter(w=>(c.assignments[w.key]||[]).includes(category||''));
  if(filter==='dmm')return list.filter(w=>(phone||w.key!==featured?.key)&&!!w.link&&w.status.includes('見放題'));
  if(filter==='upcoming')return list.filter(w=>(phone||w.key!==featured?.key)&&((!phone&&list.length<9)||!(w.link&&w.status.includes('見放題'))));
  return list;
 },[snapshot.works,c,filter,season,category,index,query,genre,platform,fee]);
 const page=pageWindow(works.length,requestedPage),visible=useMemo(()=>works.slice(page.start,page.end),[works,page.start,page.end]);
 useEffect(()=>{setRequestedPage(0)},[filter,season,category,query,genre,platform,fee]);
 useEffect(()=>{if(requestedPage!==page.index)setRequestedPage(page.index)},[requestedPage,page.index]);
 const title=filter==='search'?(query?'検索結果':genre||platform||fee||'すべての作品'):filter==='favorites'?'お気に入り':filter==='category'?(category||'カテゴリ'):filter==='dmm'?'DMM TVで見放題・予定':filter==='upcoming'?'放送・配信予定':'すべての作品';
 return <Page>{phone?<Bar title={title} right={<Text style={{color:p.sub}}>{works.length}件</Text>}/>:<View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:10,gap:10}}><Pressable accessibilityRole="button" accessibilityLabel="戻る" onPress={()=>router.back()} hitSlop={10}><Icon name="back" color={p.text}/></Pressable><Text numberOfLines={1} style={{color:p.text,fontSize:20,fontWeight:'700',flex:1}}>{title}</Text><Text style={{color:p.sub,fontSize:12}}>{works.length}件</Text></View>}{filter==='search'&&!!(query||genre||platform||fee)&&<View style={{paddingHorizontal:16,paddingBottom:8,flexDirection:'row',gap:6,flexWrap:'wrap'}}>{[query,genre,platform,fee].filter(Boolean).map((v,i)=><Text key={i} style={{fontSize:12,color:p.sub,paddingVertical:5,paddingHorizontal:8,borderRadius:7,backgroundColor:p.surface2}}>{v}</Text>)}</View>}<WorkList key={JSON.stringify([filter,season,category,query,genre,platform,fee,page.index])} variant="compact" works={visible} favorites={c.favorites} empty={<Empty full icon={filter==='search'?'search':'library'} title={filter==='search'?'作品が見つかりません':'作品がありません'} subtitle={filter==='search'?'検索画面に戻って条件を変更できます。':category==='気になる'?'作品を長押しして「気になる」に保存できます。':'作品詳細から追加できます。'}/>}/>
 {page.pages>0&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,paddingTop:8,paddingBottom:Math.max(8,insets.bottom),borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:p.line,backgroundColor:p.surface}}>
  <Pressable accessibilityRole="button" accessibilityLabel="前のページ" accessibilityState={{disabled:!page.previous}} disabled={!page.previous} onPress={()=>setRequestedPage(page.index-1)} style={{minHeight:44,minWidth:76,justifyContent:'center',alignItems:'center',borderRadius:10,opacity:page.previous?1:.4,backgroundColor:p.surface2}}><Text style={{color:p.text,fontSize:14,fontWeight:'600'}}>‹ 前へ</Text></Pressable>
  <View accessibilityLiveRegion="polite" style={{alignItems:'center',gap:3}}><Text style={{color:p.text,fontSize:15,fontWeight:'700'}}>{page.index+1} / {page.pages}</Text><Text style={{color:p.sub,fontSize:11}}>{page.start+1}〜{page.end}件目</Text></View>
  <Pressable accessibilityRole="button" accessibilityLabel="次のページ" accessibilityState={{disabled:!page.next}} disabled={!page.next} onPress={()=>setRequestedPage(page.index+1)} style={{minHeight:44,minWidth:76,justifyContent:'center',alignItems:'center',borderRadius:10,opacity:page.next?1:.4,backgroundColor:p.surface2}}><Text style={{color:p.text,fontSize:14,fontWeight:'600'}}>次へ ›</Text></Pressable>
 </View>}
 </Page>
}
