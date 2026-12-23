# 「玉手箱の約束」の生成と検査

教材を準備する人向けの再現試験です。通常の公開SB3の組込台本はメニュー用の123バイトです。実習はこのディレクトリの台本を使います。生成時に[利用条件を確認した7素材](README.md)だけを残し、素材のSHA-256を照合します。

## 手順

Node.js 24と、このリポジトリで固定した依存関係を使用します。APP_ROOT は app-release.json の版と同じ紙芝居App 4.0.124の展開先です。npm配布物にはビルド済みのdistとCLIが含まれます。ソースから準備する場合は親READMEの手順でビルドします。作業先は空のディレクトリを使います。

```sh
pnpm install --frozen-lockfile
pnpm run fetch:inputs
node git-course/verify.mjs
work=$(mktemp -d)
curl -fsSL https://kubohiroya.github.io/turbowarp-kamishibai-samples-my-urashima/latest/my-urashima-4.0.sb3 -o "$work/base.sb3"
node git-course/verify-build.mjs "$work/base.sb3" "${APP_ROOT:?}" "$work/lesson.sb3"
node git-course/verify.mjs "$work/lesson.sb3"
```

入力のSHA-256が変わった場合は検査が停止します。検査値を更新する前に原作の版と利用条件を照合してください。既存の出力ファイルは上書きしません。

公開SB3のリモート拡張をそのままベースにすると、Appの機能判定が `dsl4-runtime-capability` で失敗しました。検査では元の宣言とSHA-256が一致するランタイムを一時入力にだけ埋め込みます。出力は `remote-cacheable` で4.0.124に固定し、組込台本、使用素材、画面設定を読み直します。元のSB3には書き込みません。

## 結果の読み方

| テスト | 期待する結果 | 修正箇所 |
| --- | --- | --- |
| 初期台本・完成見本 | 各1回生成し、読み戻した台本が一致 | 生成設定と入力ファイル |
| scenes の構文誤り | YAMLParseError | 角括弧と字下げ |
| 存在しない遷移先 | Unknown reference | goto と場面名 |
| 背景・音声を存在しない名前に変更 | Missing backdrop または Missing sound | 素材宣言と作品の背景・音の名前 |

異常例は一時コピーにだけ作ります。全例が期待どおりならスクリプトは0で終了し、指定された場合だけ初期版を書き出します。App単体では宣言と利用箇所を同時に架空の背景名・音名に変えても生成に成功するため、台本の素材宣言を対象スプライト・ステージ・ZIPの実体と照合します。この検査の対象はこの2本の台本が用いる形式に限ります。

[Starterの往復検査](https://github.com/kubohiroya/turbowarp-plus-project-folder-starter/pull/34)に初期版を渡します。実際のEditorでのランタイム取得、場面の進行、乙姫の表示、波音、結末の違いは[上演確認](https://github.com/kubohiroya/turbowarp-plus-editor/issues/1122)で点検してください。

## 短縮版の検証記録

2026年12月23日、Node.js 24.24.0、App 4.0.124、sb3-toolchain 0.35.3で検証しました。Starter PR #34 の比較用に全素材を残した試作版も検査しました。この手順の出力は未使用素材を取り除いた版です。

- 初期版は3,331,213バイト。SHA-256 は `ec3de56a65497a46d5f03c7f33f82a805fe0436fe583abe3e8eafd42160516bb`。
- 組込台本1,424バイト、画像5点、音声2点。project.json と tw-plus/workspace.json を含む計9項目を再構築後も保持しました。
- Starterの prepareProjectFolder と sb3-toolchain/browser の unpackSb3 はともに受理し、展開後の検査に合格しました。セリフ変更の差分は project.source.json に現れます。
