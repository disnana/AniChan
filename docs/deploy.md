# 個人向け配信の方針

## Expo Go

マネーちゃんのExpo Go対応と同様、ネイティブアプリを別途署名・配布する方式ではなく、Expo SDKと互換性のあるJavaScript更新をEAS Updateで公開する。

1. 本人のExpoアカウントで AniChan 専用プロジェクトを作成する。既存アプリの project ID を流用しない。
2. プロジェクトの公開範囲を本人だけに制限できる設定を確認する。共有URLだけを秘密にする方法はアクセス制限として扱わない。
3. `EXPO_PROJECT_ID` はリポジトリ変数、`EXPO_TOKEN` は Actions secret に設定する。トークンをコミット・チャット・ログに書かない。
4. Expo Goで利用できるSDKバージョンに揃え、実機で確認してから `eas update` を実行する。runtimeVersion は sdkVersion ポリシーを使用する。
5. 公開後に同じExpoアカウントのアプリ画面に対象プロジェクトが表示されるか、本人端末で確認する。

参考: [Expo の QR コード](https://docs.expo.dev/more/qr-codes/) / [Expo Update](https://docs.expo.dev/eas-update/getting-started/)。

## Web/PWA

静的ホスティング（Cloudflare Pagesなど）でPC・スマホから使う。有効なHTTPS、PWA manifest/service workerが必要。個人データをHTML、JavaScript、静的JSON、キャッシュに埋め込まない。データを同期する際は本人認証付きのAPIに限定する。開発中の私的な試作サイトとGitHub公開ソースは別物。

## データ・認証

- [DMM TVの購入・リスト・視聴履歴の公式ヘルプ](https://support.dmm.com/dmm-tv/article/47605)
- [ABEMAの視聴履歴の公式ヘルプ](https://help.abema.tv/hc/ja/articles/360020600092)
- [ABEMA公式のアカウント共有手順](https://help.abema.tv/hc/ja/articles/28570588900377)

公式の視聴履歴ページを案内する。本人が選んだ履歴のJSON/テキスト取り込みを実装し、非公式認証API・パスワード入力フォーム・Cookie収集は実装しない。データ取得の公式API/エクスポートは未確認。履歴、嗜好、分類は非公開として扱い、バックアップ/エクスポートは本人操作で行う。

Google Sheetsのプライベートデータを利用する場合、当該シートにのみ読み取り権限を持たせたバックエンドサービスから取得し、本人認証を通した端末にだけ返す。シート共有範囲を公開にせず、資格情報を公開クライアントに配置しない。実際の同期は設定後に検証する。

## AniChan同期API

`apps/api` にGoogle Sheetsの読み取りとD1のコレクション同期を行うAPIを用意。認証用のランダムな個人トークンとGoogleサービスアカウントの秘密はWorker secretのみ。クライアントには個人トークンだけを入力し、Googleの秘密鍵を直接渡さない。D1のリビジョン衝突が発生したら再取得し、明示的な確認後に統合する。実アカウントへの導入手順は [API README](../apps/api/README.md) を参照。
