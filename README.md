# CleanClip Plugins

The plugin directory in [CleanClip](https://cleanclip.cc) 3 for Mac. Everything here has been reviewed by a person. [中文](#提交插件)

## Submit a plugin

1. Put your plugin, a single `.js` file, in a public GitHub repository of your own.
2. [Open a submission](https://github.com/CleanClip/plugins/issues/new?template=submit.yml) and enter the address.
3. Automatic checks run within minutes and reply in the issue. A person then reviews the code. Once accepted, it appears in the app without an app update.

**The header needs** `@id`, `@name`, `@version`, `@about` and `@accepts`. `@name:zh` and `@about:zh` are shown to Chinese users. See Settings → Plugins → How to write one in the app.

```js
// @cleanclip-plugin
// @id       io.github.you.quote
// @name     Quote Lines
// @name:zh  加上引用号
// @about    Puts > in front of every line
// @version  1.0
// @accepts  text/plain

function run(clip) {
  return clip.text.split('\n').map(line => '> ' + line).join('\n')
}
```

**It will be turned down if** it is minified or obfuscated, contains keys, sends more than it needs, or does something the description does not say. Bundling npm packages is fine as long as it stays readable.

**Updates:** raise `@version` in your repository. We look once a day and review the new version the same way; users keep the reviewed one until then. The `@id` can't change. If you transfer the repository, submit it again.

**Removal:** open an issue. Plugins found to be harmful are stopped on every Mac that has them.

Each plugin belongs to its author, under the license in its own repository.

## 提交插件

1. 把插件（一个 `.js` 文件）放进你自己的公开 GitHub 仓库。
2. [填写提交表单](https://github.com/CleanClip/plugins/issues/new?template=submit.yml)，写上地址。
3. 几分钟内会自动检查，结果回复在 issue 里，然后由人审核代码。通过后直接出现在 App 里，不用等新版。

**开头要写** `@id`、`@name`、`@version`、`@about`、`@accepts`。`@name:zh` 和 `@about:zh` 显示给中文用户。写法见 App 里的「设置 → 插件 → 怎么写」。

**这些不收：** 压缩或混淆过的代码，写着密钥的，发送了不必要内容的，做了说明里没提到的事的。可以把 npm 包打包进来，但要能读。

**更新：** 在你的仓库里把 `@version` 调高就行。我们每天看一次，新版同样要审核，审完之前用户用的还是旧版。`@id` 不能改。仓库转给别人后要重新提交。

**下架：** 开一个 issue。发现有害的插件，会在装了它的每台 Mac 上停用。

插件归作者所有，许可以各自仓库里的为准。
