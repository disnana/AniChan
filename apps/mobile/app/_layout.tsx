import React from 'react';
import {Stack} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {StoreProvider} from '../src/store';
import {usePalette} from '../src/ui';
export default function RootLayout(){
 const p=usePalette();
 return <StoreProvider><StatusBar style={p.dark?'light':'dark'}/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:p.bg}}}><Stack.Screen name="(tabs)"/><Stack.Screen name="work/[key]" options={{presentation:'modal'}}/><Stack.Screen name="data" options={{presentation:'modal'}}/></Stack></StoreProvider>;
}
