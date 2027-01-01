import React,{useState,useMemo} from 'react';
import {View,Text,TextInput,Pressable,Keyboard,KeyboardAvoidingView,Platform,StyleSheet,ScrollView} from 'react-native';
import {Page,Pills,Label,WorkList,Empty,usePalette} from '../../src/ui';
import {Icon} from '../../src/Icon';
import {BrowseTiles} from '../../src/catalog-ui';
import {useStore} from '../../src/store';
import {matchWork} from '../../src/model';
export default function Search(){
 const {snapshot}=useStore(),p=usePalette(),[query,setQuery]=useState(''),[platform,setPlatform]=useState(''),[fee,setFee]=useState(''),[genre,setGenre]=useState(''),[browseAll,setBrowseAll]=useState(false);
 const results=useMemo(()=>snapshot.works.filter(w=>(!genre||w.genre===genre)&&matchWork(w,query,'',platform,fee)),[snapshot.works,query,platform,fee,genre]);
 const active=!!(query||platform||fee||genre||browseAll);
 const genres=useMemo(()=>[...new Set(snapshot.works.map(w=>w.genre).filter(Boolean))].map(g=>({id:g,label:g,work:snapshot.works.find(w=>w.genre===g&&!!w.pv),detail:snapshot.works.filter(w=>w.genre===g).length+'作品'})),[snapshot.works]);
 const platforms=['DMM TV','ABEMA','Prime Video'].map(v=>({id:v,label:v,detail:snapshot.works.filter(w=>matchWork(w,'','',v,'')).length+'作品'}));
 function reset(){setQuery('');setPlatform('');setFee('');setGenre('');setBrowseAll(false);Keyboard.dismiss()}
 const filters=<View style={{gap:7,paddingBottom:2}}>
  {!!genre&&<Pressable onPress={()=>setGenre('')} style={{alignSelf:'flex-start',borderRadius:10,backgroundColor:p.accentFill,padding:8}}><Text style={{color:p.accent,fontWeight:'600',fontSize:12}}>{genre} ×</Text></Pressable>}
  <View style={{gap:4}}><Text style={{color:p.sub,fontSize:12,fontWeight:'700'}}>配信サービス</Text><Pills inset={0} values={['','DMM TV','ABEMA','Prime Video']} value={platform} onChange={setPlatform}/></View>
  <View style={{gap:4}}><Text style={{color:p.sub,fontSize:12,fontWeight:'700'}}>視聴条件</Text><Pills inset={0} values={['','見放題','見放題予定','都度課金','未発表']} value={fee} onChange={setFee}/></View>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:5,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:p.line}}><Label>{results.length}件の作品</Label><Pressable accessibilityRole="button" onPress={reset} hitSlop={8}><Text style={{color:p.accent,fontSize:13,fontWeight:'600'}}>条件をクリア</Text></Pressable></View>
 </View>;
 return <Page><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,minHeight:0}}>
  <View style={{marginHorizontal:16,marginTop:12,marginBottom:16,height:46,borderRadius:24,backgroundColor:p.surface2,flexDirection:'row',alignItems:'center',paddingHorizontal:15,gap:9}}>
   <Icon name="search" size={19} color={p.sub}/>
   <TextInput accessibilityLabel="作品名やキーワードで検索" value={query} onChangeText={setQuery} placeholder="作品名・ジャンルで検索" placeholderTextColor={p.sub} returnKeyType="search" onSubmitEditing={Keyboard.dismiss} autoCorrect={false} autoCapitalize="none" style={{flex:1,minWidth:0,height:46,color:p.text,fontSize:16,paddingVertical:0}}/>
   {!!query&&<Pressable accessibilityRole="button" accessibilityLabel="検索語を消去" onPress={()=>setQuery('')} hitSlop={9} style={{width:28,height:30,alignItems:'center',justifyContent:'center'}}><Icon name="close" color={p.sub} size={19}/></Pressable>}
  </View>
  {active?<WorkList variant="compact" works={results} favorites={snapshot.collection.favorites} head={filters} empty={<Empty title="作品が見つかりません" subtitle="検索語や絞り込み条件を変えてみてください。"/>}/>:<ScrollView style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingHorizontal:16,paddingBottom:30,gap:18}}>
   {!!genres.length&&<View style={{gap:10}}><Text style={{color:p.text,fontSize:19,fontWeight:'800'}}>ジャンルから探す</Text><BrowseTiles items={genres} onSelect={v=>{setGenre(v);Keyboard.dismiss()}}/></View>}
   <View style={{gap:10}}><Text style={{color:p.text,fontSize:19,fontWeight:'800'}}>配信サービスから探す</Text><BrowseTiles items={platforms} onSelect={v=>{setPlatform(v);Keyboard.dismiss()}}/></View>
   <View style={{gap:10}}><Text style={{color:p.text,fontSize:19,fontWeight:'800'}}>視聴条件</Text><BrowseTiles items={['見放題','見放題予定','都度課金','未発表'].map(id=>({id,label:id,detail:snapshot.works.filter(w=>w.status===id).length+'作品'}))} onSelect={v=>{setFee(v);Keyboard.dismiss()}}/></View>
   <Pressable accessibilityRole="button" onPress={()=>{setBrowseAll(true);Keyboard.dismiss()}} style={{paddingVertical:12}}><Text style={{color:p.accent,fontSize:14,fontWeight:'700'}}>すべての作品を見る ›</Text></Pressable>
  </ScrollView>}
 </KeyboardAvoidingView></Page>
}
