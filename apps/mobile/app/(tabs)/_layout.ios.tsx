import {phone} from '../../src/phone';
import React from 'react';
import {NativeTabs} from 'expo-router/native-tabs';
import {usePalette} from '../../src/ui';

/** iOS uses UIKit's system tab bar (including the floating glass appearance on supported OS). */
export default function IOSTabLayout(){
 const p=usePalette();
 return <NativeTabs tintColor={phone?p.text:p.accent} iconColor={{default:phone?p.text:p.sub,selected:phone?p.text:p.accent}} labelStyle={{default:{color:phone?p.text:p.sub},selected:{color:phone?p.text:p.accent}}} backgroundColor={phone?undefined:p.surface} blurEffect={phone?'systemChromeMaterialDark':undefined} minimizeBehavior="never">
  <NativeTabs.Trigger name="index" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf={{default:'house',selected:'house.fill'}}/>
   <NativeTabs.Trigger.Label>ホーム</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
  <NativeTabs.Trigger name="search" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf="magnifyingglass"/>
   <NativeTabs.Trigger.Label>検索</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
  <NativeTabs.Trigger name="library" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf={phone?{default:'person',selected:'person.fill'}:{default:'bookmark',selected:'bookmark.fill'}}/>
   <NativeTabs.Trigger.Label>{phone?'マイページ':'マイリスト'}</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
  <NativeTabs.Trigger name="updates" contentStyle={{backgroundColor:p.bg}}>
   <NativeTabs.Trigger.Icon sf={{default:'clock',selected:'clock.fill'}}/>
   <NativeTabs.Trigger.Label>続報</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
 </NativeTabs>
}
