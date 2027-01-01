import React from 'react';
import {Stack} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {StoreProvider} from '../src/store';
import {NotificationProvider} from '../src/NotificationSettings';
import {PublicSheetProvider} from '../src/PublicSheetPanel';
import {usePalette} from '../src/ui';
export default function RootLayout(){
 const p=usePalette();
 return <StoreProvider><PublicSheetProvider><NotificationProvider>
   <StatusBar style={p.dark?'light':'dark'}/>
   <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:p.bg},gestureEnabled:true,fullScreenGestureEnabled:false}}>
     <Stack.Screen name="(tabs)"/>
     <Stack.Screen name="work/[key]"/>
     <Stack.Screen name="data"/>
     <Stack.Screen name="works/[filter]" options={{gestureEnabled:true,fullScreenGestureEnabled:false}}/>
   </Stack>
 </NotificationProvider></PublicSheetProvider></StoreProvider>;
}
