import React from 'react';
import {Text,type ColorValue} from 'react-native';
import {Tabs} from 'expo-router';
import {usePalette} from '../../src/ui';
const icon=(glyph:string)=>(props:{color:ColorValue;focused:boolean})=><Text style={{color:props.color,fontSize:23,fontWeight:props.focused?'800':'500',lineHeight:27}}>{glyph}</Text>;
export default function TabLayout(){const p=usePalette();return <Tabs screenOptions={{headerShown:false,tabBarStyle:{backgroundColor:p.surface,borderTopColor:p.line},tabBarActiveTintColor:p.accent,tabBarInactiveTintColor:p.sub,tabBarLabelStyle:{fontSize:11,fontWeight:'600'},tabBarHideOnKeyboard:true}}>
 <Tabs.Screen name="index" options={{title:'ホーム',tabBarIcon:icon('⌂')}}/>
 <Tabs.Screen name="search" options={{title:'検索',tabBarIcon:icon('⌕')}}/>
 <Tabs.Screen name="library" options={{title:'マイリスト',tabBarIcon:icon('♡')}}/>
 <Tabs.Screen name="updates" options={{title:'続報',tabBarIcon:icon('◷')}}/>
 </Tabs>}
