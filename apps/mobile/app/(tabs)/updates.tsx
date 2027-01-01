import React,{useMemo} from 'react';
import {Page,Header,WorkList,Body} from '../../src/ui';
import {useStore} from '../../src/store';
export default function Updates(){
 const {snapshot}=useStore();const works=useMemo(()=>[...snapshot.works].filter(w=>!!w.updated).sort((a,b)=>b.updated.localeCompare(a.updated)),[snapshot.works]);
 return <Page><Header title="続報" subtitle="更新日順に最新情報を確認"/><WorkList works={works} favorites={snapshot.collection.favorites} head={<Body muted>現在は作品データの更新履歴です。外部データの自動同期や通知は未接続です。</Body>}/></Page>
}
