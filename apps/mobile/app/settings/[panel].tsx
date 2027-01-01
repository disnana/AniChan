import {useLocalSearchParams} from 'expo-router';
import {DataScreen,type SettingsPanel} from '../../src/DataScreen';
export default function SettingsPage(){
 const {panel,mode}=useLocalSearchParams<{panel:string;mode?:string}>();
 const selected:SettingsPanel=panel==='sync'||panel==='private'||panel==='backup'||panel==='import'||panel==='notifications'?panel:'menu';
 return <DataScreen panel={selected} initialMode={mode==='history'||mode==='ai'?mode:'backup'}/>;
}
