# 玉手箱の約束

複製した自分たちのリポジトリで作業します。まず Issues で「紙芝居の改作」を選び、場面と担当を相談します。改善は enhancement、不具合は bug を付けます。担当別に分けたいときは先生が script・art・sound ラベルを作成できます。

1. Actions の Check project を実行し、成功した実行の Artifacts から checked-lesson を取得します。ZIPを展開して lesson.sb3 を [Plus Editor](https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja&twPlusYamlEditor=1) に読み込みます。緑の旗で始め、竜宮城と浜辺を確認します。
2. 先生がフォルダの読込と再保存を確認した環境で、作業用ブランチと作品フォルダを開きます。台本タブで乙姫の一言を変え、保存します。読込に失敗した場合は元のフォルダを残し、編集したSB3を別名保存して先生に相談します。
3. 正本は project.source.json 内の組込み台本です。ダウンロードした YAML は比較用です。台本と別のファイルを並行して編集しないでください。競合したときは両方の版を残し、セリフを相談して再保存します。
4. 画像・音を変更したら assets/、作品内の参照、CREDITS.json の出典・利用条件・変更点・SHA-256を一緒に更新します。CIが差を検出した場合は素材の発行元と内容を確認します。
5. 変更を送信し、PRでチェックの結果と上演をレビューします。統合後も自動では公開されません。

実習では端末に Node.js を入れる必要はありません。編集用ソースはこのリポジトリとSB3内にあり、配布版に含む台本も閲覧できます。台本と元の背景・浦島・効果音の表示は [MPL-2.0](LICENSE)、乙姫は Hiroya Kubo 作の原画を720pxに縮小した [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) です。[各素材の出典](CREDITS.json)を残してください。
