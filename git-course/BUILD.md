# 「玉手箱の約束」の生成と検査

教材を準備する人向けの再現試験です。通常の公開SB3の組込台本はメニュー用の123バイトです。実習はこのディレクトリの台本を使います。生成時に[利用条件を確認した7素材](README.md)だけを残し、素材のSHA-256を照合します。

## 手順

Node.js 24と、このリポジトリで固定した依存関係を使用します。APP_ROOT は app-release.json の版と同じ紙芝居App 4.0.132の展開先です。npm配布物にはビルド済みのdistとCLIが含まれます。ソースから準備する場合は親READMEの手順でビルドします。作業先は空のディレクトリを使います。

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

公開SB3のリモート拡張をそのままベースにすると、Appの機能判定が `dsl4-runtime-capability` で失敗しました。検査では元の宣言とSHA-256が一致するランタイムを一時入力にだけ埋め込みます。Appの生成時に `--disable-root-binary-entries` を指定し、素材参照をプロジェクト内に保ちます。既定の出力は元作品のPlus拡張宣言（4.0.132のURLとSHA-256）を保持します。ランタイム本体は配布物に含めません。元のSB3には書き込みません。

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

| 出力 | 初期版のサイズ | Starter CLI | ブラウザー用API 2種 |
| --- | ---: | --- | --- |
| 既定の plus | 3,344,870 B | 9項目保持 | Plus拡張宣言を拒否 |
| folder-test | 3,344,666 B | 9項目保持 | 展開・検査成功 |

どちらも組込台本1,424バイト、画像5点、音声2点。project.json と tw-plus/workspace.json を含む計9項目を再構築後も保持しました。台本の差分は project.source.json に現れます。初期版のSHA-256は順に `46093cc4ad1851508b652bb6ff52b48709acfa69cba8da0d3cddb9deedc11d6e` と `d8588be113b0540d2c8cce2f2d519ee008054725b8ad9c34539e219a55e221df` です。

### ブラウザー用APIの比較試験

```sh
node git-course/verify-build.mjs "$work/base.sb3" "$APP_ROOT" "$work/probe.sb3" folder-test
```

比較専用の出力は同じ固定URLを extensionURLs に記録します。この形式にはPlusのハッシュ照合情報を保持できません。配布には既定の plus を使います。ブラウザー用APIがPlus拡張宣言に対応するまで、CLIによる展開と、Editorからのフォルダ操作を別々に評価してください。

最初の試作ではAppのリモート契約だけを出力すると公開Editorで LOAD_FAILED になりました。拡張だけを載せ替えても、ZIPルートの素材を読むための Packager entry source がなく初期化できません。上記の設定は両方を考慮しています。
