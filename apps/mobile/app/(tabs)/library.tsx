import React,{useState,useMemo} from 'react';
import {View,Text,Alert,ScrollView,Pressable} from 'react-native';
import {router} from 'expo-router';
import {Page,Header,WorkList,Empty,Button,Field,usePalette} from '../../src/ui';
import {Shelf,MenuRow,SectionHeading} from '../../src/catalog-ui';
import {Icon} from '../../src/Icon';
import {useStore} from '../../src/store';
import {addCategory} from '../../src/model';
export default function Library(){
 const {snapshot,collection,loaded}=useStore(),p=usePalette();
 const c=snapshot.collection;
 const works=useMemo(()=>snapshot.works.filter(w=>c.favorites.includes(w.key)),[snapshot.works,c]);
 return <Page><Header title="マイリスト" action={<Pressable accessibilityRole="button" hitSlop={12} onPress={()=>router.push('/data')}><Text style={{color:p.sub,fontSize:14,fontWeight:'600'}}>設定</Text></Pressable>}/>
 <ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={{paddingTop:10,paddingBottom:30}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
 {works.length?<Shelf title="お気に入り" works={works} favorites={c.favorites} action={()=>router.push({pathname:'/works/[filter]',params:{filter:'favorites'}})}/>:<><SectionHeading title="お気に入り"/><Empty title="まだお気に入りがありません" subtitle="作品カードのハートから追加できます。"/></>}
 <View style={{paddingHorizontal:16,marginBottom:24}}><Pressable accessibilityRole="button" onPress={()=>router.push('/history')} style={{width:124,height:92,backgroundColor:p.surface2,borderRadius:8,padding:12,justifyContent:'space-between'}}><Icon name="updates" color={p.text} size={23}/><Text style={{color:p.text,fontSize:14,fontWeight:'700'}}>視聴履歴</Text><Text style={{color:p.sub,fontSize:11}}>{c.history.length}件　›</Text></Pressable></View>
 <SectionHeading title="カテゴリ" count={c.categories.length}/>
 <View style={{paddingHorizontal:16}}>{c.categories.map(name=><MenuRow key={name} title={name} onPress={()=>router.push({pathname:'/works/[filter]',params:{filter:'category',category:name}})}/>)}<MenuRow title="新しいカテゴリを作成" onPress={()=>router.push('/category-new')}/></View>
 </ScrollView>
 </Page>
}
