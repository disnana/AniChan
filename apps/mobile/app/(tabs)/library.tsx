import React,{useState,useMemo} from 'react';
import {View,Text,FlatList,Alert,ScrollView,Pressable} from 'react-native';
import {router} from 'expo-router';
import {Page,Header,WorkList,Empty,Button,Field,usePalette} from '../../src/ui';
import {CategoryTabs,Shelf,MenuRow,SectionHeading} from '../../src/catalog-ui';
import {useStore} from '../../src/store';
import {addCategory,type HistoryEntry} from '../../src/model';
export default function Library(){
 const {snapshot,collection,loaded}=useStore(),[tab,setTab]=useState('favorites'),[all,setAll]=useState(false),[adding,setAdding]=useState(false),[category,setCategory]=useState(''),p=usePalette();
 const c=snapshot.collection;
 const works=useMemo(()=>snapshot.works.filter(w=>tab==='favorites'?c.favorites.includes(w.key):(c.assignments[w.key]||[]).includes(tab.slice(4))),[snapshot.works,c,tab]);
 const hist=[...c.history].reverse();
 function create(){try{collection(x=>addCategory(x,category));setTab('cat:'+category.trim());setAdding(false);setCategory('');setAll(false)}catch(e){Alert.alert('追加できません',String((e as Error).message))}}
 function select(id:string){setTab(id);setAll(false);setAdding(false)}
 const historyRow=(item:HistoryEntry)=><MenuRow title={item.title} detail={(item.provider==='manual'?'手動記録':item.provider)+(item.episode?' · '+item.episode:'')+(item.viewedAt?' · '+item.viewedAt.slice(0,10):'')} onPress={()=>{if(item.workKey&&snapshot.works.some(w=>w.key===item.workKey))router.push({pathname:'/work/[key]',params:{key:item.workKey}});else Alert.alert('視聴履歴',item.title)}}/>;
 return <Page><Header title="マイリスト" action={<Pressable accessibilityRole="button" hitSlop={12} onPress={()=>router.push('/data')}><Text style={{color:p.sub,fontSize:14,fontWeight:'600'}}>データ管理</Text></Pressable>}/>
 <CategoryTabs values={[{id:'favorites',label:'お気に入り'},{id:'history',label:'視聴履歴'},...c.categories.map(n=>({id:'cat:'+n,label:n}))]} value={tab} onChange={select}/>
 {tab==='history'?<FlatList style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" data={hist} keyExtractor={(h,i)=>String(i)} contentContainerStyle={{paddingHorizontal:16,paddingBottom:30}} ListEmptyComponent={<Empty title="まだ履歴がありません" subtitle="作品の詳細で視聴を記録するか、データ管理から履歴を取り込めます。"/>} renderItem={({item})=>historyRow(item)}/>:all||tab.startsWith('cat:')?<WorkList variant="compact" works={works} favorites={c.favorites} head={<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:11}}><Text style={{color:p.sub,fontSize:13}}>{works.length}作品</Text>{all&&<Pressable onPress={()=>setAll(false)}><Text style={{color:p.accent,fontSize:13}}>マイリストへ戻る</Text></Pressable>}</View>} empty={<Empty title="まだ作品がありません" subtitle="作品の詳細からお気に入り・カテゴリに追加できます。"/>}/>:<ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={{paddingTop:20,paddingBottom:30}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
 {works.length?<Shelf title="お気に入り" works={works} favorites={c.favorites} action={()=>setAll(true)}/>:<><SectionHeading title="お気に入り"/><Empty title="まだお気に入りがありません" subtitle="作品の詳細から追加して、あとで確認できます。"/></>}
 <SectionHeading title="視聴履歴" count={hist.length} onPress={()=>select('history')}/>
 {!hist.length?<View style={{paddingHorizontal:16,marginBottom:22}}><Text style={{color:p.sub,fontSize:13,lineHeight:20}}>視聴記録はまだありません。</Text></View>:<View style={{marginHorizontal:16,marginBottom:22}}>{hist.slice(0,3).map((h,i)=><View key={i}>{historyRow(h)}</View>)}</View>}
 <SectionHeading title="リスト・データ管理"/>
 <View style={{paddingHorizontal:16}}><MenuRow title="新しいカテゴリを作成" onPress={()=>setAdding(v=>!v)}/>{adding&&<View style={{gap:8,marginVertical:10}}><Field value={category} onChangeText={setCategory} placeholder="カテゴリ名"/><Button label="追加" primary disabled={!category.trim()||!loaded} onPress={create}/></View>}<MenuRow title="バックアップ・同期" detail="データ管理を開く" onPress={()=>router.push('/data')}/></View>
 </ScrollView>}
 </Page>
}
