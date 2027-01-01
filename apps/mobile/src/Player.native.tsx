import React from 'react';
import {View,ActivityIndicator,Text} from 'react-native';
import {WebView} from 'react-native-webview';
import * as Application from 'expo-application';
import {youtubePlayerSource} from './player-source';
import {Button,openURL,usePalette} from './ui';
export default function Player({id}:{id:string}){
 const p=usePalette(),[failed,setFailed]=React.useState(false);
 if(!/^[\w-]{11}$/.test(id))return null;
 const source=youtubePlayerSource(id,Application.applicationId);
 if(!source)return null;
 return failed?<View style={{padding:20,gap:12,backgroundColor:p.surface2}}><Text style={{color:p.text}}>埋め込み再生を利用できません。</Text><Button label="YouTubeで開く" onPress={()=>void openURL('https://www.youtube.com/watch?v='+id)}/></View>:<View style={{aspectRatio:16/9,minHeight:200,width:'100%',backgroundColor:'#000'}}><WebView source={source} allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction={true} originWhitelist={['https://www.youtube-nocookie.com','https://www.youtube.com']} javaScriptEnabled domStorageEnabled sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} setSupportMultipleWindows={false} startInLoadingState renderLoading={()=> <ActivityIndicator style={{flex:1}}/>} onError={()=>setFailed(true)} onHttpError={()=>setFailed(true)} onShouldStartLoadWithRequest={r=>{try{const u=new URL(r.url);return u.protocol==='https:'&&['www.youtube-nocookie.com','www.youtube.com'].includes(u.hostname)}catch{return false}}}/></View>
}
