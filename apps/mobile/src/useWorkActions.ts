import {ActionSheetIOS, Alert} from 'react-native';
import {useStore} from './store';
import {toggleCategory, setFavorite, type Work} from './model';
import {HIDDEN, LATER} from './visibility';

export function useWorkActions(){
  const {snapshot,collection,loaded}=useStore();
  const saved=(work:Work)=>snapshot.collection.assignments[work.key]?.includes(LATER)??false;
  function toggle(work:Work,name:string,done?:()=>void){
    try{
      collection(c=>toggleCategory(c,work.key,name));
      done?.();
    }catch(error){Alert.alert('変更できません',(error as Error).message)}
  }
  function menu(work:Work,afterHide?:()=>void){
    if(!loaded)return;
    const favorite=snapshot.collection.favorites.includes(work.key);
    ActionSheetIOS.showActionSheetWithOptions({
      title:work.title,
      message:'「興味なし」にした作品はマイページから再表示できます。',
      options:[saved(work)?'「気になる」から外す':'「気になる」に保存',
        favorite?'お気に入りから外す':'お気に入りに追加','興味なし・非表示','キャンセル'],
      cancelButtonIndex:3,destructiveButtonIndex:2,
    },index=>{
      if(index===0)toggle(work,LATER);
      if(index===1){
        try{collection(c=>setFavorite(c,work.key,!favorite))}
        catch(error){Alert.alert('変更できません',(error as Error).message)}
      }
      if(index===2)toggle(work,HIDDEN,afterHide);
    });
  }
  return {menu,saved,toggle};
}
