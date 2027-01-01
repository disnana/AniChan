import React from 'react';
import {View,Text,Pressable,ScrollView,FlatList,Image,StyleSheet,useWindowDimensions} from 'react-native';
import {router} from 'expo-router';
import type {Work} from './model';
import {thumbnail} from './model';
import {usePalette} from './ui';

export function CategoryTabs({values,value,onChange}:{values:{id:string;label:string}[];value:string;onChange:(s:string)=>void}){
 const p=usePalette();
 return <View style={{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.line}}><ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{flexGrow:0,flexShrink:0}} contentContainerStyle={{paddingHorizontal:16,gap:23}}>
 {values.map(t=><Pressable key={t.id} accessibilityRole="tab" accessibilityState={{selected:t.id===value}} onPress={()=>onChange(t.id)} style={{minHeight:42,justifyContent:'center',paddingBottom:7,paddingTop:6,borderBottomWidth:2.5,borderBottomColor:t.id===value?p.accent:'transparent'}}>
  <Text numberOfLines={1} style={{fontSize:14,fontWeight:t.id===value?'800':'500',color:t.id===value?p.text:p.sub}}>{t.label}</Text>
 </Pressable>)}
 </ScrollView></View>;
}

export function SectionHeading({title,count,onPress,actionLabel}:{title:string;count?:number;onPress?:()=>void;actionLabel?:string}){
 const p=usePalette();
 return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingHorizontal:16,marginBottom:11}}>
 <View style={{flex:1,flexDirection:'row',alignItems:'baseline',gap:8}}><Text style={{color:p.text,fontSize:19,fontWeight:'800'}} numberOfLines={1}>{title}</Text>{count!==undefined&&<Text style={{color:p.sub,fontSize:12}}>{count}件</Text>}</View>
 {onPress&&<Pressable accessibilityRole="button" accessibilityLabel={actionLabel||title+'をすべて見る'} onPress={onPress} hitSlop={8} style={{minHeight:28,justifyContent:'center'}}><Text style={{color:p.sub,fontSize:13,fontWeight:'600'}}>{actionLabel||'すべて'}  ›</Text></Pressable>}
 </View>
}
export function Cover({work,radius=7}:{work:Work;radius?:number}){
 const p=usePalette(),[failed,setFailed]=React.useState(false),src=thumbnail(work.pv);
 return <View style={{aspectRatio:16/9,backgroundColor:'#1C1C1E',borderRadius:radius,overflow:'hidden',alignItems:'center',justifyContent:'center'}}>
  {src&&!failed?<Image source={{uri:src}} resizeMode="contain" style={{width:'100%',height:'100%'}} onError={()=>setFailed(true)}/>:<View style={{padding:8}}><Text style={{color:'#ADADB3',fontSize:12,textAlign:'center'}} numberOfLines={3}>{work.title}</Text></View>}
 </View>
}
function ShelfCard({work,width,favorite}:{work:Work;width:number;favorite:boolean}){
 const p=usePalette();
 return <Pressable accessibilityRole="button" accessibilityLabel={work.title+'の詳細'} onPress={()=>router.push({pathname:'/work/[key]',params:{key:work.key}})} style={({pressed})=>({width,gap:5,opacity:pressed?.72:1})}>
  <Cover work={work}/>
  <Text numberOfLines={2} style={{color:p.text,fontSize:13,fontWeight:'600',lineHeight:18}}>{work.title}</Text>
  <Text numberOfLines={1} style={{color:work.status.includes('見放題')?p.green:p.sub,fontSize:11}}>{favorite?'♥ ':''}{work.status||'配信未確認'}</Text>
 </Pressable>
}
export function Shelf({title,works,favorites,action,actionLabel}:{title:string;works:Work[];favorites:string[];action?:()=>void;actionLabel?:string}){
 const {width}=useWindowDimensions(),cardWidth=Math.max(148,Math.min(216,Math.floor((width-44)/2.03))),p=usePalette();
 if(!works.length)return null;
 return <View style={{gap:0,marginBottom:23}}>
  <SectionHeading title={title} onPress={action} actionLabel={actionLabel}/>
  <FlatList horizontal data={works} keyExtractor={w=>w.key} showsHorizontalScrollIndicator={false} style={{flexGrow:0}} initialNumToRender={5} maxToRenderPerBatch={7} contentContainerStyle={{gap:10,paddingHorizontal:16}} renderItem={({item})=><ShelfCard work={item} width={cardWidth} favorite={favorites.includes(item.key)}/>}/>
 </View>
}
export function BrowseTiles({items,onSelect}:{items:{label:string;id:string;work?:Work;detail?:string}[];onSelect:(id:string)=>void}){
 const p=usePalette(),{width}=useWindowDimensions(),cols=width>=680?3:2;
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:9}}>
  {items.map((x,i)=><Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.label+'を検索'} onPress={()=>onSelect(x.id)} style={({pressed})=>({width:cols===3?'31.8%':'48.5%',height:88,backgroundColor:p.surface2,borderRadius:8,overflow:'hidden',justifyContent:'flex-end',opacity:pressed?.75:1})}>
   {x.work&&thumbnail(x.work.pv)&&<View style={StyleSheet.absoluteFill}><Image source={{uri:thumbnail(x.work.pv)}} style={{width:'100%',height:'100%',opacity:.35}} resizeMode="contain"/></View>}
   <View style={{padding:10,backgroundColor:x.work?'#121212B5':'transparent'}}><Text numberOfLines={2} style={{color:x.work?'#FFF':p.text,fontSize:14,fontWeight:'800'}}>{x.label}</Text>{!!x.detail&&<Text style={{color:x.work?'#E0E0E0':p.sub,fontSize:10,marginTop:2}}>{x.detail}</Text>}</View>
  </Pressable>)}
 </View>
}
export function MenuRow({title,detail,onPress,danger=false}:{title:string;detail?:string;onPress:()=>void;danger?:boolean}){
 const p=usePalette();return <Pressable onPress={onPress} accessibilityRole="button" style={({pressed})=>({flexDirection:'row',alignItems:'center',paddingVertical:15,gap:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.line,opacity:pressed?.6:1})}>
  <View style={{flex:1,minWidth:0,gap:2}}><Text style={{color:danger?p.danger:p.text,fontSize:15,fontWeight:'500'}}>{title}</Text>{!!detail&&<Text style={{color:p.sub,fontSize:12}}>{detail}</Text>}</View><Text style={{color:p.sub,fontSize:23,lineHeight:25}}>›</Text>
 </Pressable>
}

