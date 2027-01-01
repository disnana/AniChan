import React from 'react';
import {View, Text, type StyleProp,type ViewStyle} from 'react-native';
import {Image} from 'expo-image';
import {workImage,type Work} from './model';
export function portraitArt(work:Work){return !!work.image&&work.imageAspect!=='landscape'&&work.imageAspect!=='square'}
export function artRatio(work:Work){return portraitArt(work)?2/3:work.image&&work.imageAspect==='square'?1:16/9}
export function Artwork({work,style,ratio=artRatio(work),radius=6}:{work:Work;style?:StyleProp<ViewStyle>;ratio?:number;radius?:number}){
 const source=workImage(work);
 const [failed,setFailed]=React.useState<string|null>(null);
 return <View style={[{aspectRatio:ratio,borderRadius:radius,overflow:'hidden',backgroundColor:'#242426',alignItems:'center',justifyContent:'center'},style]}>
  {source&&failed!==source?<Image source={{uri:source}} contentFit="contain" cachePolicy="memory-disk" recyclingKey={source} style={{width:'100%',height:'100%'}} onError={()=>setFailed(source)}/>:<Text numberOfLines={3} style={{color:'#B9B9BF',fontSize:12,paddingHorizontal:6,textAlign:'center'}}>{work.title}</Text>}
 </View>;
}
