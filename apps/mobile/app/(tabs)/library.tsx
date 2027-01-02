import {customCategories,LATER} from '../../src/visibility';
import {phone,Glyph} from '../../src/phone';
import {PhoneHeader} from '../../src/PhoneHome';
import React,{useState,useMemo} from 'react';
import {View,Text,Alert,ScrollView,Pressable} from 'react-native';
import {router} from 'expo-router';
import {Page,Header,WorkList,Empty,Button,Field,usePalette} from '../../src/ui';
import {Shelf,MenuRow,SectionHeading} from '../../src/catalog-ui';
import {Icon} from '../../src/Icon';
import {useStore} from '../../src/store';
import {addCategory} from '../../src/model';
export default function Library(){
 const {snapshot,hidden}=useStore(),p=usePalette();
 const c=snapshot.collection;
 const categories=phone?customCategories(c.categories):c.categories;
 const later=snapshot.works.filter(w=>c.assignments[w.key]?.includes(LATER));
 const openLater=()=>router.push({pathname:'/works/[filter]',params:{filter:'category',category:LATER}});
 const works=useMemo(()=>snapshot.works.filter(w=>c.favorites.includes(w.key)),[snapshot.works,c]);
 return <Page>{phone?<PhoneHeader library/>:<Header title="マイリスト" action={<Pressable accessibilityRole="button" hitSlop={12} onPress={()=>router.push('/data')}><Text style={{color:p.sub,fontSize:14,fontWeight:'600'}}>設定</Text></Pressable>}/>}
 <ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={{paddingTop:10,paddingBottom:phone?110:30}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
 {phone&&<Text style={{alignSelf:'flex-start',marginLeft:16,fontSize:22,fontWeight:'700',color:p.text,borderBottomWidth:2,borderColor:p.text,paddingBottom:10,marginBottom:18}}>マイリスト</Text>}
 {works.length?<Shelf title="お気に入り" works={works} favorites={c.favorites} action={()=>router.push({pathname:'/works/[filter]',params:{filter:'favorites'}})}/>:<><SectionHeading title="お気に入り"/><Empty title="まだお気に入りがありません" subtitle={phone?'作品詳細のハートから追加できます。':'作品カードのハートから追加できます。'}/></>}
 {phone?<View style={{flexDirection:'row',gap:8,paddingHorizontal:16,marginBottom:32}}>
 {([
  ['heart','お気に入り','/works/favorites'],
  ['clock.arrow.circlepath','視聴履歴','/history'],
  ['bell','通知','/settings/notifications'],
  ['folder.badge.plus','分類を作成','/category-new']
 ] as const).map(([icon,label,url])=><Pressable key={url} accessibilityRole="button" onPress={()=>router.push(url)} style={({pressed})=>({flex:1,backgroundColor:p.surface2,borderRadius:8,minHeight:80,gap:7,alignItems:'center',justifyContent:'center',opacity:pressed?.65:1})}>
 <Glyph name={icon} color={p.sub}/><Text style={{fontSize:11,color:p.text}}>{label}</Text></Pressable>)}
 </View>: <View style={{paddingHorizontal:16,marginBottom:24}}><Pressable accessibilityRole="button" onPress={()=>router.push('/history')} style={{width:124,height:92,backgroundColor:p.surface2,borderRadius:8,padding:12,justifyContent:'space-between'}}><Icon name="updates" color={p.text} size={23}/><Text style={{color:p.text,fontSize:14,fontWeight:'700'}}>視聴履歴</Text><Text style={{color:p.sub,fontSize:11}}>{c.history.length}件　›</Text></Pressable></View>}
 {phone&&<>
  {later.length?<Shelf title={LATER} works={later} favorites={c.favorites} action={openLater}/>:
    <View style={{paddingHorizontal:16}}><MenuRow title={LATER} detail="作品を長押しして、あとで見たい作品を保存" onPress={openLater}/></View>}
  <View style={{paddingHorizontal:16,marginBottom:24}}><MenuRow title="興味なし" detail={'非表示の作品を管理・再表示　'+hidden.length+'件'} onPress={()=>router.push('/hidden')}/></View>
 </>}
 <SectionHeading title="カテゴリ" count={categories.length}/>
 <View style={{paddingHorizontal:16}}>{categories.map(name=><MenuRow key={name} title={name} onPress={()=>router.push({pathname:'/works/[filter]',params:{filter:'category',category:name}})}/>)}<MenuRow title="新しいカテゴリを作成" onPress={()=>router.push('/category-new')}/></View>
 </ScrollView>
 </Page>
}