export function Highlights({works}:{works:Work[]}){
 const p=usePalette(),{width}=useWindowDimensions(),cardWidth=Math.max(250,Math.min(540,width-46));
 if(!works.length)return null;
 return <FlatList horizontal data={works.slice(0,5)} keyExtractor={w=>w.key} showsHorizontalScrollIndicator={false} style={{flexGrow:0,marginBottom:22}} contentContainerStyle={{paddingHorizontal:16,gap:10}} snapToInterval={cardWidth+10} decelerationRate="fast" renderItem={({item,index})=><Pressable accessibilityRole="button" accessibilityLabel={item.title+'の詳細'} onPress={()=>router.push({pathname:'/work/[key]',params:{key:item.key}})} style={({pressed})=>({width:cardWidth,opacity:pressed?.75:1})}><Cover work={item} radius={9}/><View style={{paddingTop:9,flexDirection:'row',gap:7,alignItems:'flex-start'}}><View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={2} style={{color:p.text,fontSize:16,fontWeight:'800',lineHeight:22}}>{item.title}</Text><Text numberOfLines={1} style={{color:p.sub,fontSize:12}}>{item.air||'放送時期未発表'}</Text></View><Text style={{color:p.sub,fontSize:11,paddingTop:4}}>{index+1} / {Math.min(5,works.length)}</Text></View></Pressable>}/>
}
