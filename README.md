# OnlyTab 小组件商城

OnlyTab 小组件的**在线分发仓库**。这里的小组件（含小游戏）可以单独适配、单独维护、单独上线，用户无需升级 OnlyTab 主程序，即可在 OnlyTab 里通过「添加小组件 → 🏪 小组件商城」在线浏览、安装、更新。

> 配套主程序：[Fromeverywhere/onlytab](https://github.com/Fromeverywhere/onlytab)（官网 https://onlytab.325hub.top ）

## 目录结构

```
manifest.json              # 组件清单：分类/名称/版本/依赖/直链/作者
core/ot-game-kit.js        # 小游戏共享运行库（缓存/难度/历史/人机/事件委托）
widgets/game2048.js        # 2048
widgets/gomoku.js          # 五子棋
widgets/xiangqi.js         # 中国象棋
widgets/chess.js           # 国际象棋
widgets/guandan.js         # 掼蛋
widgets/checkers.js        # 跳棋
widgets/shuangkou.js       # 双扣
shots/*.webp               # 组件截图（商城卡片 / 安装后展示）
```

## 已上架组件

| 组件 | 类型 | 说明 | 难度 |
|---|---|---|---|
| 🔢 2048 | 小游戏 | 数字合并，4×4 / 5×5 | 2 档 |
| ⚫ 五子棋 | 小游戏 | 五子连珠，人机对战 | 3 档 |
| ♟️ 中国象棋 | 小游戏 | 标准走子规则，人机对战 | 3 档 |
| ♜ 国际象棋 | 小游戏 | 标准走子规则，人机对战 | 3 档 |
| 🃏 掼蛋 | 小游戏 | 出牌练习，合理随机人机 | 3 档 |
| 🔴 跳棋 | 小游戏 | 跳吃规则，人机对战 | 3 档 |
| 🂡 双扣 | 小游戏 | 出牌练习，合理随机人机 | 3 档 |

所有小游戏统一支持：
- **自动存档**：对局状态按组件实例保存在浏览器 localStorage，关网页再开可继续
- **难度选择**：组件栏「⚙ 难度」切换，切换后开新局
- **历史记录 + 最高记录**：组件栏「📜 记录」查看
- **人机对战**：电脑使用「局面评估 + 加权随机」决策，有强弱倾向但不固定套路

## 安装方式

在 OnlyTab 首页：**右键空白处 → 添加小组件 → 🏪 小组件商城 → 选择组件 → 安装**。
安装后组件源码保存在本机浏览器，`core` 类依赖会自动安装。刷新页面依然可用。

## 上架新组件（维护者）

1. 在 `widgets/` 新增组件 JS，遵循 `window.OnlyTabWidgets.push({...})` 注册协议（见主仓 `public/widgets-custom.js` 说明）；小游戏基于 `OTGameKit.register(type, impl)` 开发。
2. 在 `manifest.json` 追加一条：
   ```json
   { "type": "mywidget", "name": "我的组件", "kind": "widget", "version": "1.0.0",
     "category": "games", "icon": "🧩", "file": "widgets/mywidget.js",
     "desc": "一句话说明", "author": "你的名字", "requires": ["ot-game-core"] }
   ```
3. 提交到 `main` 分支即可，客户端会在 1 小时内刷新清单缓存（或等待版本更新触发）。

`version` 变更即触发客户端「更新」按钮，方便单独维护、灰度上线。

## 安全说明

组件以源码形式在你的浏览器内运行（等价于用户自行安装的浏览器脚本）。请只安装信任来源的组件。商城客户端会校验 manifest 与源码可获取性，但不对第三方组件做沙箱隔离——这也是"可单独维护、快速上线"的取舍。

## License

MIT
