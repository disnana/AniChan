import React,{useState,useMemo} from 'react';
import {View,Text,FlatList,Alert,ScrollView} from 'react-native';
import {router} from 'expo-router';
import {Page,Header,Pill,Label,WorkList,Empty,Button,Field,Section,Body,usePalette} from '../../src/ui';
import {useStore} from '../../src/store';
import {addCategory} from '../../src/model';
export default function Library(){
 const {snapshot,collection,loaded}=useStore(),[tab,setTab]=useState('favorites'),[category,setCategory]=useState(''),p=usePalette();
 const c=snapshot.collection;
 const works=useMemo(()=>snapshot.works.filter(w=>tab==='favorites'?c.favorites.includes(w.key):(c.assignments[w.key]||[]).includes(tab.slice(4))),[snapshot.works,c,tab]);
 const hist=[...c.history].reverse();
 function create(){try{collection(x=>addCategory(x,category));setTab('cat:'+category.trim());setCategory('')}catch(e){Alert.alert('追加できません',String((e as Error).message))}}
 const head=<View style={{gap:12}}><Label>カテゴリ</Label><View style={{flexDirection:'row',gap:8,alignItems:'center'}}><View style={{flex:1}}><Field value={category} onChangeText={setCategory} placeholder="新規カテゴリ名"/></View><Button label="追加" onPress={create} disabled={!category.trim()||!loaded}/></View><Label>{tab==='favorites'?'お気に入り':tab.slice(4)} · {works.length}件</Label></View>
 return <Page><Header title="マイリスト" subtitle={c.favorites.length+'件のお気に入り'} action={<Button label="データ管理" onPress={()=>router.push('/data')}/>}/><View style={{marginBottom:12}}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingHorizontal:20,paddingVertical:4}}>{[{id:'favorites',label:'お気に入り'},{id:'history',label:'視聴履歴'},...c.categories.map(n=>({id:'cat:'+n,label:n}))].map(t=><Pill key={t.id} label={t.label} selected={tab===t.id} onPress={()=>setTab(t.id)}/>)}</ScrollView></View>{tab==='history'?<FlatList data={hist} keyExtractor={(h,i)=>String(i)} contentContainerStyle={{paddingHorizontal:20,paddingBottom:24,gap:10}} ListEmptyComponent={<Empty title="まだ履歴がありません" subtitle="作品の詳細で視聴を記録するか、データ管理から履歴を取り込めます。"/>} renderItem={({item})=><Section><Text style={{color:p.text,fontWeight:'700',fontSize:16}}>{item.title}</Text><Body muted>{item.provider==='manual'?'手動記録':item.provider}{item.episode?' · '+item.episode:''}{item.viewedAt?' · '+item.viewedAt.slice(0,10):''}</Body></Section>}/>:<WorkList works={works} favorites={c.favorites} head={head} empty={<Empty title="まだ作品がありません" subtitle="作品の詳細からお気に入り・カテゴリに追加できます。"/>}/>}</Page>
}
