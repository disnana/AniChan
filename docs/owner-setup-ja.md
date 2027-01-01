# アニちゃん：初回セットアップ

この手順はWeb/PWAとExpo Goのコード・同期APIが準備できた後、本人のアカウントへの接続だけを行うためのものです。いままでの初期実装は設定なしで動作します。同期しないならCloudflare/Googleの設定は不要です。

## 1. Expo Goでアニちゃんを開く（必要）

マネーちゃんと同じ「Expoアカウントに更新を紐付け、Expo Goから開く」方式です。iOS向けIPAの作成やApple Developer有料登録は今回の方式には含めません。

1. [Expo Dashboard](https://expo.dev/) に、マネーちゃんを使っているアカウントでログインします。
2. AniChan専用のプロジェクトを作成し、slugを `anichan`、アカウントを自分の既存アカウントにします。マネーちゃんのプロジェクトIDを再利用しないでください。利用者の範囲を本人に限定できることを確認します。
3. プロジェクトのProject ID（UUID）と所有アカウント名を確認。
4. [AniChanのActions variables](https://github.com/disnana/AniChan/settings/variables/actions) に `EXPO_PROJECT_ID` を登録。現在の専用プロジェクト所有者は配信時に `disnanas-team` と確認できたため、配信ワークフローにその値を設定済みです。ローカル開発や別の所有者のフォークでは環境変数 `EXPO_OWNER` に正しい所有者slugを指定できます。
5. 同じExpoアカウントのアクセストークンを用意し、[AniChanのActions secrets](https://github.com/disnana/AniChan/settings/secrets/actions) に `EXPO_TOKEN` を登録。トークンはこの欄以外に貼らない。可能ならAniChan管理専用の権限に限定し、不要になったら失効。
6. Expo Updateの `preview` channelを専用プロジェクトに設定します。
7. [Actions](https://github.com/disnana/AniChan/actions) から **Publish private Expo Go preview** を開く。本人限定のプロジェクトであることを確認して入力欄にチェックし、mainでRun workflow。成功を確認します。
8. iPhoneのExpo Goを同じアカウントで開き、AniChanのプロジェクト/更新を選んで起動します。Dashboardのプレビュー用QRからも起動できます。実機で表示・動画埋め込み・保存を確認します。

設定前にできるコード検証は済ませていますが、Expo側に更新が公開されたことやiPhoneで起動したことは、上記完了後に実際の画面で確認が必要です。Expo SDK 58の実機側互換性も確認します。

## 2. Google Sheetsの作品データ＋端末間同期（必要な場合のみ）

Googleログイン・スマホからの導入を希望する場合は、[Googleログインと非公開シートの接続手順](google-owner-setup-ja.md) を先に参照してください。以下はCLIでの従来のトークン方式です。

同期不要なら、非公開のWeb版およびExpo Go版ではJSON取り込み・端末内保存だけで利用できます。

### Google

1. Google Cloud Consoleで専用プロジェクト（既存の他用途プロジェクトと分けても可）を作成し、Google Sheets APIを有効にします。
2. 専用サービスアカウントを作成します。GCP全体の編集権限やDrive全体のアクセス権限を付ける必要はありません。
3. 非公開の「アニメ放送・続編データベース」を開き、サービスアカウントのメールアドレスを**閲覧者**としてこの1つのスプレッドシートだけに追加します。全体公開やリンクを知っている全員への共有は禁止。
4. Workerが利用するサービスアカウントJSONキーを安全な場所に取得します。できれば将来はWorkload Identity Federationに移行し、静的秘密鍵の保管を減らします。

### Cloudflare

手元PCのPowerShellで専用リポジトリを取得した後、以下を実行します（アカウント認証と料金プランは本人が確認）。

```powershell
git clone https://github.com/disnana/AniChan.git
cd AniChan/apps/api
npx --yes wrangler@4.177.0 login
npx --yes wrangler@4.177.0 d1 create anichan-private
Copy-Item wrangler.example.toml wrangler.toml
```

取得したD1 database ID、対象の非公開Sheets ID（URLの `/d/` に続く文字列）、Webサイトの正確なオリジンを **ローカルの** `wrangler.toml` に設定。実際のファイルは.gitignore対象です。Webサイトのオリジンは `https://...` の末尾にパスを付けないでください。

```powershell
npx --yes wrangler@4.177.0 d1 execute anichan-private --remote --file=schema.sql
```

この後にWorkerのsecretを設定する。Workerがまだ無い場合の作成確認は専用Worker名を必ず確認してください。

```powershell
# 例：手元にある専用サービスアカウントのJSONを直接Worker secretsへ
Get-Content -Raw "C:\path\to\service-account.json" | npx --yes wrangler@4.177.0 secret put GOOGLE_SERVICE_ACCOUNT_JSON

# 個人用APIトークンを手元で生成し、表示した値は安全に保存する（チャットには送らない）
python -c "import secrets; print(secrets.token_urlsafe(48))"
npx --yes wrangler@4.177.0 secret put ANICHAN_API_TOKEN
npx --yes wrangler@4.177.0 deploy
```

Cloudflareが発行するHTTPSのWorker URLと個人用APIトークンを、Webのデータ管理 / Expo Goのデータ設定に入力します。端末からGoogleの秘密鍵を入力する必要はありません。

初回の安全確認：
- 認証なしGETは401。
- 本人のトークン付きで22作品程度のデータが取得できる。
- 既存のローカルコレクションは明示的に確認・統合してから送信する。
- 同じ旧リビジョンで2台から送信すると、後の送信は409で拒否され、先のデータは消えない。
- トークンを含まないJSONバックアップが取得できる。

## 3. DMM TV・ABEMAについて

本人の視聴履歴は公式ページから確認し、必要な行をテキストまたはJSONで取り込みます。ログイン情報やCookieをアニちゃんに渡す方式は使いません。公式のユーザー履歴取得APIやエクスポート機能は未確認です。対応できる正規の仕組みが分かれば、将来アダプターのみを追加します。

## 管理・復旧

- Webの同期認証情報はメモリ内に限定され、リロードで再入力が必要。Expo Goは本人が許可した場合のみSecureStoreに保持。
- APIトークンを失効したい場合はCloudflare secretをローテーションする。Googleのサービスアカウントキーを失効したい場合はGoogle Cloud Console側から対象キーを削除。
- 新しいExpoプロジェクトで設定したトークンを公開リポジトリ、JSON、チャットに書かない。
