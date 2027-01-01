# AniChan / アニちゃん

アニメの放送・配信予定、続編、視聴履歴を手元で管理する相棒。

## 構成

- `apps/web/` — PC・スマートフォン対応のWeb/PWA版。
- `apps/mobile/` — Expo Goで動くReact Native版。
- `shared/` — 両方のデータ形式・公開サンプル。
- `docs/` — 配信・プライバシー・データ連携の方針。

公開リポジトリにはコードと公知のサンプル作品のみを保存します。個人の視聴履歴、Google Sheetsの実データ、Expoのアクセストークン、DMM/ABEMA認証情報は含みません。

## ローカル開発

```sh
node --test tests/contract.test.mjs
npm --prefix apps/web test
npm --prefix apps/web run build
npm --prefix apps/mobile ci
npm --prefix apps/mobile run typecheck
npm --prefix apps/mobile test
cd apps/mobile && npm start
```

## 個人用配信

Web/PWA版は静的ファイルとしてホスティング。Expo Go版は専用のExpoプロジェクトに対してEAS Updateを使う方針です。アカウント・プロジェクトの設定と端末への配信はまだ未実施です。詳細は [配信手順](docs/deploy.md) を参照してください。

## データの取り込み

データは端末内で管理し、JSONのバックアップと履歴インポートを利用します。外部の作品情報・配信プラットフォームはHTTPSの公式リンクを優先します。DMM/ABEMAのパスワードを入力する画面は設けません。Google Sheetsの同期は認証付き読み取りAPIを用意するまで未接続です。
