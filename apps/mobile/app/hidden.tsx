import React from 'react';
import {FlatList,View,Text,StyleSheet} from 'react-native';
import {Page,Button,Empty,usePalette} from '../src/ui';
import {Bar,Banner} from '../src/phone';
import {useStore} from '../src/store';
import {useWorkActions} from '../src/useWorkActions';
import {HIDDEN} from '../src/visibility';

export default function Hidden(){
  const {hidden}=useStore(),{toggle}=useWorkActions(),p=usePalette();
  return <Page>
    <Bar title="興味なし"/>
    <FlatList data={hidden} keyExtractor={w=>w.key}
      contentContainerStyle={{paddingHorizontal:16,paddingBottom:64,flexGrow:1}}
      ListEmptyComponent={<Empty full title="非表示の作品はありません" subtitle="作品を長押しして「興味なし」を選ぶと、ここで再表示できます。"/>}
      renderItem={({item})=>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:14,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.line}}>
          <View style={{width:'32%'}}><Banner work={item}/></View>
          <Text numberOfLines={3} style={{color:p.text,flex:1,fontWeight:'600'}}>{item.title}</Text>
          <Button label="再表示" onPress={()=>toggle(item,HIDDEN)}/>
        </View>}/>
  </Page>;
}
