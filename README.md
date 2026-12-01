# my-urashima

TurboWarp 紙芝居の公式サンプルです。DSL 3.2、DSL 4.0、2・3・4ポーズ講座版を提供します。浦島太郎本編から受け取る素材と台本は `parent-inputs.json` で固定します。

[作品の説明](stories/my-urashima/README.md) · [公開カタログ](https://kubohiroya.github.io/turbowarp-kamishibai-samples/stories/my-urashima/)

## ビルド

Node.js と pnpm を用意し、`app-release.json` のコミットで TurboWarp 紙芝居 App をチェックアウトします。App で `pnpm install --frozen-lockfile` と `pnpm run build:lib` を実行します。

```sh
pnpm install --frozen-lockfile
pnpm run fetch:inputs
TURBOWARP_KAMISHIBAI_APP_ROOT=/path/to/turbowarp-kamishibai-app pnpm build
pnpm run pack:publication
```

成果物は `dist/stories/my-urashima/` に生成し、`work-publication.zip` にまとめます。
