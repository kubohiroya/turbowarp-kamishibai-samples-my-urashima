# 玉手箱の約束を二通り上演する

Git講座の第16〜19・21〜23単元で使う my-urashima の短縮改作。公式ワークショップ版の取得・配布手順は変更しない。台本は2場面で、カメラ・認識モデル・個人データは使わない。

| 場面 | [開始版](story.kamishibai.yaml) | [完成見本](solution.kamishibai.yaml) |
| --- | --- | --- |
| welcome | Dragon Castle と Gong。乙姫が「この箱は開けないでくださいね。」と話し、浦島が約束する | 乙姫が「太郎さん、箱は開けずに大切にしてね。」と話す |
| ending | Beach1 と Ocean Wave。浦島が箱を開け、Urashima-open-3 に変わる | 浦島は Urashima-box-1 のまま「このまま持って帰ろう。」と話す |

乙姫の一言だけを変えて記録する。次に背景や音を入れ替え、別の作業コピーで再現する。結末は別ブランチで変更し、セリフと絵が一致するかをレビューする。完成見本は一例であり、学習者の台本にコピーして上書きしない。

## テンプレート作成者向け

本リポジトリの採用コミットを固定し、新しい作業ディレクトリのルートで実行する。Node.js 24 と package.json 指定の pnpm を使用する。

```sh
pnpm install --frozen-lockfile
pnpm run fetch:inputs
node git-course/verify.mjs
# 生成済みの作品でも素材の一致を検査できる
node git-course/verify.mjs /path/to/my-urashima-4.0.sb3
```

[inputs.json](inputs.json) に入力元・固定コミット・各ファイルの SHA-256 を記録した。packages/ 以下は parent-inputs.json 指定の親リポジトリ、stories/ と resources/ は myUrashima の固定版。git-course/ の台本はこの教材の採用コミットで固定する。検査処理は読み取り専用で、上流が変わると不一致で止まる。公式版の取得先 latest は版固定には使わない。

初期化時に開始版だけを独立した練習先の編集用台本とする。公式SB3のメニュー用の短い台本を改作本文と取り違えない。通常の検査では学習者が変えた台本を配布元のハッシュと比較しない。更新時は新規ディレクトリで再検査し、差分をPRで確認する。学習者の作業先で自動同期しない。

## 同梱する表示と素材の範囲

| 対象 | 著作者・出典 | 改作・再配布時の扱い |
| --- | --- | --- |
| 台本2種と元台本、Urashima-box-1、Urashima-open-3、Dragon Castle、Beach1、Gong、Ocean Wave | Copyright 2026 Hiroya Kubo。[親の表示](https://github.com/kubohiroya/turbowarp-kamishibai-samples/blob/291cec0cd7ee08ebf6d36b6321bb88de746e1ffb/packages/turbowarp-kamishibai-samples-urashima-4/LICENSES.md) と [元台本](../stories/my-urashima/my-urashima.k4.yml) | [MPL-2.0](../LICENSE)。表示を保持し、対象ファイルの変更を含むソースを同条件で提供する。配布物から取得方法を案内する |
| Princess | Copyright © 2026 Hiroya Kubo。[原画](../resources/20260801/master/Princess.png) を720pxに縮小した既存画像。[配布元の表示](../resources/20260801/LICENSES.md) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。作者・出典・条件・変更点を表示し、改変画像を同条件で共有する。両台本のタイトルに表示を設定済み |

この表は参照する7素材の範囲。元のSB3を丸ごと配布する場合は未使用素材を含む元の表示を残す。とくに元台本と親側で条件の記載に差がある Guitar Chords2、Medieval1・2、Odesong、Xylo2、および Sewing Machine は短縮版の利用対象外とした。新しい素材は出典・改変許可・再配布条件を確認してから登録する。

教員が [独立した練習リポジトリを準備する手順](TEMPLATE.md) も参照してください。
