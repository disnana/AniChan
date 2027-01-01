import {phone,Bar,Banner,capsule} from '../src/phone';
import React,{useMemo} from 'react';
import {View,Text,Pressable,FlatList,Alert,StyleSheet} from 'react-native';
import {router} from 'expo-router';
import {Page,usePalette,Empty,Button} from '../src/ui';
import {Icon} from '../src/Icon';
import {Artwork,portraitArt,artClass} from '../src/Artwork';
import {useStore} from '../src/store';
export default function HistoryPage(){
 const p=usePalette(),{snapshot}=useStore();
 const history=useMemo(()=>[...snapshot.collection.history].reverse(),[snapshot.collection.history]);
 const works=useMemo(()=>new Map(snapshot.works.map(w=>[w.key,w])),[snapshot.works]);
 return <Page>{phone?<Bar title="視聴履歴" right={<Pressable accessibilityRole="button" style={[capsule,{paddingHorizontal:9}]} onPress={()=>router.push('/settings/import?mode=history')}><Text style={{color:p.text,fontSize:13}}>取り込み</Text></Pressable>}/>:<View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:10,gap:10}}><Pressable accessibilityRole="button" accessibilityLabel="戻る" onPress={()=>router.back()} hitSlop={10}><Icon name="back" color={p.text}/></Pressable><Text style={{color:p.text,fontSize:20,fontWeight:'700',flex:1}}>視聴履歴</Text><Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/settings/[panel]',params:{panel:'import',mode:'history'}})} hitSlop={8}><Text style={{color:p.accent,fontSize:14,fontWeight:'600'}}>取り込み</Text></Pressable></View>}
 <FlatList data={history} keyExtractor={(_,i)=>String(i)} keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{paddingHorizontal:16,paddingBottom:phone?60:24,flexGrow:history.length?0:1}} ListEmptyComponent={<View style={{flex:1,justifyContent:'center',paddingBottom:70,gap:10}}><Empty icon="updates" title="視聴履歴がありません" subtitle="作品の詳細で視聴を記録するか、配信サービスの視聴履歴を取り込めます。"/><View style={{alignSelf:'center'}}><Button primary label="視聴履歴を取り込む" onPress={()=>router.push({pathname:'/settings/[panel]',params:{panel:'import',mode:'history'}})}/></View></View>} renderItem={({item})=>{const w=item.workKey?works.get(item.workKey):undefined;return <Pressable accessibilityRole="button" onPress={()=>w?router.push({pathname:'/work/[key]',params:{key:w.key}}):Alert.alert('視聴履歴',item.title)} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.line}}>{w?phone?<View style={{width:"43%"}}><Banner work={w}/></View>:<Artwork work={w} style={{width:portraitArt(w)?46:artClass(w)==='square'?70:118}}/>:<View style={{width:70,height:70,backgroundColor:p.surface2,borderRadius:6,alignItems:'center',justifyContent:'center'}}><Icon name="updates" color={p.sub}/></View>}<View style={{flex:1,minWidth:0,gap:5}}><Text style={{color:p.text,fontSize:14,fontWeight:'700'}} numberOfLines={2}>{item.title}</Text><Text style={{color:p.sub,fontSize:12}}>{item.provider==='manual'?'手動記録':item.provider}{item.episode?' · '+item.episode:''}</Text>{!!item.viewedAt&&<Text style={{color:p.sub,fontSize:11}}>{item.viewedAt.slice(0,10)}</Text>}</View></Pressable>}}/>
 </Page>
}
