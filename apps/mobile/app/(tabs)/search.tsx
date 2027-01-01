import React,{useState,useMemo} from 'react';
import {View} from 'react-native';
import {Page,Header,Field,Pills,Label,WorkList} from '../../src/ui';
import {useStore} from '../../src/store';
import {matchWork} from '../../src/model';
export default function Search(){
 const {snapshot}=useStore(),[query,setQuery]=useState(''),[platform,setPlatform]=useState(''),[fee,setFee]=useState('');
 const results=useMemo(()=>snapshot.works.filter(w=>matchWork(w,query,'',platform,fee)),[snapshot.works,query,platform,fee]);
 return <Page><Header title="検索" subtitle="作品名・ジャンル・配信サービス"/><View style={{paddingHorizontal:20,marginBottom:8}}><Field value={query} onChangeText={setQuery} placeholder="作品やキーワードを探す"/></View><Pills values={['','DMM TV','ABEMA','Prime Video']} value={platform} onChange={setPlatform}/><View style={{marginBottom:10}}><Pills values={['','見放題','見放題予定','都度課金','未発表']} value={fee} onChange={setFee}/></View><WorkList works={results} favorites={snapshot.collection.favorites} head={<Label>{results.length}件の作品</Label>}/></Page>
}
