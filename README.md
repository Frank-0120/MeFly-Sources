# MeFly 源分享

这里整理了 MeFly 公开版可用的各类源，按 App 内「设置 → 其他 → 使用手册」的步骤自行添加即可。

> 资源均来自第三方公开页面/公开接口或网络整理，仅供学习交流使用，请勿用于商业用途；如有侵权请联系删除。源可能随时失效，失效了欢迎到 [Issues](https://github.com/frank-fuck/MeFly-Sources/issues) 反馈。

## 一、音乐插件

**怎么加**：音乐 → 插件管理 → 右上角「+」→「从网络地址安装」，粘贴下面的插件地址即可；也可以加进「订阅源管理」批量同步。

| 平台 | 插件地址 |
| --- | --- |
| QQ音乐 | `https://hebijunge.github.io/musicfree-plugins/plugins/qq-source.plugin.js` |
| 酷我音乐 | `https://hebijunge.github.io/musicfree-plugins/plugins/kuwo-source.plugin.js` |
| 酷狗音乐 | `https://hebijunge.github.io/musicfree-plugins/plugins/kugou-source.plugin.js` |
| 咪咕音乐 | `https://hebijunge.github.io/musicfree-plugins/plugins/migu-source.plugin.js` |
| 汽水音乐 | `https://hebijunge.github.io/musicfree-plugins/plugins/qishui-source.plugin.js` |
| B站 | `https://hebijunge.github.io/musicfree-plugins/plugins/bilibili-source.plugin.js` |

## 二、追剧源（影视）

**怎么加**：设置 → 追剧插件 → 添加源（追剧页右上角设置里也能进），填名称和接口地址，保存后点测试。

| 名称 | 接口地址 |
| --- | --- |
| 非凡资源 | `https://api.ffzyapi.com/api.php/provide/vod/` |
| 金鹰资源 | `https://jyzyapi.com/provide/vod/` |

（应用内置的 B 站公开源不用添加，默认就在列表里。）

## 三、去水印 / 视频解析

**怎么加**：工具箱 → 视频解析 → 管理扩展，两种方式任选：

- **粘贴脚本导入**：点开下面的脚本链接，全选复制内容，整段粘贴进去
- **从本地文件导入（.js）**：把脚本下载到手机，再选中它

| 平台 | 脚本 | 直链（打开后可复制/下载） |
| --- | --- | --- |
| 抖音 | [douyin.js](extensions/douyin.js) | `https://raw.githubusercontent.com/frank-fuck/MeFly-Sources/main/extensions/douyin.js` |
| 快手 | [kuaishou.js](extensions/kuaishou.js) | `https://raw.githubusercontent.com/frank-fuck/MeFly-Sources/main/extensions/kuaishou.js` |
| 小红书 | [xiaohongshu.js](extensions/xiaohongshu.js) | `https://raw.githubusercontent.com/frank-fuck/MeFly-Sources/main/extensions/xiaohongshu.js` |
| B站 | [bilibili.js](extensions/bilibili.js) | `https://raw.githubusercontent.com/frank-fuck/MeFly-Sources/main/extensions/bilibili.js` |

**怎么用**：导入后保持开关开启，把分享链接或整段分享文案粘到输入框，点「开始提取」。

## 四、看小说书源

**怎么加**：把下面的 `.json` 文件下载到手机 → 看小说 → 书源管理 →「导入 JSON」→ 选对应的文件；导入后点卡片上的「测试」，显示「可用」即可。

| 书源 | 文件 | 直链（保存为 .json） |
| --- | --- | --- |
| 番茄小说 | [fanqie.json](novels/fanqie.json) | `https://raw.githubusercontent.com/frank-fuck/MeFly-Sources/main/novels/fanqie.json` |
| 笔趣阁 | [biquge.json](novels/biquge.json) | `https://raw.githubusercontent.com/frank-fuck/MeFly-Sources/main/novels/biquge.json` |

## 说明

- 音乐插件来自公开的 musicfree-plugins 插件站；插件数据、播放服务均由第三方提供，与本仓库无关。
- 小说书源使用 MeFly 轻量规则（JSON 点路径 / HTML 选择器，支持 GET、POST），不兼容带脚本的 Legado 书源。
- 视频解析脚本只是提取公开页面/公开接口里的视频直链，视频版权归原平台和作者所有，请勿二次传播或用于商业用途。

## 相关链接

- MeFly 应用仓库：https://github.com/frank-fuck/MeFly
