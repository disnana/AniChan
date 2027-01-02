import {useWorkActions} from './useWorkActions';
import {phone,Glyph} from './phone';
import React from 'react';
import {View,Text,Pressable,ScrollView,FlatList,Image,StyleSheet,useWindowDimensions} from 'react-native';
import {router} from 'expo-router';
import type {Work} from './model';
import {workImage} from './model';
import {Artwork,portraitArt,artClass,PosterArtwork} from './Artwork';
import {FavoriteToggle} from './FavoriteToggle';
import {usePalette} from './ui';

export function CategoryTabs({values,value,onChange}:{values:{id:string;label:string}[];value:string;onChange:(s:string)=>void}){
 const p=usePalette();
 return <View style={{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.line}}><ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{flexGrow:0,flexShrink:0}} contentContainerStyle={{paddingHorizontal:16,gap:23}}>
 {values.map(t=><Pressable key={t.id} accessibilityRole="tab" accessibilityState={{selected:t.id===value}} onPress={()=>onChange(t.id)} style={{minHeight:phone?48:42,paddingHorizontal:phone?7:0,justifyContent:'center',paddingBottom:7,paddingTop:6,borderBottomWidth:2.5,borderBottomColor:t.id===value?phone?p.text:p.accent:'transparent'}}>
  <Text numberOfLines={1} style={{fontSize:14,fontWeight:t.id===value?'800':'500',color:t.id===value?p.text:p.sub}}>{t.label}</Text>
 </Pressable>)}
 </ScrollView></View>;
}

export function SectionHeading({title,count,onPress,actionLabel}:{title:string;count?:number;onPress?:()=>void;actionLabel?:string}){
 const p=usePalette();
 return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:phone?8:10,paddingHorizontal:16,marginBottom:9}}>
 <View style={{flex:1,flexDirection:'row',alignItems:'baseline',gap:8}}><Text style={{color:p.text,fontSize:phone?15:17,fontWeight:'700'}} numberOfLines={1}>{title}</Text>{count!==undefined&&<Text style={{color:p.sub,fontSize:12}}>{count}件</Text>}</View>
 {onPress&&<Pressable accessibilityRole="button" accessibilityLabel={actionLabel||title+'をすべて見る'} onPress={onPress} hitSlop={8} style={{minHeight:28,justifyContent:'center'}}>{phone?<Glyph name='chevron.right.circle'/>:<Text style={{color:p.sub,fontSize:13,fontWeight:'600'}}>{actionLabel||'すべて'}  ›</Text>}</Pressable>}
 </View>
}
export function Cover({work,radius=6,ratio}:{work:Work;radius?:number;ratio?:number}){
 return <Artwork work={work} radius={radius} ratio={ratio}/>;
}
export function ShelfCard({work,width,favorite}:{work:Work;width:number;favorite:boolean}){
 const p=usePalette(),{menu}=useWorkActions();
 return <View style={{width,gap:5}}>
  <Pressable onLongPress={phone?()=>menu(work):undefined} accessibilityRole="button" accessibilityLabel={work.title+'の詳細'} onPress={()=>router.push({pathname:'/work/[key]',params:{key:work.key}})} style={({pressed})=>({gap:5,opacity:pressed?.72:1})}>
   <PosterArtwork work={work}/>
   {!phone&&<><Text numberOfLines={2} style={{color:p.text,fontSize:13,fontWeight:'600',lineHeight:18}}>{work.image&&artClass(work)!=='portrait'?(work.season||work.type||'放送時期未発表'):work.title}</Text>
   <Text numberOfLines={1} style={{color:work.status.includes('見放題')?p.green:p.sub,fontSize:11}}>{work.status||'配信未確認'}</Text></>}
  </Pressable>
  {!phone&&<View style={{position:'absolute',top:5,right:5}}><FavoriteToggle workKey={work.key} title={work.title} favorite={favorite}/></View>}
 </View>
}
export function Shelf({title,works,favorites,action,actionLabel}:{title:string;works:Work[];favorites:string[];action?:()=>void;actionLabel?:string}){
 const {width}=useWindowDimensions(),posterWidth=phone?Math.floor((width-48)/3):Math.max(92,Math.min(140,Math.floor((width-48)/3.1)));
 const favoriteSet=React.useMemo(()=>new Set(favorites),[favorites]);
 if(!works.length)return null;
 return <View style={{marginBottom:20}}>
  <SectionHeading title={title} onPress={action} actionLabel={actionLabel}/>
  <FlatList horizontal data={works} keyExtractor={w=>w.key} showsHorizontalScrollIndicator={false} style={{flexGrow:0}} initialNumToRender={5} maxToRenderPerBatch={7} contentContainerStyle={{gap:phone?8:10,paddingHorizontal:16}} renderItem={({item})=><ShelfCard work={item} width={posterWidth} favorite={favoriteSet.has(item.key)}/>}/>
 </View>
}
export function BrowseTiles({items,onSelect}:{items:{label:string;id:string;work?:Work;detail?:string}[];onSelect:(id:string)=>void}){
 const p=usePalette(),{width}=useWindowDimensions(),cols=phone||width>=680?3:2;
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:phone?6:9}}>
  {items.map(x=><Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.label+'を検索'} onPress={()=>onSelect(x.id)} style={({pressed})=>({width:cols===3?'31.8%':'48.5%',backgroundColor:p.surface2,borderRadius:8,overflow:'hidden',minHeight:58,justifyContent:'center',opacity:pressed?.75:1})}>
   {!!x.work&&!!workImage(x.work)&&<PosterArtwork work={x.work} radius={0}/>}
   <View style={{paddingHorizontal:phone?4:11,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:5}}><View style={{flex:1,minWidth:0}}><Text numberOfLines={2} style={{color:p.text,fontSize:13,textAlign:phone?'center':'left',fontWeight:phone?'500':'700'}}>{x.label}</Text>{!phone&&!!x.detail&&<Text style={{color:p.sub,fontSize:11,marginTop:3}}>{x.detail}</Text>}</View>{!phone&&<Text style={{color:p.sub,fontSize:18}}>›</Text>}</View>
  </Pressable>)}
 </View>
}
export function MenuRow({title,detail,onPress,danger=false}:{title:string;detail?:string;onPress:()=>void;danger?:boolean}){
 const p=usePalette();return <Pressable onPress={onPress} accessibilityRole="button" style={({pressed})=>({flexDirection:'row',alignItems:'center',paddingVertical:15,gap:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.line,opacity:pressed?.6:1})}>
  <View style={{flex:1,minWidth:0,gap:2}}><Text style={{color:danger?p.danger:p.text,fontSize:15,fontWeight:'500'}}>{title}</Text>{!!detail&&<Text style={{color:p.sub,fontSize:12}}>{detail}</Text>}</View><Text style={{color:p.sub,fontSize:23,lineHeight:25}}>›</Text>
 </Pressable>
}

