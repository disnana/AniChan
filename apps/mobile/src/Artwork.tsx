import {phone} from './phone';
import React from 'react';
import {View, Text, type StyleProp,type ViewStyle} from 'react-native';
import {Image} from 'expo-image';
import {workImage,type Work} from './model';
import {rememberRatio,rememberedRatio,ratioClass} from './artwork-ratio';
export function artClass(work:Work):'portrait'|'square'|'landscape'{
 if(!work.image)return 'portrait';
 const cached=rememberedRatio(workImage(work));
 return cached!==undefined?ratioClass(cached):work.imageAspect||'portrait';
}
export function portraitArt(work:Work){return artClass(work)==='portrait'}
export function artRatio(work:Work){const category=artClass(work);return category==='portrait'?2/3:category==='square'?1:16/9}
export function artIntrinsic(work:Work){return rememberedRatio(workImage(work))??artRatio(work)}
export function Artwork({work,style,ratio,radius=6,mode='card',onIntrinsicRatio}:{work:Work;style?:StyleProp<ViewStyle>;ratio?:number;radius?:number;mode?:'card'|'intrinsic';onIntrinsicRatio?:(value:number)=>void}){
 const source=phone||work.image?workImage(work):mode==='intrinsic'?workImage(work):'';
 const [failed,setFailed]=React.useState<string|null>(null);
 const [measured,setMeasured]=React.useState<{src:string;ratio:number}|null>(null);
 const natural=measured?.src===source?measured.ratio:rememberedRatio(source);
 const displayRatio=ratio??(mode==='intrinsic'?(natural??artRatio(work)):artRatio(work));
 return <View style={[{aspectRatio:displayRatio,borderRadius:radius,overflow:'hidden',backgroundColor:'#242426',alignItems:'center',justifyContent:'center'},style]}>
  {source&&failed!==source?<Image source={{uri:source}} contentFit={mode==='intrinsic'?'contain':'cover'} contentPosition="center" cachePolicy="memory-disk" recyclingKey={source} style={{width:'100%',height:'100%'}} onLoad={({source:loaded})=>{const value=rememberRatio(source,loaded.width,loaded.height);if(value!==undefined){if(mode==='intrinsic')setMeasured(old=>old?.src===source&&old.ratio===value?old:{src:source,ratio:value});onIntrinsicRatio?.(value)}}} onError={()=>setFailed(source)}/>:<View style={{gap:5,paddingHorizontal:6,alignItems:'center'}}><Text numberOfLines={3} style={{color:'#D1D1D5',fontSize:12,fontWeight:'600',textAlign:'center'}}>{work.title}</Text><Text numberOfLines={1} style={{color:'#9B9BA0',fontSize:10,textAlign:'center'}}>{source?'画像を取得できません':'公式画像待ち'}</Text></View>}
 </View>;
}

/** Browsing uses a single portrait-sized slot. Horizontal/square official assets
 * retain every pixel, with their caption taking the remaining space instead of bars. */
export function PosterArtwork({work,radius=6}:{work:Work;radius?:number}){
 const src=phone||work.image?workImage(work):'';
 const [loaded,setLoaded]=React.useState<{src:string;ratio:number}|null>(null);
 const actual=loaded?.src===src?loaded.ratio:rememberedRatio(src);
 const category=src?(actual!==undefined?ratioClass(actual):artClass(work)):'portrait';
 const update=(ratio:number)=>setLoaded(prev=>prev?.src===src&&prev.ratio===ratio?prev:{src,ratio});
 if(category==='portrait')return <Artwork work={work} ratio={phone?.705:2/3} radius={radius} onIntrinsicRatio={update}/>;
 return <View style={{aspectRatio:phone?.705:2/3,borderRadius:radius,overflow:'hidden',backgroundColor:'#2A2A2D'}}>
  <Artwork work={work} mode="intrinsic" ratio={Math.max(1.12,actual??(category==='square'?1:16/9))} radius={0} style={{width:'100%'}} onIntrinsicRatio={update}/>
  <View style={{flex:1,minHeight:0,paddingHorizontal:7,paddingVertical:4,justifyContent:'center',gap:3}}>
   <Text numberOfLines={1} style={{fontSize:10,fontWeight:'600',color:'#B8B8BD'}}>{phone?work.season:'作品画像'}</Text>
   <Text numberOfLines={2} style={{fontSize:12,lineHeight:15,fontWeight:'700',color:'#F5F5F7'}}>{work.title}</Text>
  </View>
 </View>;
}
