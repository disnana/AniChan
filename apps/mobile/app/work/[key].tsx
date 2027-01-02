import {customCategories} from '../../src/visibility';
import {phone} from '../../src/phone';
import {PhoneDetail} from '../../src/PhoneDetail';
import React,{useState} from 'react';
import {View,Text,ScrollView,Pressable,Alert,Platform,StyleSheet} from 'react-native';
import {Image} from 'expo-image';
import {router,useLocalSearchParams} from 'expo-router';
import {useStore} from '../../src/store';
import {Page,Button,Body,Label,Pill,openURL,usePalette,Empty,Field} from '../../src/ui';
import {thumbnail,setFavorite,toggleCategory,mergeHistory,type Provider,providers,reminderChoices} from '../../src/model';
import {Artwork,artIntrinsic} from '../../src/Artwork';
import {ratioClass} from '../../src/artwork-ratio';
import {Icon} from '../../src/Icon';
import Player from '../../src/Player';
export default function Detail(){
 const {key}=useLocalSearchParams<{key:string}>(),{snapshot,collection,loaded}=useStore(),p=usePalette();
 const w=snapshot.works.find(v=>v.key===key||v.editionRows?.some(row=>row.key===key));
 const [actualArt,setActualArt]=useState<{key:string;ratio:number}|null>(null);
 const [play,setPlay]=useState(false),[broken,setBroken]=useState(false),[episode,setEpisode]=useState(''),[provider,setProvider]=useState<Provider>('manual');
 if(!w)return <Page><Button label="閉じる" onPress={()=>router.back()}/><Empty title="作品が見つかりません" subtitle="一覧に戻ってください。"/></Page>;
 const portrait=ratioClass(actualArt?.key===w.key?actualArt.ratio:artIntrinsic(w))==='portrait';
 const updateArt=(ratio:number)=>setActualArt(old=>old?.key===w.key&&old.ratio===ratio?old:{key:w.key,ratio});
 const c=snapshot.collection,fav=c.favorites.includes(w.key),poster=thumbnail(w.pv);
 const title=<View style={{flex:1,minWidth:0,gap:5}}><Text style={{color:p.sub,fontWeight:'600',fontSize:12}}>{w.season} · {w.type}</Text><Text style={{fontWeight:'700',fontSize:20,lineHeight:28,color:p.text}}>{w.title}</Text><Text style={{color:p.sub,fontSize:13,lineHeight:18}}>{w.genre||'ジャンル未確認'}</Text></View>;
 function modify(fn:Parameters<typeof collection>[0]){try{collection(fn)}catch(e){Alert.alert('保存できません',(e as Error).message)}}
 function record(){modify(old=>({...old,history:mergeHistory(old.history,[{workKey:w!.key,title:w!.title,provider,episode:episode.trim()||undefined,viewedAt:new Date().toISOString()}])}));setEpisode('')}
 function External({label,url}:{label:string;url:string}){return <Pressable accessibilityRole="link" onPress={()=>void openURL(url)} style={{minHeight:40,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:p.line}}><Text style={{color:p.text,fontSize:14,fontWeight:'500'}}>{label}</Text><Text style={{color:p.sub,fontSize:16}}>↗</Text></Pressable>}
 const row={borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:p.line,paddingTop:14,gap:9} as const;
 const info=( <View style={row}><Text style={{color:p.text,fontSize:16,fontWeight:'700'}}>配信先・作品情報</Text><Body>{w.other||'確認中'}</Body>{w.other.includes('ABEMA')&&<External label="ABEMAで探す" url={'https://abema.tv/search?q='+encodeURIComponent(w.title)}/>}
 {w.other.includes('Prime Video')&&<External label="Prime Videoで探す" url={'https://www.amazon.co.jp/s?k='+encodeURIComponent(w.title)+'&i=instant-video'}/>}
 {!!w.official&&<External label="作品公式サイト" url={w.official}/>}<Text style={{color:p.sub,fontSize:11}}>確認日: {w.updated||'未確認'}</Text></View>
);
 const categories=phone?customCategories(c.categories):c.categories;
 const library=( <View style={row}><Text style={{color:p.text,fontSize:16,fontWeight:'700'}}>マイリスト</Text>{categories.length===0?<Body muted>マイリスト画面でカテゴリを作れます。</Body>:<View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{categories.map(n=><Pill key={n} label={n} selected={(c.assignments[w.key]||[]).includes(n)} onPress={()=>modify(x=>toggleCategory(x,w.key,n))}/>)}</View>}
 <Label>通知希望</Label><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{reminderChoices.map(s=><Pill key={s} label={s} selected={(c.reminders[w.key]||'通知なし')===s} onPress={()=>modify(x=>({...x,reminders:{...x.reminders,[w.key]:s}}))}/>)}</View><Body muted>通知設定がONで確定日時がある場合に端末内で通知します。リアルタイムの続報通知は未対応です。</Body></View>
);
 const recordPanel=( <View style={row}><Text style={{color:p.text,fontSize:16,fontWeight:'700'}}>視聴を記録する</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{providers.map(v=><Pill key={v} label={v==='manual'?'手動':v} selected={provider===v} onPress={()=>setProvider(v)}/>)}</View><Field value={episode} onChangeText={setEpisode} placeholder="話数（任意）"/><Button label="視聴済みとして記録" primary disabled={!loaded} onPress={record}/></View>
);
 if(phone)return <Page><PhoneDetail key={w.key} work={w} favorite={fav} toggle={()=>modify(c=>setFavorite(c,w.key,!fav))}
 info={<><Body>配信：{w.dmm||'未発表'}</Body><Body muted>放送：{w.air||'未発表'}</Body>{info}</>}
 library={library} record={recordPanel}/></Page>;
 return <Page>
 <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:16,paddingVertical:6}}>
  <Pressable accessibilityRole="button" accessibilityLabel="戻る" onPress={()=>router.back()} hitSlop={6} style={{width:36,height:36,borderRadius:18,backgroundColor:p.surface2,alignItems:'center',justifyContent:'center'}}><Icon name="back" size={23} color={p.text}/></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={fav?'お気に入りから外す':'お気に入りに追加'} accessibilityState={{selected:fav,disabled:!loaded}} disabled={!loaded} onPress={()=>modify(c=>setFavorite(c,w.key,!fav))} hitSlop={6} style={{width:36,height:36,borderRadius:18,backgroundColor:p.surface2,alignItems:'center',justifyContent:'center'}}><Text style={{color:fav?p.accent:p.text,fontSize:22,lineHeight:26}}>{fav?'♥':'♡'}</Text></Pressable>
 </View>
 <ScrollView contentContainerStyle={{paddingHorizontal:16,paddingBottom:40,gap:16,maxWidth:760,width:'100%',alignSelf:'center'}}>
 {!!w.image&&(!portrait?<View style={{gap:9}}><Artwork work={w} mode="intrinsic" radius={5} onIntrinsicRatio={updateArt}/>{title}</View>:<View style={{flexDirection:'row',alignItems:'center',gap:15}}><Artwork work={w} mode="intrinsic" style={{width:120}} onIntrinsicRatio={updateArt}/>{title}</View>)}
 {!w.image&&<>{w.pv&&poster&&!broken&&!play&&<Pressable accessibilityRole="button" accessibilityLabel="公式PVプレイヤーを開く" onPress={()=>setPlay(true)} style={{borderRadius:5,overflow:'hidden'}}><Image source={{uri:poster}} contentFit="contain" cachePolicy="memory-disk" style={{width:'100%',aspectRatio:16/9,backgroundColor:'#17181D'}} onError={()=>setBroken(true)}/><View style={{position:'absolute',top:0,bottom:0,left:0,right:0,alignItems:'center',justifyContent:'center'}}><View style={{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',backgroundColor:'#000B'}}><Text style={{color:'#FFF',fontWeight:'700',fontSize:20}}>▶</Text></View></View></Pressable>}{play&&w.pv&&<View style={{borderRadius:5,overflow:'hidden'}}><Player id={w.pv}/></View>}{title}</>}
 <View style={{gap:6}}>
  <Text style={{color:p.sub,fontSize:12}}>DMM TV · <Text style={{color:w.status.includes('見放題')?p.green:p.text,fontWeight:'700'}}>{w.status||'未確認'}</Text></Text>
  {!!w.link&&<Button primary label="DMM TVで作品を開く" onPress={()=>void openURL(w.link)}/>}
  <Body>配信：{w.dmm||'未発表'}</Body><Body muted>放送：{w.air||'未発表'}</Body>
 </View>
 {w.pv&&<View style={row}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{color:p.text,fontSize:16,fontWeight:'700'}}>公式PV</Text><Pressable accessibilityRole="link" onPress={()=>void openURL('https://www.youtube.com/watch?v='+w.pv)} hitSlop={8}><Text style={{color:p.sub,fontSize:12}}>YouTube ↗</Text></Pressable></View>
 {!!w.image&&(play?<View style={{borderRadius:5,overflow:'hidden'}}><Player id={w.pv}/></View>:poster&&!broken?<Pressable accessibilityRole="button" accessibilityLabel="公式PVプレイヤーを開く" onPress={()=>setPlay(true)} style={{borderRadius:5,overflow:'hidden'}}><Image source={{uri:poster}} contentFit="contain" cachePolicy="memory-disk" style={{width:'100%',aspectRatio:16/9,backgroundColor:'#17181D'}} onError={()=>setBroken(true)}/><View style={{position:'absolute',top:0,bottom:0,left:0,right:0,alignItems:'center',justifyContent:'center'}}><View style={{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',backgroundColor:'#000B'}}><Text style={{color:'#FFF',fontWeight:'700',fontSize:20}}>▶</Text></View></View></Pressable>:<Button label="公式PVを開く" onPress={()=>setPlay(true)}/>)}
 </View>}
 {info}{library}{recordPanel}
 </ScrollView></Page>
}
