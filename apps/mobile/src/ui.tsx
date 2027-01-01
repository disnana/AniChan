import React from 'react';
import {View,Text,Pressable,StyleSheet,Image,FlatList,ScrollView,TextInput,Linking,Alert,useColorScheme,useWindowDimensions,type StyleProp,type ViewStyle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {type Work,thumbnail,safeUrl} from './model';
export function usePalette(){
 const dark=useColorScheme()==='dark';return {dark,bg:dark?'#0A0C11':'#F3F4F8',surface:dark?'#181C27':'#FFF',surface2:dark?'#232936':'#EBEDF4',text:dark?'#F4F5FA':'#151927',sub:dark?'#AFB6C8':'#5E667C',line:dark?'#323848':'#DCE0E9',accent:dark?'#B5A5FF':'#6843D4',accentFill:dark?'#32284F':'#EAE4FD',green:dark?'#8FE4B2':'#126C43',danger:dark?'#FF9197':'#AD252A'};
}
export type Palette=ReturnType<typeof usePalette>;
export function Page({children,style}:{children:React.ReactNode;style?:StyleProp<ViewStyle>}){
 const p=usePalette(),insets=useSafeAreaInsets();
 return <View style={[{flex:1,backgroundColor:p.bg,paddingTop:insets.top},style]}>{children}</View>
}
export function Header({title,subtitle,action}:{title:string;subtitle?:string;action?:React.ReactNode}){
 const p=usePalette();return <View style={styles.head}><View style={{flex:1}}><Text style={{color:p.text,fontSize:33,fontWeight:'800',letterSpacing:-1}}>{title}</Text>{subtitle&&<Text style={{color:p.sub,fontSize:13,marginTop:5}}>{subtitle}</Text>}</View>{action}</View>
}
export function Label({children}:{children:React.ReactNode}){const p=usePalette();return <Text style={{fontSize:15,color:p.sub,fontWeight:'700',marginTop:8}}>{children}</Text>}
export function Body({children,muted=false}:{children:React.ReactNode;muted?:boolean}){const p=usePalette();return <Text style={{color:muted?p.sub:p.text,fontSize:14,lineHeight:22}}>{children}</Text>}
export function Button({label,onPress,primary=false,disabled=false}:{label:string;onPress:()=>void;primary?:boolean;disabled?:boolean}){
 const p=usePalette();return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed})=>[styles.button,{backgroundColor:primary?p.accentFill:p.surface2,opacity:disabled?.4:pressed?.65:1}]}><Text style={{color:primary?p.accent:p.text,fontWeight:'700',fontSize:14,textAlign:'center'}}>{label}</Text></Pressable>
}
export function Pill({label,selected,onPress}:{label:string;selected?:boolean;onPress:()=>void}){
 const p=usePalette();return <Pressable accessibilityRole="button" accessibilityState={{selected:!!selected}} onPress={onPress} style={[styles.pill,{backgroundColor:selected?p.accentFill:p.surface2}]}><Text numberOfLines={1} style={{color:selected?p.accent:p.sub,fontWeight:selected?'700':'500',fontSize:13}}>{label}</Text></Pressable>
}
export function Pills({values,value,onChange}:{values:string[];value:string;onChange:(x:string)=>void}){
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingHorizontal:20,paddingVertical:4}}>{values.map((v,i)=><Pill key={v||i} label={v||'すべて'} selected={value===v} onPress={()=>onChange(v)}/>)}</ScrollView>
}
export function Field({value,onChangeText,placeholder,multiline=false}:{value:string;onChangeText:(s:string)=>void;placeholder:string;multiline?:boolean}){
 const p=usePalette();return <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={p.sub} multiline={multiline} autoCorrect={false} autoCapitalize="none" style={{color:p.text,backgroundColor:p.surface2,borderRadius:14,padding:14,fontSize:16,minHeight:multiline?120:48,textAlignVertical:multiline?'top':'center'}}/>
}
export async function openURL(url:string){
 const safe=safeUrl(url);if(!safe){Alert.alert('安全でないリンク','HTTPSリンクのみ開けます。');return}
 try{await Linking.openURL(safe)}catch{Alert.alert('リンクを開けませんでした',safe)}
}
export function WorkCard({work,favorite=false}:{work:Work;favorite?:boolean}){
 const p=usePalette(),[broken,setBroken]=React.useState(false),src=thumbnail(work.pv);
 return <Pressable accessibilityRole="button" accessibilityLabel={work.title+'の詳細'} onPress={()=>router.push({pathname:'/work/[key]',params:{key:work.key}})} style={({pressed})=>[styles.card,{backgroundColor:p.surface,borderColor:p.line,opacity:pressed?.83:1}]} >
   {src&&!broken?<View style={{aspectRatio:2.5,backgroundColor:p.surface2}}><Image source={{uri:src}} style={{width:'100%',height:'100%'}} resizeMode="cover" onError={()=>setBroken(true)}/><View style={styles.pvTag}><Text style={{color:'#fff',fontSize:11,fontWeight:'700'}}>公式PV</Text></View></View>:<View style={{height:64,backgroundColor:p.surface2,justifyContent:'center',alignItems:'center'}}><Text style={{color:p.sub,fontSize:20}}>◇</Text></View>}
   <View style={{padding:14,gap:8}}><View style={{flexDirection:'row',alignItems:'center',gap:7,flexWrap:'wrap'}}><Text style={{color:p.accent,fontWeight:'700',fontSize:12}}>{work.season}アニメ</Text>{favorite&&<Text style={{color:p.accent}}>♥</Text>}<Text style={{color:p.sub,fontSize:12,marginLeft:'auto'}}>{work.type}</Text></View>
   <Text style={{color:p.text,fontSize:17,fontWeight:'700',lineHeight:24}} numberOfLines={3}>{work.title}</Text>
   <Text style={{color:p.sub,fontSize:12}} numberOfLines={2}>{work.air||'放送時期未発表'}</Text>
   <Text style={{color:work.status.includes('見放題')?p.green:p.sub,fontSize:12,fontWeight:'600'}}>{work.link?'DMM TV · ':''}{work.status||'配信未確認'}</Text></View>
 </Pressable>
}
export function Empty({title,subtitle}:{title:string;subtitle:string}){const p=usePalette();return <View style={{padding:50,alignItems:'center',gap:10}}><Text style={{color:p.text,fontWeight:'700',fontSize:17}}>{title}</Text><Text style={{color:p.sub,textAlign:'center',fontSize:14,lineHeight:22}}>{subtitle}</Text></View>}
export function WorkList({works,favorites,head,empty}:{works:Work[];favorites:string[];head?:React.ReactElement;empty?:React.ReactElement}){
 const {width}=useWindowDimensions(),columns=width>=760?2:1;
 return <FlatList key={String(columns)} data={works} keyExtractor={w=>w.key} numColumns={columns} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={5} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:20,paddingBottom:25,gap:12,width:'100%',maxWidth:1050,alignSelf:'center'}} columnWrapperStyle={columns>1?{gap:12}:undefined} ListHeaderComponent={head} ListEmptyComponent={empty??<Empty title="作品がありません" subtitle="検索条件を変えてみてください。"/>} renderItem={({item})=><View style={{flex:columns>1?1:undefined,minWidth:0}}><WorkCard work={item} favorite={favorites.includes(item.key)}/></View>}/>
}
export function Section({children}:{children:React.ReactNode}){const p=usePalette();return <View style={{padding:16,borderRadius:18,borderWidth:StyleSheet.hairlineWidth,borderColor:p.line,backgroundColor:p.surface,gap:12}}>{children}</View>}
export const styles=StyleSheet.create({head:{paddingHorizontal:20,paddingTop:18,paddingBottom:16,flexDirection:'row',alignItems:'center',gap:10},button:{minHeight:44,borderRadius:13,justifyContent:'center',paddingHorizontal:15,paddingVertical:10},pill:{borderRadius:20,paddingHorizontal:14,minHeight:38,justifyContent:'center'},card:{borderWidth:StyleSheet.hairlineWidth,borderRadius:19,overflow:'hidden'},pvTag:{position:'absolute',right:10,bottom:10,backgroundColor:'#000A',borderRadius:8,paddingHorizontal:9,paddingVertical:5}});
