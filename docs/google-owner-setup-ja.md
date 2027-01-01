# アニちゃん：任意のGoogleログインと非公開の作品データを接続

**Expo Goの通常の作品取得にはこの設定は不要です。** [直接作品一覧を取得する方法](public-feed-ja.md) を優先してください。以下は本人専用API・端末間同期を希望する場合のみの手順です。

Expo Go・Webのアプリはまず端末内だけでも使えます。Googleログインは以下の設定を終えたあとに使えます。GoogleやDMMのパスワードをアニちゃんに入力する必要はありません。

## 1. 専用APIを用意する（スマホから可能）

1. [Cloudflare ダッシュボード](https://dash.cloudflare.com/) → Storage & Databases → D1 SQL database → **Create database**。専用名 `anichan-private` で作成し、Database IDを控えます。既存の別用途のデータベースは使いません。
2. [Cloudflare API Tokens](https://dash.cloudflare.com/profile/api-tokens) → **Create Token** → Custom token。対象アカウントだけに **Workers Scripts: Edit / D1: Edit** の権限を設定します。Account IDはダッシュボードのアカウント概要から確認します。短い有効期限を推奨。
3. [AniChan Actions secrets](https://github.com/disnana/AniChan/settings/secrets/actions) に次の3項目を登録します。トークンはチャットや公開リポジトリに貼りません。

| Name | Secret |
|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflareの対象Account ID |
| `CLOUDFLARE_API_TOKEN` | 手順2で発行したトークン |
| `ANICHAN_D1_DATABASE_ID` | 手順1で作成したDatabase ID |

4. [Deploy owner-only AniChan API](https://github.com/disnana/AniChan/actions/workflows/private-api.yml) → Run workflow → 専用リソースの確認欄をチェック → Run workflow。専用D1名を確認して初期化し、`anichan-private-api` だけをデプロイします。別Worker・ドメイン・有料プランの変更はしません。
5. Cloudflareの **Workers & Pages** → `anichan-private-api` を開いて、`https://anichan-private-api.<自分のサブドメイン>.workers.dev` の実際のURLを控えます。このURLはネット上に到達可能ですが、本人認証がない場合にデータは返しません。
6. 使い終わったデプロイ用トークンは失効・GitHub Secret削除ができます（将来のコード更新時は再発行）。この段階ではGoogle接続は無効です。

## 2. Googleの専用サービスアカウント（作品情報だけ読み取り）

1. [Google Cloudプロジェクト](https://console.cloud.google.com/projectcreate) を作成・選択。別用途の運用プロジェクトとは分けることを推奨。
2. [Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) を有効化。
3. [サービスアカウント](https://console.cloud.google.com/iam-admin/serviceaccounts) でアニちゃん専用アカウントを作成。GCPの追加IAMロールは不要。作成したサービスアカウントのメールアドレスを控えます。
4. 専用アニメスプレッドシートの共有で、そのアドレスを **閲覧者** として追加します。公開共有はしません（既存のユーザー共有権限を維持）。
5. サービスアカウント → Keys → Add key → Create new key → **JSON**。Cloudflareの専用Worker → Settings → Variables and Secretsに、タイプ **Secret** で以下を入力します。

| Name | Value |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | 専用サービスアカウントJSONの全内容 |
| `SHEETS_SPREADSHEET_ID` | 非公開作品シートURLの `/d/` の直後のID |

JSONキーはチャット・GitHub・アプリには貼らず、Cloudflare Worker Secretにだけ設定します。鍵の取り扱いが終わったら不要なコピーは安全に消去します。

## 3. Googleで本人ログイン

1. Google Cloudで同じ専用プロジェクトを選び、[Google Auth Platform](https://console.cloud.google.com/auth/overview) を開きます。
2. Branding/Audienceを設定し、対象を **External**、Testingに自分のGoogleアカウントだけをTest usersとして追加します。今回要求するのは本人確認用の `openid email` のみで、DriveやSheetsのアクセス範囲は追加しません。
3. [OAuth Clients](https://console.cloud.google.com/auth/clients) → **Create client** → Application type **Web application**。名前はAniChan。Authorized redirect URIsに手順1で確定した実際のWorker URLの末尾へ `/v1/auth/google/callback` を追加したものを登録します。
4. Client IDとClient secretを、Cloudflareの専用Worker → Settings → Variables and Secretsへ設定します。

| Name | Value |
|---|---|
| `GOOGLE_OAUTH_CLIENT_ID` | OAuthクライアントID |
| `GOOGLE_OAUTH_CLIENT_SECRET` | OAuthクライアントの秘密値（Secret） |
| `GOOGLE_OAUTH_ALLOWED_EMAILS` | 自分のGoogleアカウントのメール（Secret） |
| `GOOGLE_OAUTH_REDIRECT_URI` | 手順3で登録した完全に同じHTTPS callback URL |
| `ALLOWED_ORIGINS` | Web版も連携する場合のみ、本人限定WebサイトのHTTPSオリジン |

Googleで使うのは本人のメールアドレスを認証するためのアクセスだけです。作品シートを読む権限は手順2のアカウントに分離しています。ログインセッションは24時間で失効します。旧方式用 `ANICHAN_API_TOKEN` は必要な場合のみ設定します（Googleログインだけなら不要）。

## 4. アプリで接続確認

1. Expo Go版のデータ管理・同期画面を開き、手順1で確認したAPIルートURLを設定します。
2. Googleログインを開始し、表示された8文字の端末確認コードを控えます。Safari画面で自分のGoogleアカウントを選び、Workerが表示した確認ページへコードを入力。
3. アニちゃんへ戻り、ログインが成功したら作品一覧が読み込まれます。既存お気に入りや履歴は上書きせず、コレクション同期は取得・確認・統合を経てから送信します。
4. 初回にGoogleログイン、22件前後の作品、公式PV、DMMリンク、非ログイン状態でデータを読めないことを確認します。

上記は実アカウントの設定手順です。実際の接続・Cloudflare課金プラン・Googleの同意画面は本人の設定完了後に確認します。本人以外のコードを入力したり、アプリの外から送られた確認コードを承認したりしないでください。

参考: [Cloudflare GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)、[D1](https://developers.cloudflare.com/d1/get-started/)、[Google OAuth web server flow](https://developers.google.com/identity/protocols/oauth2/web-server)、[Google service account](https://developers.google.com/identity/protocols/oauth2/service-account)。
