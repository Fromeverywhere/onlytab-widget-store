# OnlyTab 小组件商城

OnlyTab 小组件的**在线分发仓库**。这里的小组件（含小游戏）可以单独适配、单独维护、单独上线，用户无需升级 OnlyTab 主程序，即可在 OnlyTab 里通过「添加小组件 → 🏪 小组件商城」在线浏览、安装、更新。

> 配套主程序：[Fromeverywhere/onlytab](https://github.com/Fromeverywhere/onlytab)（官网 https://onlytab.325hub.top ）

## 目录结构

```
manifest.json              # 组件清单：分类/名称/版本/依赖/直链/作者
core/ot-game-kit.js        # 小游戏共享运行库 v2（真弹窗/难度/历史/最高分/自适应）
core/chess-0.12.0.js       # 国际象棋规则引擎（chess.js 0.12.0，BSD-2-Clause）
core/xiangqi-engine.js     # 中国象棋规则引擎（xiangqi.js，BSD-2-Clause）
core/card-engine.js        # 掼蛋/双扣牌型识别与比牌（参考 MIT 开源实现重写）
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
| 🔢 2048 | 小游戏 | 官方合并算法，4×4 / 5×5，键盘 + 滑动，达标可继续 | 2 档 |
| ⚫ 五子棋 | 小游戏 | 15 路自由规则，交叉点落子，模式评分 + 2/3 层搜索，悔棋 | 3 档 |
| ♟️ 中国象棋 | 小游戏 | 完整规则引擎（含将帅照面/将死/困毙），交叉点落子，悔棋 | 3 档 |
| ♜ 国际象棋 | 小游戏 | 完整规则引擎（易位/过路兵/升变/将死），悔棋 | 3 档 |
| 🃏 掼蛋 | 小游戏 | 斗地主式牌桌画面，点选牌出牌、三带二/同花顺/炸弹、提示 | 3 档 |
| 🔴 跳棋 | 小游戏 | 中国跳棋六向连跳、目标三角评估、高亮落点、悔棋 | 3 档 |
| 🂡 双扣 | 小游戏 | 斗地主式牌桌画面，点选牌出牌、连对/炸弹/王炸、提示 | 3 档 |

所有小游戏统一支持：
- **自动存档**：对局状态按「用户 + 游戏类型」保存在浏览器 localStorage，同用户跨页面续玩
- **难度选择**：组件栏「⚙ 难度」切换，切换后开新局
- **历史记录 + 最高记录**：组件栏「📜 记录」查看
- **人机对战**：电脑使用「局面评估 + 加权随机」决策，有强弱倾向但不固定套路
- **最新手高亮**：棋类分别标出你与电脑的最近落子，悔棋时清空
- **可点击弹窗**：难度 / 历史记录是原生 DOM 弹窗，按钮可直接点击；最高分只记胜局
- **响应式**：面板变小时整体等比缩放；缩到 0.58 仍放不下则锁定最小比例并允许滚动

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


## v2.1.0 视觉优化

- 五子棋 / 中国象棋改为棋盘交叉点落子（棋子落在交点，非格子内）
- 棋类双方最新落子分别高亮，一眼看清对手上一手
- 掼蛋 / 双扣改为斗地主式牌桌：对手牌背、中央出牌区、底部扇形手牌、红黑花色牌面

## 开源致谢（v2.0.0）

- 2048 合并算法思路：[gabrielecirulli/2048](https://github.com/gabrielecirulli/2048)（MIT）
- 五子棋模式评分与候选搜索：[sen-ltd/gomoku-ai](https://github.com/sen-ltd/gomoku-ai)（MIT）
- 中国跳棋坐标与跳跃走法：[fishenal/chineseChecker](https://github.com/fishenal/chineseChecker)（MIT）
- 国际象棋规则：[jhlywa/chess.js](https://github.com/jhlywa/chess.js) 0.12.0（BSD-2-Clause，原始版权声明保留在 `core/chess-0.12.0.js`）
- 中国象棋规则：[lengyanyu258/xiangqi.js](https://github.com/lengyanyu258/xiangqi.js)（BSD-2-Clause，原始版权声明保留在 `core/xiangqi-engine.js`）
- 扑克牌型参考：[guandan_lan](https://github.com/yangli2/guandan_lan)（MIT）、[doudizhu](https://github.com/sooncool/doudizhu)（MIT）
