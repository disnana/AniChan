import React from 'react';
import {View,StyleSheet,type ColorValue,type ViewStyle} from 'react-native';

type Name='home'|'search'|'library'|'updates'|'close'|'back';
/** Fixed optical 24×24 vector-like geometry; avoids glyph/font metric differences. */
export function Icon({name,color,focused=false,size=24}:{name:Name;color:ColorValue;focused?:boolean;size?:number}){
 const stroke=focused?2.2:1.8;
 const line=(x:number,y:number,w:number,rotate=0):ViewStyle=>({position:'absolute',left:x,top:y,width:w,height:stroke,backgroundColor:color,borderRadius:stroke/2,transform:[{rotate:rotate+'deg'}]});
 const outline=(x:number,y:number,w:number,h:number,r:number):ViewStyle=>({position:'absolute',left:x,top:y,width:w,height:h,borderRadius:r,borderWidth:stroke,borderColor:color});
 return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
 <View style={[styles.canvas,{transform:[{scale:size/24}]}]}>
 {name==='home'&&<><View style={line(1.7,7,12,-38)}/><View style={line(10.35,7,12,38)}/><View style={[outline(4,9,16,12,2),{borderTopWidth:0}]}/><View style={[outline(9,14,6,7,1),{borderBottomWidth:0}]}/></>}
 {name==='search'&&<><View style={outline(2.5,2.5,14.5,14.5,8)}/><View style={line(14.2,17.3,8.5,45)}/></>}
 {name==='library'&&<><View style={outline(4.5,3,15,18,3)}/><View style={line(8,7.3,8)}/><View style={line(8,11.2,8)}/><View style={line(8,15.1,5.5)}/></>}
 {name==='updates'&&<><View style={outline(2.5,2.5,19,19,10)}/><View style={[line(11.1,8,5.5,90),{left:9.1,top:8.8}]}/><View style={line(11.4,12.3,5,24)}/></>}
 {name==='back'&&<><View style={line(5.5,8,10,-45)}/><View style={line(5.5,14.5,10,45)}/></>}
 {name==='close'&&<><View style={line(5,11,14,45)}/><View style={line(5,11,14,-45)}/></>}
 </View></View>
}
const styles=StyleSheet.create({canvas:{width:24,height:24}});
