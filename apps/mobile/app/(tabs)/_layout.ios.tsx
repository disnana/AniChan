import React from 'react';
import {NativeTabs} from 'expo-router/native-tabs';
import {usePalette} from '../../src/ui';

/** iOS uses UIKit's system tab bar (including the floating glass appearance on supported OS). */
export default function IOSTabLayout(){
 const p=usePalette();
 return <NativeTabs tintColor={p.accent} iconColor={{default:p.sub,selected:p.accent}} labelStyle={{default:{color:p.sub},selected:{color:p.accent}}} backgroundColor={p.surface} minimizeBehavior="never">
  <NativeTabs.Trigger name="index" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf={{default:'house',selected:'house.fill'}}/>
   <NativeTabs.Trigger.Label>ホーム</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
  <NativeTabs.Trigger name="search" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf="magnifyingglass"/>
   <NativeTabs.Trigger.Label>検索</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
  <NativeTabs.Trigger name="library" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf={{default:'bookmark',selected:'bookmark.fill'}}/>
   <NativeTabs.Trigger.Label>マイリスト</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
  <NativeTabs.Trigger name="updates" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf={{default:'clock',selected:'clock.fill'}}/>
   <NativeTabs.Trigger.Label>続報</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
 </NativeTabs>
}
