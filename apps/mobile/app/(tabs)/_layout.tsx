import React from 'react';
import {StyleSheet,type ColorValue} from 'react-native';
import {Tabs} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {usePalette} from '../../src/ui';
import {Icon} from '../../src/Icon';
type Name='home'|'search'|'library'|'updates';
const icon=(name:Name)=>(props:{color:ColorValue;focused:boolean})=><Icon name={name} color={props.color} focused={props.focused} size={24}/>;
export default function TabLayout(){
 const p=usePalette(),insets=useSafeAreaInsets();
 return <Tabs screenOptions={{
  headerShown:false,
  tabBarStyle:{backgroundColor:p.surface,borderTopColor:p.line,borderTopWidth:StyleSheet.hairlineWidth,height:54+insets.bottom,paddingTop:5,paddingBottom:insets.bottom},
  tabBarActiveTintColor:p.accent,tabBarInactiveTintColor:p.sub,
  tabBarLabelPosition:'below-icon',tabBarLabelStyle:{fontSize:10.5,fontWeight:'600',lineHeight:14},
  tabBarIconStyle:{width:24,height:24},tabBarItemStyle:{paddingVertical:0},
  tabBarHideOnKeyboard:true
 }}>
 <Tabs.Screen name="index" options={{title:'ホーム',tabBarIcon:icon('home')}}/>
 <Tabs.Screen name="search" options={{title:'検索',tabBarIcon:icon('search')}}/>
 <Tabs.Screen name="library" options={{title:'マイリスト',tabBarIcon:icon('library')}}/>
 <Tabs.Screen name="updates" options={{title:'続報',tabBarIcon:icon('updates')}}/>
 </Tabs>
}
