import assert from 'node:assert/strict';
import test from 'node:test';
import {empty,initialSnapshot} from '../src/model.ts';
import {NOTIFICATION_OWNER,MAX_ANI_NOTIFICATIONS,parseExactJst,planNotifications,reconcileNotificationPlan,workNotificationDate} from '../src/notification-plan.ts';
const work = (key='w', patch={}) => ({
  id: 1, key, title:'テストアニメ',season:'冬',type:'TVアニメ',status:'見放題予定',
  air:'2027-01-10 22:00:00',dmm:'配信予定／2027-01-13(水) 23:30／毎週水曜順次',
  link:'https://tv.dmm.com/example',other:'',genre:'',official:'',updated:'2027-01-01',...patch,
});
const state = (works,reminders) => ({...initialSnapshot(works),collection:{...empty(),reminders}});
const epoch = value => Date.parse(value);
const early = epoch('2027-01-01T00:00:00Z');

test('an explicit JST datetime does not depend on the system timezone', ()=>{
  const when = epoch('2027-01-13T14:30:00Z');
  for(const raw of ['2027-01-13 23:30:00','2027-01-13T23:30:00+09:00','２０２７年１月１３日（水）２３：３０','DMM配信／2027-01-13(水) 23:30／毎週水曜順次']){
    assert.equal(parseExactJst(raw),when,raw);
  }
});
test('missing year/time, invalid calendar and ambiguous/superseded dates are not guessed', ()=>{
  for(const raw of ['1/13(水) 23:30','2027年冬／1/10(日)23:00 TOKYO MX','2027-01-13','2027-01-13 24:30','2027-02-29 23:30','2027-04-31 23:30','2027-01-13(木) 23:30','未定／2027-01-13 23:30','延期　2027-01-13 23:30','2027-01-13 23:30／2027-01-14 23:30','2027-01-13 23:30／1/14 23:30','2027-01-13T23:30Z','2027-01-13T23:30+08:00','2027-01-13T23:30-09:00','2027-01-13T23:30+09:00:30','2027-01-13 23:30 PST']){
    assert.equal(parseExactJst(raw),undefined,raw);
  }
});
test('choose a confirmed exact DMM date first and label an exact broadcast fallback', ()=>{
  assert.deepEqual(workNotificationDate(work()),{eventAt:epoch('2027-01-13T14:30Z'),source:'DMM TVの配信'});
  assert.deepEqual(workNotificationDate(work('w',{dmm:'配信1/13 23:30'})),{eventAt:epoch('2027-01-10T13:00Z'),source:'放送'});
  assert.deepEqual(workNotificationDate(work('w',{status:'他社独占'})),{eventAt:epoch('2027-01-10T13:00Z'),source:'放送'});
  assert.equal(workNotificationDate(work('w',{air:'2027年冬',dmm:'未発表'})),undefined);
});
test('planning uses explicit opt-ins and never catches up past lead times', ()=>{
  const a = work('a'), b = work('b'), c = work('c'), d = work('d',{air:'未定',dmm:'配信予定'});
  const plan = planNotifications(state([a,b,c,d],{a:'1週間前',b:'前日',c:'通知なし',d:'配信開始',deleted:'配信開始'}),epoch('2027-01-06T15:00Z'));
  assert.deepEqual(plan.items.map(({id,at,source})=>[id,at,source]),[[NOTIFICATION_OWNER+':b',epoch('2027-01-12T14:30:00Z'),'DMM TVの配信']]);
  assert.equal(plan.passed,1);
  assert.equal(plan.unknown,1);
});
test('pending cap keeps earliest notifications deterministically', ()=>{
  const works = Array.from({length:MAX_ANI_NOTIFICATIONS+3},(_,i)=>work(`w-${String(i).padStart(3,'0')}`));
  const snapshot = state(works,Object.fromEntries(works.map(w=>[w.key,'配信開始'])));
  const result = planNotifications(snapshot,early);
  assert.equal(result.items.length,MAX_ANI_NOTIFICATIONS);
  assert.equal(result.overLimit,3);
  assert.equal(result.items[0].id,NOTIFICATION_OWNER+':w-000');
  assert.equal(planNotifications(snapshot,early,-10).items.length,0);
});
const makeDriver = initial => {
  const scheduled = new Map(initial.map(entry=>[entry.identifier,entry]));
  const calls = [];
  const driver = {
    list: async()=>Array.from(scheduled.values()),
    cancel: async id=>{calls.push(['cancel',id]);scheduled.delete(id);},
    schedule: async item=>{
      calls.push(['schedule',item.id]);
      scheduled.set(item.id,{identifier:item.id,data:{owner:NOTIFICATION_OWNER,version:item.version}});
    },
  };
  return {driver,calls,scheduled};
};
test('reconcile idempotently updates and removes owned notifications only', async ()=>{
  const external = {identifier:'other-app-123',data:{owner:'another-project'}};
  const unrelatedPrefix = {identifier:NOTIFICATION_OWNER+':not-owned',data:{owner:'another-project'}};
  const {driver,calls,scheduled}=makeDriver([external,unrelatedPrefix]);
  const snapshot=state([work()],{w:'配信開始'});
  const first=await reconcileNotificationPlan(driver,snapshot,early);
  const id=first.items[0].id;
  assert.deepEqual(calls,[['schedule',id]]);
  await reconcileNotificationPlan(driver,snapshot,early);
  assert.equal(calls.length,1);
  const changed=await reconcileNotificationPlan(driver,state([work('w',{dmm:'2027-01-13 23:35'})],{w:'前日'}),early);
  assert.notEqual(changed.items[0].at,first.items[0].at);
  assert.deepEqual(calls.slice(1),[['cancel',id],['schedule',id]]);
  await reconcileNotificationPlan(driver,undefined,early);
  assert.deepEqual([...scheduled.keys()],[external.identifier,unrelatedPrefix.identifier]);
  assert.deepEqual(calls.at(-1),['cancel',id]);
});
test('failure to cancel does not schedule a duplicate or overwrite another owner', async ()=>{
  const snapshot=state([work('a'),work('b'),work('c')],{a:'前日',b:'配信開始',c:'配信開始'});
  const id = key=>NOTIFICATION_OWNER+':'+key;
  const {driver,calls,scheduled}=makeDriver([
    {identifier:id('a'),data:{owner:NOTIFICATION_OWNER,version:'previous'}},
    {identifier:id('b'),data:{owner:'another-project'}},
  ]);
  driver.cancel = async ()=>{throw Error('Unable to cancel');};
  const result=await reconcileNotificationPlan(driver,snapshot,early);
  assert.equal(result.failed,2);
  assert.deepEqual(calls,[['schedule',id('c')]]);
  assert.equal(scheduled.get(id('b')).data.owner,'another-project');
});
test('other iOS pending jobs are counted toward system limit without being touched', async ()=>{
  const {driver,calls}=makeDriver(Array.from({length:63},(_,i)=>({identifier:'foreign-'+i,data:{}})));
  const snapshot=state([work('a'),work('b')],{a:'配信開始',b:'配信開始'});
  const result=await reconcileNotificationPlan(driver,snapshot,early);
  assert.equal(result.items.length,1);
  assert.equal(result.overLimit,1);
  assert.deepEqual(calls,[['schedule',NOTIFICATION_OWNER+':a']]);
});
