'use strict';
(()=>{
  const A=window.AniSync,S=window.AniStorage,L=window.aniSyncLocal;
  const $=id=>document.getElementById(id);
  let pending=null,reviewed=null,busy=false,epoch=0,controller=null;
  let pairing=null,session=null,pairBusy=false,pairEpoch=0,pairController=null,pairTimer=null,sessionTimer=null,autoPolling=false;
  const status=message=>{$('syncStatus').textContent=message};
  const googleStatus=message=>{$('googleStatus').textContent=message};
  const credentials=()=>{const base=A.apiBase($('syncBase').value);return A.config(base,$('syncToken').value.trim()||((session&&session.base===base&&session.expiresAt>Date.now())?session.token:''))};
  const same=(a,b)=>!!a&&!!b&&a.base===b.base&&a.token===b.token;
  const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
  const serialized=x=>JSON.stringify(canonical(x));
  function updateButtons(){
    const disabled=busy||pairBusy||!!pairing||!window.isSecureContext;
    $('syncCatalog').disabled=disabled;
    $('syncCollection').disabled=disabled;
    let ready=false;try{ready=!!reviewed&&same(credentials(),reviewed.credentials)}catch{}
    $('syncPush').disabled=disabled||!ready;
    $('syncApply').disabled=disabled;
    $('googleStart').disabled=busy||pairBusy||!!pairing||!!session||!window.isSecureContext;
    $('googlePoll').disabled=busy||pairBusy||!pairing;
    $('googleRevoke').hidden=!session;
    $('googleRevoke').disabled=busy||pairBusy||!session;
  }
  function clearReview(){
    pending=null;$('syncReview').hidden=true;$('syncReviewTitle').textContent='同期内容の確認';
    $('syncReviewSummary').textContent='';$('syncReviewData').textContent='';$('syncReviewDetails').open=false;
  }
  function cancelWork({forgetRevision=false}={}){
    ++epoch;if(controller)controller.abort();controller=null;busy=false;clearReview();
    if(forgetRevision)reviewed=null;
    updateButtons();
  }
  function clearPair(){
    ++pairEpoch;if(pairController)pairController.abort();pairController=null;
    clearTimeout(pairTimer);pairTimer=null;pairBusy=false;pairing=null;autoPolling=false;
    $('googlePairPanel').hidden=true;$('googleVerificationCode').textContent='';$('googleOpen').removeAttribute('href');
    updateButtons();
  }
  function clearSession(){clearTimeout(sessionTimer);sessionTimer=null;session=null;reviewed=null;updateButtons()}
  function resetConnection(){
    clearPair();clearSession();cancelWork({forgetRevision:true});
    googleStatus('接続情報が変更されました。必要に応じて再ログインしてください。');
    status('接続情報が変更されました。サーバーのデータを取得してください。');
  }
  $('syncBase').addEventListener('input',resetConnection);
  $('syncToken').addEventListener('input',resetConnection);
  $('syncDisconnect').onclick=()=>{
    $('syncBase').value='';$('syncToken').value='';
    const hadSession=!!session;clearPair();clearSession();cancelWork({forgetRevision:true});status('接続情報を消去しました。');
    googleStatus(hadSession?'端末内のセッションを消去しました。サーバーでは有効期限まで残る場合があります。':'Googleログインは任意です。');
  };
  $('syncCancel').onclick=()=>{clearReview();updateButtons();status('同期操作を取り消しました。現在のデータは変更されていません。')};
  $('dataDialog').addEventListener('close',()=>{
    const wasBusy=busy,wasPair=!!pairing||pairBusy;cancelWork({forgetRevision:wasBusy});if(wasPair){clearPair();googleStatus('ログイン確認を中断しました。')}if(wasBusy)status('接続処理を中断しました。送信した場合はサーバーのデータを再確認してください。')
  });
  // Do not use browser forms/history/storage to carry credentials.
  // A freshly loaded tab starts disconnected even if a browser offers form autofill.
  $('syncBase').value='';$('syncToken').value='';
  function review(value,title,summary,details,applyLabel){
    pending=value;$('syncReviewTitle').textContent=title;$('syncReviewSummary').textContent=summary;
    $('syncReviewData').textContent=JSON.stringify(details,null,2);$('syncReviewDetails').open=false;
    $('syncApply').textContent=applyLabel;$('syncReview').hidden=false;updateButtons();
    $('syncReview').scrollIntoView({block:'nearest',behavior:'auto'});
  }
  async function run(c,kind,opts,onSuccess){
    const id=++epoch,abort=new AbortController();controller=abort;busy=true;updateButtons();
    const timeout=setTimeout(()=>abort.abort(),20000);
    try{
      const result=await A.request(c,kind,{...opts,signal:abort.signal});
      if(id!==epoch)return;
      onSuccess(result);
    }catch(e){
      if(id!==epoch)return;
      if(e.code==='auth'&&session&&same(c,session)){clearSession();googleStatus('APIセッションが無効です。再度Googleログインしてください。')}
      if(opts.method==='PUT'){
        reviewed=null;status(e.code==='conflict'?e.message:'送信結果を確認できません。サーバーのデータを再取得してから確認してください。');
      }else{status(e.message||'同期処理に失敗しました。')}
    }finally{
      clearTimeout(timeout);
      if(id===epoch){busy=false;controller=null;updateButtons()}
    }
  }
  function check(){
    if(!window.isSecureContext)throw Error('同期にはHTTPSで配信されたアプリが必要です。');
    return credentials();
  }
  function schedulePoll(ms){clearTimeout(pairTimer);if(pairing&&autoPolling)pairTimer=setTimeout(pollPair,ms)}
  async function googleOperation(call,onSuccess,onError){
    const id=++pairEpoch,abort=new AbortController();pairController=abort;pairBusy=true;updateButtons();
    const timeout=setTimeout(()=>abort.abort(),20000);
    try{const result=await call(abort.signal);if(id===pairEpoch)onSuccess(result)}
    catch(e){if(id===pairEpoch)onError(e)}
    finally{clearTimeout(timeout);if(id===pairEpoch){pairBusy=false;pairController=null;updateButtons();if(pairing&&autoPolling)schedulePoll(pairing.pollIntervalSeconds*1000)}}
  }
  function autoCatalog(c){
    clearReview();status('Googleログイン後、作品データを取得しています…');
    run(c,'catalog',{method:'GET'},response=>{
      const next=A.mergeCatalog(L.snapshot().works,response.works);
      status(L.applyCatalog(next)?'同期APIから作品データを取得・統合しました。マイリストは変更していません。':'作品データを保存できませんでした。データ管理から再取得できます。');
    });
  }
  function acceptSession(base,result){
    if(result.expiresAt<=Date.now()){clearPair();googleStatus('APIセッションの期限が切れています。もう一度ログインしてください。');return}
    clearPair();clearSession();$('syncToken').value='';
    session={base,token:result.token,expiresAt:result.expiresAt};
    sessionTimer=setTimeout(()=>{clearSession();cancelWork({forgetRevision:true});googleStatus('APIセッションの期限が切れました。もう一度ログインしてください。')},Math.min(2_147_000_000,result.expiresAt-Date.now()));
    googleStatus('Googleログイン済み（APIセッション有効期限：'+new Date(result.expiresAt).toLocaleString()+'）');
    updateButtons();autoCatalog(session);
  }
  function pollPair(){
    if(!pairing||pairBusy)return;
    clearTimeout(pairTimer);pairTimer=null;
    const p=pairing;
    if(p.expiresAt<=Date.now()){clearPair();googleStatus('ログイン確認の有効期限が切れました。もう一度ログインしてください。');return;}
    googleOperation(signal=>A.pairPoll(p,{signal}),result=>{
      if(result.status==='authorized'){acceptSession(p.base,result);return}
      if(result.status==='denied'){clearPair();googleStatus('Googleログインが許可されませんでした。もう一度ログインしてください。');return}
      googleStatus('Googleの確認画面で端末コードを入力し、アプリに戻ってください。')
    },e=>{
      // An uncertain redemption is not replayed automatically.
      clearPair();googleStatus(e.message+' 必要に応じてログインをやり直してください。');
    });
  }
  $('googleStart').onclick=()=>{
    let base;try{if(!window.isSecureContext)throw Error('GoogleログインにはHTTPSが必要です。');base=A.apiBase($('syncBase').value)}catch(e){googleStatus(e.message);return}
    clearPair();clearReview();reviewed=null;
    googleStatus('Googleログインの準備をしています…');
    googleOperation(signal=>A.pairStart(base,{signal}),p=>{
      if(p.expiresAt<=Date.now()){clearPair();googleStatus('ログイン確認の有効期限が切れました。');return}
      pairing=p;$('googlePairPanel').hidden=false;$('googleVerificationCode').textContent=p.verificationCode;
      $('googleOpen').href=p.authorizationUrl;
      googleStatus('表示された確認コードを控え、「Googleログインを開く」をタップしてください。');
      updateButtons();
    },e=>{clearPair();googleStatus(e.message)});
  };
  // A visible user-initiated link opens an external tab. No popup, WebView, or automatic redirect.
  $('googleOpen').addEventListener('click',e=>{
    if(!pairing||pairing.expiresAt<=Date.now()){e.preventDefault();clearPair();googleStatus('ログイン確認の有効期限が切れました。');return}
    autoPolling=true;schedulePoll(0);
  });
  $('googlePoll').onclick=pollPair;
  $('googleCancel').onclick=()=>{clearPair();googleStatus('ログイン確認を取り消しました。')};
  $('googleRevoke').onclick=()=>{
    if(!session)return;
    const current=session;
    googleStatus('APIセッションを無効化しています…');
    googleOperation(signal=>A.revokeSession(current,{signal}),()=>{
      clearSession();clearReview();googleStatus('APIセッションを無効化しました。Googleアカウント自体からはログアウトしません。');
    },e=>{
      if(e.code==='auth'){clearSession();clearReview();googleStatus('APIセッションは既に無効です。')}
      else googleStatus('セッションを無効化したことを確認できませんでした。再試行してください。');
    });
  };
  $('syncCatalog').onclick=()=>{
    let c;try{c=check()}catch(e){status(e.message);return}
    clearReview();status('作品データを取得しています…');
    run(c,'catalog',{method:'GET'},response=>{
      const old=L.snapshot().works, incoming=response.works, next=A.mergeCatalog(old,incoming);
      const known=new Set(old.map(w=>w.key)), added=incoming.filter(w=>!known.has(w.key)).length;
      review({kind:'catalog',credentials:c,old:serialized(old),next},'取得した作品データ',
        'サーバー：'+incoming.length+'作品\n新規：'+added+'作品\n同じIDは内容を更新（既存PVはサーバーにない場合保持）\n端末：'+old.length+' → '+next.length+'作品\n未収録の既存作品は残します。',incoming,'端末に取り込む');
      status('作品データを取得しました。取り込む前に内容を確認してください。');
    });
  };
  $('syncCollection').onclick=()=>{
    let c;try{c=check()}catch(e){status(e.message);return}
    clearReview();reviewed=null;status('サーバーのマイリストを取得しています…');
    run(c,'collection',{method:'GET'},response=>{
      const old=L.snapshot().collection;
      const next=S.mergeCollection(old,response.collection);
      review({kind:'collection',credentials:c,old:serialized(old),next,revision:response.revision,remote:response.collection},
        'サーバーのマイリストを確認',
        'サーバーのリビジョン：'+response.revision+'\n'+A.changes(old,next)+'\nお気に入り・カテゴリ・履歴を統合します。同じ作品の通知希望はサーバー側に値があればそちらを優先します。',
        response.collection,'端末と統合する');
      status('サーバーのマイリストを取得しました。統合する前に内容を確認してください。');
    });
  };
  $('syncPush').onclick=()=>{
    let c;try{c=check()}catch(e){status(e.message);return}
    if(!reviewed||!same(c,reviewed.credentials)){reviewed=null;updateButtons();status('先にサーバーのマイリストを取得して統合してください。');return}
    const local=L.snapshot().collection;
    clearReview();
    review({kind:'push',credentials:c,old:serialized(local),next:local,revision:reviewed.revision},
      '送信するマイリストを確認',
      'サーバーのリビジョン：'+reviewed.revision+'\n端末の現在のマイリストでサーバー側を更新します。\n'+A.changes(reviewed.remote,local)+'\nこの操作はマイリスト・カテゴリ・通知希望・視聴履歴の送信を伴います。作品カタログは送信しません。',
      local,'サーバーへ送信する');
    status('内容を確認後、送信を選択してください。');
  };
  $('syncApply').onclick=()=>{
    const p=pending;if(!p||busy)return;
    let c;try{c=check()}catch(e){status(e.message);clearReview();return}
    if(!same(c,p.credentials)){resetConnection();return}
    const snapshot=L.snapshot();
    if(serialized(p.kind==='catalog'?snapshot.works:snapshot.collection)!==p.old){
      clearReview();status('確認後に端末のデータが変更されました。もう一度確認してください。');return;
    }
    if(p.kind==='catalog'){
      if(L.applyCatalog(p.next)){clearReview();status('作品データを端末に取り込みました。')}
    }else if(p.kind==='collection'){
      if(L.applyCollection(p.next)){
        // This revision is earned only after the exact remote version was previewed and merged.
        reviewed={credentials:c,revision:p.revision,remote:p.remote};
        clearReview();status('サーバーのマイリストを端末と統合しました。送信する場合は内容を再確認してください。');
      }
    }else if(p.kind==='push'){
      if(!reviewed||reviewed.revision!==p.revision||!same(c,reviewed.credentials)){
        reviewed=null;clearReview();updateButtons();status('サーバーのマイリストを再取得して確認してください。');return
      }
      clearReview();status('マイリストを送信しています…');
      run(c,'collection',{method:'PUT',collection:p.next,revision:p.revision},response=>{
        if(response.revision<=p.revision||serialized(response.collection)!==serialized(p.next)){
          reviewed=null;status('サーバーに保存された内容を再取得して確認してください。');
          return;
        }
        reviewed={credentials:c,revision:response.revision,remote:response.collection};
        status('マイリストの送信が完了しました（リビジョン '+response.revision+'）。');
      });
    }
    updateButtons();
  };
  updateButtons();
})();
