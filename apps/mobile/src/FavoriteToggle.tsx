import React from 'react';
import {Pressable,Text,Alert} from 'react-native';
import {useStore} from './store';
import {setFavorite} from './model';
export function FavoriteToggle({workKey,title,favorite,color='#FFFFFF',backgroundColor='rgba(0,0,0,.68)'}:{workKey:string;title:string;favorite:boolean;color?:string;backgroundColor?:string}){
 const {collection,loaded}=useStore();
 return <Pressable accessibilityRole="button" accessibilityLabel={title+(favorite?'をお気に入りから外す':'をお気に入りに追加')} accessibilityState={{selected:favorite,disabled:!loaded}} disabled={!loaded} hitSlop={5} onPress={()=>{try{collection(c=>setFavorite(c,workKey,!c.favorites.includes(workKey)))}catch(e){Alert.alert('保存できません',(e as Error).message)}}} style={({pressed})=>({width:34,height:34,borderRadius:17,justifyContent:'center',alignItems:'center',backgroundColor,opacity:pressed?.65:1})}><Text style={{fontSize:21,fontWeight:'500',lineHeight:24,color}}>{favorite?'♥':'♡'}</Text></Pressable>
}
