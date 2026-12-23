# 教員向け「玉手箱の約束」複製元の作成

このリポジトリに学習者の作業を集めず、初回だけ独立リポジトリのルートを作る。既存フォルダへの生成は空でも停止する。学習者に Node.js、CLI、教員のアカウントを渡す必要はない。

## 1. 新しい複製元を用意する

[開始版の生成](BUILD.md)で作った lesson.sb3（既定の Plus 版）と Node.js 24・Git を使う。Starter は [#34](https://github.com/kubohiroya/turbowarp-plus-project-folder-starter/pull/34) 統合版を使う。

```sh
work=$(mktemp -d)
git clone https://github.com/kubohiroya/turbowarp-plus-project-folder-starter.git "$work/starter"
git -C "$work/starter" checkout --detach 46a571bc3908ab8af62ba5a20170b9de6b8f271f
(cd "$work/starter" && npm ci && npm run build)
node git-course/test-template.mjs /path/to/lesson.sb3 "$work/starter"
node git-course/prepare-template.mjs /path/to/lesson.sb3 "$work/starter" "$work/practice"
cd "$work/practice"
git diff --cached --stat
git remote -v
```

生成処理は Starter の初期化、背景・衣装・音の7点と組込み台本の照合、Scratch再取込・Release自動添付の除去、教材用の書式と検査の追加までを行う。履歴は未作成で、送信先も未設定。変更を確認して初回コミットを作り、許可された空の独立リポジトリを送信先にする。共有前にこのリポジトリの Settings で Template repository を有効にする。班は Use this template で自分たちの許可済み非公開先へ複製する。最初のチェックを手動実行し、Actions と Issues の利用可否、bug・enhancement ラベル、共同作業者、提出先を確認する。

## 2. 上演と改作を確認する

配布物 checked-lesson の lesson.sb3 をダウンロードし、Plus Editor に読み込む。竜宮城の乙姫、銅鑼、浜辺の波音と開ける結末を確認する。端末のフォルダ機能については、授業前に別コピーで編集・保存・再読込を確認する。Starter のCLIでの展開と再構築が成功しても、ブラウザー版の対応状況は別に検証が必要。未対応の場合はSB3での上演と別名保存にとどめ、Git共有の実技は完了扱いにしない。

学習者の正本は project.source.json に含まれる組込み台本。開始版を複製した後は元台本のハッシュ固定を解除し、保存後の整合性を検査する。自己流のJSON更新は行わず、別名保存したSB3を展開し直す場合も新規の作業先で差分を確認する。外部台本をルートに置いた場合は二重編集を防ぐため検査が停止する。PRで双方の checked-lesson の台本を比較し、競合時には両者が合意した台本をエディターで再保存する。

ローカルでActionsと同じ検査を行う場合は初回コミット後に次を実行する。検査専用のAppは4.0.124のnpmアーカイブのSHA-256を確認して展開する。Scratch本体の開発環境は使わず、CLI実行に必要な依存をlockで固定する。再実行時は npm ci から始める。

```sh
npm ci --ignore-scripts
node prepare-app.mjs
npm run check
```

## 3. 公開は班と教員の合意後に限る

通常のpush・PRでは閲覧権限で検査し、成果物だけを保存する。実名、学校情報、秘密、画像・音の利用条件、変更内容、配布範囲を確認する。公開に適さない場合はここで終了する。非公開リポジトリでもPagesの閲覧範囲は別途確認する。

1. Pages の配布元に GitHub Actions を選び、github-pages 環境を main に限定する。利用可能な場合は承認者を設定する。
2. Actions のリポジトリ変数 ALLOW_PAGES を yes に設定する。Publish reviewed lesson を main から手動実行し、確認済みの完全なコミットSHAを入力する。条件不一致ならスキップされる。再検査が失敗した版はデプロイされない。
3. 公開後、実際の配下URLで開く・保存・上演を試し、version.json のコミットとSHA-256を照合する。確認済みコミットに班の版タグを付け、変数を解除する。解除だけでは公開済みサイトは非公開にならない。
4. 前版に戻す際は旧タグの内容を新しいPRで復元し、再検査・承認・手動公開を繰り返す。履歴を強制上書きしない。過去版の全ファイルはPagesへ重複配置しない。
