import React,{useMemo} from 'react';
import {Page,Header,WorkList,Body} from '../../src/ui';
import {useStore} from '../../src/store';
export default function Updates(){
 const {snapshot}=useStore();const works=useMemo(()=>[...snapshot.works].filter(w=>!!w.updated).sort((a,b)=>b.updated.localeCompare(a.updated)),[snapshot.works]);
 return <Page><Header title="続報" subtitle="更新日順に最新情報を確認"/><WorkList variant="update" works={works} favorites={snapshot.collection.favorites} head={<Body muted>確認日の新しい作品から表示しています。</Body>}/></Page>
}
