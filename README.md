# my-urashima

TurboWarp 紙芝居の公式サンプルです。DSL 3.2、DSL 4.0、2・3・4ポーズ講座版を提供します。浦島太郎本編から受け取る素材と台本は `parent-inputs.json` で固定します。

[作品の説明](stories/my-urashima/README.md) · [作品の公開ページ](https://kubohiroya.github.io/turbowarp-kamishibai-samples-my-urashima/) · [公開カタログ](https://kubohiroya.github.io/turbowarp-kamishibai-samples/stories/my-urashima/)

## ビルド

Node.js と pnpm を用意し、`app-release.json` のコミットで TurboWarp 紙芝居 App をチェックアウトします。App で `pnpm install --frozen-lockfile` と `pnpm run build:lib` を実行します。

```sh
pnpm install --frozen-lockfile
pnpm run fetch:inputs
TURBOWARP_KAMISHIBAI_APP_ROOT=/path/to/turbowarp-kamishibai-app pnpm build
node scripts/stage-pages.ts
```

成果物は `dist/stories/my-urashima/` に生成します。GitHub Pages には `dist/pages/` の版付き配布先を公開します。

版をまたいで変わらない固定 URL として `/latest/` も公開します。`/latest/` は現行版の作品フォルダーの写しで、`/latest/my-urashima-4.0.sb3` と、その生成記録（lock・manifest）、記録が指す Web 版を同じ相対パスで置きます。`/latest/` を開くと作品ページへ移ります。ビルドは、生成記録の版とハッシュが `/latest/` の SB3 と Web 版に一致しないと失敗します。
