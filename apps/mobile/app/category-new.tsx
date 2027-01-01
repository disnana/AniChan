import React,{useState} from 'react';
import {View,Text,Pressable,Alert} from 'react-native';
import {router} from 'expo-router';
import {Page,Field,Button,usePalette} from '../src/ui';
import {Icon} from '../src/Icon';
import {useStore} from '../src/store';
import {addCategory} from '../src/model';
export default function CategoryNew(){
 const p=usePalette(),{loaded,collection}=useStore(),[name,setName]=useState('');
 function create(){try{collection(c=>addCategory(c,name));router.back()}catch(e){Alert.alert('追加できません',(e as Error).message)}}
 return <Page><View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingVertical:10,gap:10}}><Pressable accessibilityRole="button" accessibilityLabel="戻る" onPress={()=>router.back()} hitSlop={10}><Icon name="back" color={p.text}/></Pressable><Text style={{fontSize:20,fontWeight:'700',color:p.text}}>新しいカテゴリ</Text></View><View style={{paddingHorizontal:16,paddingTop:10,gap:14}}><Field value={name} onChangeText={setName} placeholder="カテゴリ名"/><Button primary label="作成" disabled={!loaded||!name.trim()} onPress={create}/></View></Page>
}
