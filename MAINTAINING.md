# 维护

- **审核**：提交和更新都会变成 PR，正文里有权限、要留意的地方和原文件链接。合并就是上架，不收就关掉。合并前以 PR 里的代码为准，它就是用户会装到的那份。
- **停用**：在 `stopped.json` 里加一项，合并后装了它的 Mac 会在一天内停用它：
  `{ "id": "com.x.y", "versions": ["1.2"], "reason": "Sends clips to an undeclared server", "reason_zh": "把内容发到没有写明的地方" }`
  不写 `versions` 就是全部停用。只想下架、不影响装过的人，删掉 `plugins/` 里的文件夹即可。
- **发布**：合并到 main 后，`publish.yml` 把签过名的目录写到 `dist` 分支。App 先从 `plugins.cleanclip.cc` 取（`worker/`，合并后几分钟内跟上 `dist`；没人访问的地区，第一次可能给一小时内的旧目录），连不上时用 jsDelivr 和 GitHub 上的同一份。改了 `worker/` 要在那个文件夹里跑 `npx wrangler deploy`。不要手改 `dist`，也不要改仓库名：地址写在 App 里。
- **自家的插件**：`source.json` 写 `{ "official": true }`。其中 9 个也随 App 带着，在 JS-Plugin 库的 `Directory/js/`，改了要两边都改。
- **签名**：目录用 Ed25519 签名，私钥是 `publish` 环境里的 `SIGNING_KEY`，公钥在 App 的 `Links.pluginKeys`。私钥丢了，装着的 App 就收不到新目录，务必另外备份。能改 main 的人就能发布，所以 main 要设保护。
- **测试**：`node --test scripts/test.mjs`；`node scripts/build.mjs --check`。
