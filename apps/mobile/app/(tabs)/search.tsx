import {phone,Back} from '../../src/phone';
import React,{useState,useMemo,useDeferredValue} from 'react';
import {View,Text,TextInput,Pressable,Keyboard,KeyboardAvoidingView,Platform,StyleSheet,ScrollView} from 'react-native';
import {router} from 'expo-router';
import {Page,Pills,WorkList,Empty,usePalette} from '../../src/ui';
import {Icon} from '../../src/Icon';
import {BrowseTiles,Shelf} from '../../src/catalog-ui';
import {useStore} from '../../src/store';
import {buildSearchIndex,searchWorks,genreTags} from '../../src/search-index';
export default function Search(){
 const {snapshot}=useStore(),p=usePalette(),[query,setQuery]=useState(''),[platform,setPlatform]=useState(''),[fee,setFee]=useState(''),[genre,setGenre]=useState(''),[showFilters,setShowFilters]=useState(false);
 const deferredQuery=useDeferredValue(query);
 const index=useMemo(()=>buildSearchIndex(snapshot.works),[snapshot.works]);
 const results=useMemo(()=>searchWorks(index,{query:deferredQuery,platform,fee,genre}),[index,deferredQuery,platform,fee,genre]);
 const active=!!(query||platform||fee||genre);
 const genres=useMemo(()=>{const counts=new Map<string,number>();for(const w of snapshot.works)for(const tag of new Set(genreTags(w.genre)))counts.set(tag,(counts.get(tag)||0)+1);return [...counts].map(([id,count])=>({id,label:id,detail:count+'作品'}))},[snapshot.works]);
 const platforms=useMemo(()=>['DMM TV','ABEMA','Prime Video'].map(v=>({id:v,label:v,detail:searchWorks(index,{query:'',genre:'',platform:v,fee:''}).length+'作品'})),[index]);
 const discovery=useMemo(()=>snapshot.works.filter(w=>w.image||w.pv).slice(0,12),[snapshot.works]);
 const conditions=useMemo(()=>['見放題','見放題予定','都度課金','未発表'].map(id=>({id,label:id,detail:searchWorks(index,{query:'',genre:'',platform:'',fee:id}).length+'作品'})),[index]);
 function reset(){setQuery('');setPlatform('');setFee('');setGenre('');setShowFilters(false);Keyboard.dismiss()}
 const openResults=(params:{query?:string;genre?:string;platform?:string;fee?:string}={})=>{Keyboard.dismiss();router.push({pathname:'/works/[filter]',params:{filter:'search',...params}})};
 const showResults=()=>openResults();
 const submit=()=>openResults({query:query.trim(),platform,genre,fee});
 const filters=<View style={{gap:6,paddingBottom:4}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:6}}><Text style={{color:p.sub,fontSize:12}}>{results.length}件{deferredQuery!==query?' · 検索中':''}</Text><Pressable onPress={()=>setShowFilters(v=>!v)} accessibilityRole="button" accessibilityState={{expanded:showFilters}} hitSlop={8}><Text style={{color:p.accent,fontSize:13,fontWeight:'600'}}>絞り込み {showFilters?'⌃':'⌄'}</Text></Pressable></View>
  {!!(genre||platform||fee)&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[{value:genre,clear:()=>setGenre('')},{value:platform,clear:()=>setPlatform('')},{value:fee,clear:()=>setFee('')}].filter(x=>x.value).map(x=><Pressable key={x.value} onPress={x.clear} style={{borderRadius:7,backgroundColor:p.accentFill,paddingVertical:5,paddingHorizontal:8}}><Text style={{color:p.accent,fontWeight:'600',fontSize:12}}>{x.value} ×</Text></Pressable>)}</View>}
  {showFilters&&<><Text style={{color:p.sub,fontSize:12,fontWeight:'600'}}>配信サービス</Text><Pills inset={0} values={['','DMM TV','ABEMA','Prime Video']} value={platform} onChange={setPlatform}/><Text style={{color:p.sub,fontSize:12,fontWeight:'600'}}>視聴条件</Text><Pills inset={0} values={['','見放題','見放題予定','都度課金','未発表']} value={fee} onChange={setFee}/><Pressable accessibilityRole="button" onPress={reset} hitSlop={6} style={{alignSelf:'flex-end',padding:6}}><Text style={{color:p.accent,fontSize:13}}>条件をクリア</Text></Pressable></>}
 </View>;
 return <Page><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,minHeight:0}}>
  <View style={{flexDirection:'row',alignItems:'center',marginHorizontal:16,marginTop:8,marginBottom:10,gap:8}}>{phone?<Back onPress={active?reset:()=>router.navigate("/")}/>:active&&<Pressable accessibilityRole="button" accessibilityLabel="検索のトップに戻る" onPress={reset} hitSlop={7} style={{width:36,height:44,justifyContent:'center',alignItems:'center'}}><Icon name="back" size={24} color={p.text}/></Pressable>}<View style={{flex:1,minWidth:0,height:44,borderRadius:22,backgroundColor:p.surface2,flexDirection:'row',alignItems:'center',paddingHorizontal:13,gap:9}}>
   <Icon name="search" size={19} color={p.sub}/>
   <TextInput accessibilityLabel="作品名やキーワードで検索" value={query} onChangeText={setQuery} placeholder="作品名・ジャンルで検索" placeholderTextColor={p.sub} returnKeyType="search" onSubmitEditing={submit} autoCorrect={false} autoCapitalize="none" style={{flex:1,minWidth:0,height:44,color:p.text,fontSize:15,paddingVertical:0}}/>
   {!!query&&<Pressable accessibilityRole="button" accessibilityLabel="検索語を消去" onPress={()=>setQuery('')} hitSlop={9} style={{width:28,height:30,alignItems:'center',justifyContent:'center'}}><Icon name="close" color={p.sub} size={19}/></Pressable>}
  </View>{active&&<Pressable accessibilityRole="button" accessibilityLabel="検索結果を開く" onPress={submit} hitSlop={6} style={{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:5}}><Text style={{fontSize:13,fontWeight:'700',color:p.accent}}>検索</Text></Pressable>}</View>
  {active?<WorkList variant="compact" works={results} favorites={snapshot.collection.favorites} head={filters} empty={<Empty full icon="search" title="作品が見つかりません" subtitle="検索語や絞り込み条件を変えてみてください。"/>}/>:<ScrollView style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingTop:phone?24:6,paddingBottom:phone?110:30}}>
   {phone&&!!genres.length&&<View style={{paddingHorizontal:16,gap:12,marginBottom:24}}>
    <Text style={{color:p.text,fontSize:15,fontWeight:'700'}}>カテゴリから探す</Text>
    <BrowseTiles items={genres.slice(0,6)} onSelect={setGenre}/>
   </View>}
   {!!discovery.length&&<Shelf title="作品を探す" works={discovery} favorites={snapshot.collection.favorites} action={showResults}/>}
   <View style={{paddingHorizontal:16,gap:18}}>
   {genres.length>(phone?6:0)&&<View style={{gap:8}}><Text style={{color:p.text,fontSize:17,fontWeight:'700'}}>{phone?'その他のジャンル':'ジャンル'}</Text><BrowseTiles items={phone?genres.slice(6):genres} onSelect={v=>openResults({genre:v})}/></View>}
   <View style={{gap:8}}><Text style={{color:p.text,fontSize:17,fontWeight:'700'}}>配信サービス</Text><BrowseTiles items={platforms} onSelect={v=>openResults({platform:v})}/></View>
   <View style={{gap:8}}><Text style={{color:p.text,fontSize:17,fontWeight:'700'}}>視聴条件</Text><BrowseTiles items={conditions} onSelect={v=>openResults({fee:v})}/></View>
   <Pressable accessibilityRole="button" onPress={showResults} style={{paddingVertical:12}}><Text style={{color:p.accent,fontSize:14,fontWeight:'700'}}>すべての作品を見る ›</Text></Pressable></View>
  </ScrollView>}
 </KeyboardAvoidingView></Page>
}
