import {phone} from '../../src/phone';
import {Highlights,PhoneHeader} from '../../src/PhoneHome';
import React,{useState,useMemo} from 'react';
import {View,Text,ScrollView,Pressable,RefreshControl} from 'react-native';
import {router} from 'expo-router';
import {Page,Header,WorkList,usePalette,Empty} from '../../src/ui';
import {CategoryTabs,Featured,Shelf} from '../../src/catalog-ui';
import {Icon} from '../../src/Icon';
import {useStore} from '../../src/store';
import {usePublicSheet} from '../../src/PublicSheetPanel';
import {type Work} from '../../src/model';
const seasonLabels:Record<string,string>={'冬':'冬アニメ','春':'春アニメ','夏':'夏アニメ','秋':'秋アニメ'};
export default function Home(){
 const {snapshot,storageError}=useStore(),[season,setSeason]=useState(''),p=usePalette();
 const feed=usePublicSheet();
 const seasons=useMemo(()=>[{id:'',label:phone?'トップ':'すべて'},...new Set(snapshot.works.map(w=>w.season).filter(Boolean))].map(s=>typeof s==='string'?{id:s,label:seasonLabels[s]||s}:s),[snapshot.works]);
 const list=useMemo(()=>snapshot.works.filter(w=>!season||w.season===season),[snapshot.works,season]);
 const featured=list.find(w=>!!w.image)||list.find(w=>!!w.pv);
 const groups=useMemo(()=>{
  const remaining=phone?list:list.filter(w=>w.key!==featured?.key);
  // Small catalogs get a single shelf, not a series of repeated thumbnails.
  if(remaining.length<8)return [{title:phone?'すべての作品':'放送・配信予定',works:remaining,id:phone?'all':'upcoming'}];
  const dmm=remaining.filter(w=>!!w.link&&w.status.includes('見放題')),dmmKeys=new Set(dmm.map(w=>w.key));
  const upcoming=remaining.filter(w=>!dmmKeys.has(w.key));
  return [{title:'DMM TVで見放題・予定',works:dmm,id:'dmm'},{title:'放送・配信予定',works:upcoming,id:'upcoming'}];
 },[list,featured]);
 function show(filter:string){router.push({pathname:'/works/[filter]',params:{filter,season}})}
 return <Page>
  {phone?<PhoneHeader/>:<Header title="アニちゃん" action={<View style={{flexDirection:'row',alignItems:'center',gap:17}}><Pressable accessibilityRole="button" accessibilityLabel="作品検索" onPress={()=>router.navigate('/search')} hitSlop={10}><Icon name="search" color={p.text} size={23}/></Pressable><Pressable accessibilityRole="button" onPress={()=>router.push('/data')} hitSlop={10}><Text style={{color:p.sub,fontSize:14,fontWeight:'600'}}>設定</Text></Pressable></View>}/>}
  <CategoryTabs values={seasons} value={season} onChange={setSeason}/>
  <ScrollView key={phone?season:undefined} style={{flex:1,minHeight:0}} contentContainerStyle={{paddingTop:12,paddingBottom:phone?110:30,flexGrow:list.length?0:1}} showsVerticalScrollIndicator={false} refreshControl={feed.config?<RefreshControl refreshing={feed.busy} onRefresh={()=>void feed.refresh()} tintColor={p.accent}/>:undefined}>
   {!!feed.error&&!!feed.config&&!feed.config.lastSuccess&&<Text style={{color:p.sub,fontSize:12,marginHorizontal:16,marginBottom:10}}>最新作品情報を取得できませんでした。下へ引いて再試行できます。</Text>}
   {!!storageError&&<Text style={{color:p.danger,fontSize:13,marginHorizontal:16,marginBottom:12}}>{storageError}</Text>}
   {phone&&!!list.length&&<Highlights key={season} works={list} season={season} favorites={snapshot.collection.favorites}/>}
   {!phone&&!!featured&&<Featured work={featured} favorite={snapshot.collection.favorites.includes(featured.key)}/>}
   {groups.map(g=><Shelf key={g.title} title={g.title} works={g.works} favorites={snapshot.collection.favorites} action={()=>show(g.id)}/>)}
   {!!list.length&&<Pressable accessibilityRole="button" onPress={()=>show('all')} style={{marginHorizontal:16,paddingVertical:10}}><Text style={{color:p.sub,fontSize:14,fontWeight:'600'}}>すべての作品 ({list.length})　›</Text></Pressable>}
   {!list.length&&<Empty full title="作品がありません" subtitle="別の時期の作品を確認できます。"/>}
  </ScrollView>
 </Page>
}
