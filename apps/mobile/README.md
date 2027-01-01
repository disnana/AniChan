# アニちゃん — Expo Go
Expo Router / React Native / Expo SDK 58 の独立したネイティブクライアント。PCは兄弟のWeb版を利用できます。公開デモ3作品だけを初期データに使い、個人の視聴履歴や分類は端末内に保存します。

## 開発・検証
Node 22以降（開発時はNode 24）、npm。
```sh
npm ci
npm run typecheck
npm test
npm run start
npm run export:ios
```
古いExpo GoはSDK 58の更新を読み込めないため、端末のExpo GoもSDK 58対応版を使用してください。iOS exportはJavaScript/Hermesバンドルの生成であり、ネイティブアプリのIPA生成ではありません。

## Expo Go / EAS Update の設定
マネーちゃんと同じ `runtimeVersion: { policy: 'sdkVersion' }` 方針。新規アニちゃん用Expoプロジェクトを所有者のExpoアカウントで作成し、SDK 58互換のランタイムを使用します。マネーちゃんのプロジェクトIDやトークンを再利用しないでください。

- Expoのアニちゃん用プロジェクトIDを環境変数 `EXPO_PROJECT_ID` に設定。
- 必要ならExpoのオーナー名を `EXPO_OWNER` に設定。
- CIで配信する場合はExpoのアクセストークンをGitHub Actionsの**Secret**に保存し、ログ・コード・クライアント設定には含めない。
- app.config.ts は上記の値で更新URLと extra.eas.projectId を設定する。変数が未設定ならローカルExpo Goの開発が可能。
- 本物のEAS Update配信とiPhone実機確認はExpoアカウントの設定後に実施する。公開範囲とアクセス方法もその際に確認する。

## 動作
- ホーム（時期別）、独立検索（配信元・見放題条件）、マイリスト（分類、履歴）、続報（確認日順）。
- 作品詳細：公式PVサムネイルから公式YouTube埋め込みプレイヤーを開く。外部YouTubeの代替リンクあり。自動再生なし。埋め込み再生はYouTube側の制約があり、実機では未確認。
- SQLite KV Storeによる端末ローカル保存、マイリスト分類、視聴済み記録、通知希望のメモ（プッシュ通知自体は未接続）。
- JSONファイル・クリップボード経由のバックアップ、テキスト/JSON視聴履歴の手動インポート、AI操作JSONのプレビューと明示的な適用。履歴は重複を統合する。
- DMM TV/ABEMAの公式履歴案内へリンクし、利用者自身が取得したデータを貼り付ける。非公式ログイン・認証情報収集・Cookie取得・自動スクレイピングは行わない。
- Google Sheetsやカレンダーへの同期、バックグラウンド通知、個人データのサーバー送信は実装していない。

共有JSONの仕様は `../../shared/README.md`。