export function Featured({work,favorite=false}:{work:Work;favorite?:boolean}){
 const p=usePalette();
 return <View style={{marginHorizontal:16,marginBottom:24,maxWidth:530,alignSelf:"stretch"}}><Pressable accessibilityRole="button" accessibilityLabel={work.title+'の詳細'} onPress={()=>router.push({pathname:'/work/[key]',params:{key:work.key}})} style={({pressed})=>({opacity:pressed?.75:1})}>
  {portraitArt(work)?<View style={{flexDirection:'row',alignItems:'center',gap:15,paddingVertical:2}}><Artwork work={work} style={{width:124}}/><View style={{flex:1,minWidth:0,gap:7}}><Text style={{color:p.sub,fontSize:11,fontWeight:'600'}}>{work.season||'放送時期未発表'} · {work.type}</Text><Text numberOfLines={4} style={{color:p.text,fontSize:19,fontWeight:'700',lineHeight:26}}>{work.title}</Text><Text numberOfLines={2} style={{color:p.sub,fontSize:12,lineHeight:18}}>{work.air||work.status||'放送時期未発表'}</Text><Text style={{color:p.accent,fontSize:13,fontWeight:'600'}}>作品情報　›</Text></View></View>:<><Cover work={work} radius={6}/><View style={{paddingTop:9,gap:4}}><Text style={{color:p.sub,fontSize:11,fontWeight:'600'}}>{work.image?'作品情報':'公式PV'} · {work.season||'放送時期未発表'}</Text><Text numberOfLines={2} style={{color:p.text,fontSize:phone?15:17,fontWeight:'700',lineHeight:23}}>{work.title}</Text><Text numberOfLines={1} style={{color:p.sub,fontSize:12}}>{work.air||work.status||'放送時期未発表'}</Text></View></>}
 </Pressable><View style={{position:'absolute',top:6,left:portraitArt(work)?84:undefined,right:portraitArt(work)?undefined:6}}><FavoriteToggle workKey={work.key} title={work.title} favorite={favorite}/></View></View>
}
