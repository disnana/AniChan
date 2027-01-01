import React,{useState} from 'react';
import {View,Text,ScrollView,Image,Pressable,Alert} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {useStore} from '../../src/store';
import {Page,Button,Section,Body,Label,Pill,openURL,usePalette,Empty,Field} from '../../src/ui';
import {thumbnail,setFavorite,toggleCategory,mergeHistory,type Provider,providers,reminderChoices} from '../../src/model';
import Player from '../../src/Player';
export default function Detail(){
 const {key}=useLocalSearchParams<{key:string}>(),{snapshot,collection,loaded}=useStore(),p=usePalette();
 const w=snapshot.works.find(v=>v.key===key);
 const [play,setPlay]=useState(false),[broken,setBroken]=useState(false),[episode,setEpisode]=useState(''),[provider,setProvider]=useState<Provider>('manual');
 if(!w)return <Page><Button label="閉じる" onPress={()=>router.back()}/><Empty title="作品が見つかりません" subtitle="一覧に戻ってください。"/></Page>;
 const c=snapshot.collection,fav=c.favorites.includes(w.key),poster=thumbnail(w.pv);
 function modify(fn:Parameters<typeof collection>[0]){try{collection(fn)}catch(e){Alert.alert('保存できません',(e as Error).message)}}
 function record(){modify(old=>({...old,history:mergeHistory(old.history,[{workKey:w!.key,title:w!.title,provider,episode:episode.trim()||undefined,viewedAt:new Date().toISOString()}])}));setEpisode('')}
 return <Page><View style={{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:20,paddingVertical:8}}><Button label="閉じる" onPress={()=>router.back()}/><Button label={fav?'♥ お気に入り':'♡ お気に入り'} primary={fav} disabled={!loaded} onPress={()=>modify(c=>setFavorite(c,w.key,!fav))}/></View><ScrollView contentContainerStyle={{paddingHorizontal:20,paddingBottom:40,gap:15,maxWidth:850,width:'100%',alignSelf:'center'}}>
 {w.pv&&poster&&!broken&&!play&&<Pressable accessibilityRole="button" accessibilityLabel="公式PVプレイヤーを開く" onPress={()=>setPlay(true)} style={{borderRadius:18,overflow:'hidden'}}><Image source={{uri:poster}} resizeMode="contain" style={{width:'100%',aspectRatio:16/9,backgroundColor:'#17181D'}} onError={()=>setBroken(true)}/><View style={{position:'absolute',top:0,bottom:0,left:0,right:0,alignItems:'center',justifyContent:'center',backgroundColor:'#0003'}}><View style={{paddingVertical:12,paddingHorizontal:18,borderRadius:28,backgroundColor:'#000B'}}><Text style={{color:'#FFF',fontWeight:'800',fontSize:18}}>▶ 公式PV</Text></View></View></Pressable>}
 {play&&w.pv&&<View style={{borderRadius:18,overflow:'hidden'}}><Player id={w.pv}/></View>}
 {w.pv&&<Button label="YouTubeで公式PVを開く" onPress={()=>void openURL('https://www.youtube.com/watch?v='+w.pv)}/>}
 <View style={{gap:7}}><Text style={{color:p.accent,fontWeight:'700',fontSize:13}}>{w.season}アニメ · {w.type}</Text><Text style={{fontWeight:'800',fontSize:26,lineHeight:35,color:p.text}}>{w.title}</Text><Body muted>{w.genre||'ジャンル未確認'}</Body></View>
 <Section><Label>放送・配信情報</Label><Body>{w.air||'未発表'}</Body><Text style={{color:p.green,fontWeight:'700'}}>DMM TV · {w.status||'未確認'}</Text><Body>{w.dmm||'未発表'}</Body>{!!w.link&&<Button primary label="DMM TVで作品を開く" onPress={()=>void openURL(w.link)}/>}<Label>その他の配信先</Label><Body>{w.other||'確認中'}</Body>{w.other.includes('ABEMA')&&<Button label="ABEMAで探す" onPress={()=>void openURL('https://abema.tv/search?q='+encodeURIComponent(w.title))}/>}
 {w.other.includes('Prime Video')&&<Button label="Prime Videoで探す" onPress={()=>void openURL('https://www.amazon.co.jp/s?k='+encodeURIComponent(w.title)+'&i=instant-video')}/>}
 {!!w.official&&<Button label="作品公式サイト" onPress={()=>void openURL(w.official)}/>}<Body muted>確認日: {w.updated||'未確認'}</Body></Section>
 <Section><Label>マイリストのカテゴリ</Label>{c.categories.length===0?<Body muted>マイリスト画面で新しいカテゴリを作れます。</Body>:<View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{c.categories.map(n=><Pill key={n} label={n} selected={(c.assignments[w.key]||[]).includes(n)} onPress={()=>modify(x=>toggleCategory(x,w.key,n))}/>)}</View>}
 <Label>通知希望（端末内メモ）</Label><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{reminderChoices.map(s=><Pill key={s} label={s} selected={(c.reminders[w.key]||'通知なし')===s} onPress={()=>modify(x=>({...x,reminders:{...x.reminders,[w.key]:s}}))}/>)}</View><Body muted>通知希望は保存するだけです。自動プッシュ通知は未接続です。</Body></Section>
 <Section><Label>視聴を記録する</Label><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{providers.map(v=><Pill key={v} label={v==='manual'?'手動':v} selected={provider===v} onPress={()=>setProvider(v)}/>)}</View><Field value={episode} onChangeText={setEpisode} placeholder="話数（任意）"/><Button label="視聴済みとして記録" primary disabled={!loaded} onPress={record}/></Section></ScrollView></Page>
}
