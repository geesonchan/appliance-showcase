*Note, 2026-12-01: paths in this plan without a folder (`repro/`, `red-final.json`, `red-final-each.txt`) are under this folder's `raw/`, and `r24/…` is this machine's scratch folder; both are local, not in the repository. The pictures of its first section are in `small/`, made smaller; the originals are kept local, in `raw/repro/`.*

# 第 13 项正式计划：点已选中的套餐、布局选项或油烟机，什么都不动（2026-11-30）

- 只写计划。你确认之前不改主文件夹的代码，不提交。
- 行号以 8b5c5fd 为准。
- 第一稿：`item13-plan-draft1.md`（2026-11-29 夜）。这一稿按你 2026-11-30 的六条答案改成正式的。

## 零、你定的（2026-11-30，原话）

顺序：
- 「第 13 项先做，12f 等我答完再做。」

答案：
1. 「再点一次已选中的套餐，完全不动，卡片也不关。」
2. 「换过型号、镜头还停在那个位置时，再点一次已选中的不算重建；之后关卡片，镜头回重置视角。」
3. 「只在 store 一处挡，按钮上不另挡。」
4. 「滑杆拖回原来的数，这一轮只查不修；有同样的毛病就另登记。」
5. 「分享链接用现有三条测试证明不变就够。」
6. 「再点一次已选中的套餐，退回的提示留着。」

确认（2026-11-30，第二条消息，原话）：
- 「setLayout 只挡 9 个布局选项，不挡滑杆的数。」
- 「选机型的挡管所有开口，前提是证明别的开口行为不变。」（证明：第五节 F 类、第六节第 6 项；旧代码上任何一条不是绿的，停下来报，先退回只挡油烟机。）
- 「D1 第三条不另加注明。」
- 顺序：文档改动放在全套测试之前（第十一节）。正式的改动在主文件夹里做；另拉的干净副本只用来跑先红和故意改坏。

## 一、复现（8b5c5fd，2026-11-30 00:47，第一稿第一节）

- 宽度 1440，真实鼠标。
- 看法：3D 场景 `cabinet-layer` 的编号前后变没变；标签是不是同一个页面元素；镜头、卡片、提示条。
- 结果：
  - 套餐 D 再点一次：重建，标签全换，镜头没动，**带"退回套餐 A"的提示消失**。
  - 显示模式（对照）：没重建。
  - 布局选项「Left leg」再点一次：重建，镜头没动。
  - 油烟机（飞近、卡片开着）再点卡里的 VCIN36GWS：重建，镜头没动，卡片还开着。
- 输出：`repro/repro13.json` 和截图 `repro/*.png`。

## 二、原因（第一稿第二节，行号再核过）

`src/store/useAppStore.ts` 三个入口，值没变照样把房间版本号 `layoutVersion` 加 1：
- `setPackageId`（第 625 行起）：
  - 第 681 行 `layoutVersion + 1`；
  - 第 682 行 `selectedSlot: null`，卡片被关；
  - 第 689–705 行：墙没变就不出新提示，旧提示带退回的就清掉。
  - 数据层 `layoutState.ts` 第 467 行其实已挡了相同的套餐，store 这层没挡。
- `setLayout`（第 452 行起）：不比值，第 477 行 `layoutVersion + 1`。
- `selectAppliance` 的油烟机分支（第 591–612 行）：第 610 行无条件 `layoutVersion + 1`。别的机型分支按 `rebuilt` 决定（第 549、566、586 行）。

版本号一变，下面这些都拆掉重建：
- 3D 场景（`Scene.tsx` 第 126 行）；
- 左栏、标签、尺寸线、模块标签、规格卡（`App.tsx` 第 73、111、112、114、158 行）；
- 右栏的平面缩略图、粗装清单、安装清单（`RightPanel.tsx` 第 154、178、225 行；清单展开的组会收回）；
- 镜头那边清掉"停在换型号位置"的标记（`CameraRig.tsx` 第 316–318 行）。

## 三、修法：只在 store 一处挡（答案 3）

**改哪里**：只改 `src/store/useAppStore.ts` 三处，各在开头加一句"值没变就直接返回"。

1. `setPackageId`：`packageId` 和现在的一样 → 直接返回。
   - 版本号、选中的机型、布局、打开的卡片、提示条都不动（答案 1、6）。
2. `setLayout`：patch 里**只有那 9 个布局选项**（`sinkLeg`、`fridgeEnd`、`fridgeEndAbuts`、`cornerType`、`housingStyle`、`towerSide`、`coffeeLeg`、`hasIsland`、`islandOrientation`），并且每一项都和现在的一样 → 直接返回。
   - **滑杆的数字（墙长、岛台、烤箱塔高度、咖啡机高度）不在这 9 项里，照旧走原路**（答案 4：这一轮只查不修）。
   - 这一点是我照答案 3 和 4 一起推出来的做法，请你确认（见第十节 Q1）。
3. `selectAppliance`：这个开口现在选的就是这一台 → 直接返回。
   - 管所有开口，不只油烟机。别的开口今天点同一台本来就不重建（灶、烤箱塔、冰箱按 `rebuilt`，其余只改选中），加了这一句行为不变；油烟机是唯一会变的。见第十节 Q2。

**不改哪里**：
- 按钮不改（答案 3）：`primitives.tsx` 的 `Segmented`、`ModelCard.tsx`、`SwapPanel.tsx`。
- `layoutState.ts`、几何、柜体、清单算法、词典：一个字不改。
- `CameraRig.tsx`、`OcclusionFade.tsx`、`Scene.tsx` 不改。
  - 答案 2 是挡住以后自然的结果：版本号不变，标记就不被清。之后关卡片，镜头回重置视角；淡化也照"停在换型号位置时不淡化"继续。
- `openLink.ts` 不改（答案 5）。
  - 第 73 行打开链接时调 `setPackageId(link.packageId)`。链接里的套餐和页面开着的一样时，加了挡以后这一步不再把同一个套餐套一遍。
  - 用现有三条测试 `tests/shareLink.test.ts`、`tests/shareLinkCut.test.ts`、`tests/shareNotice.test.ts` 证明链接打开的房间、提示、计数不变。不另加测试。
- 别的东西照旧：换一台**不同**的油烟机照样重建（第 78 轮的设计）。换别的套餐、别的选项照样重建。

## 四、镜头和淡化：12e-2 的 D1 第六条、D12 要加的注明（拟稿，英文照两节原来的写法）

**D1 第六条**：加在"That, a zoom button, Reset, a fly-in to another machine, or a room built again in between — a package, a shape, an Undo, or anything on the Layout tab that builds the room …"那一段后面，原文不改：

```
   *Note, 2026-11-30 (item 13; Leo, 2026-11-30: 「换过型号、镜头还停在那个位置时，再点一次已选中的不算重建；之后关卡片，镜头回重置视角。」):
   a tap on the package, a layout choice or the model already chosen builds no room and ends nothing. The camera
   still stands where the swap put it, nothing is faded there, and closing the card then takes it to the reset
   view. "A room built again" above is a room that changed; until item 13 such a tap counted as one.*
```

**D1 第三条**（淡化）里同一个说法"The fade is back once the swap's view has ended … a room built again among them"：上面那条注明已经说了"a room built again"的意思。第三条不另加，免得同一件事写两处。要不要也加，见第十节 Q3。

**D12**：加在"*Amended with item 12e-2 (D1's sixth reason; Leo, 2026-11-20): closing the card just after a model swap … Closing it at any other time moves no camera, as before; `tests/modelCard.test.ts` still holds that.*"后面：

```
  *Note, 2026-11-30 (item 13): a tap on the package, a layout choice or the model already chosen changes nothing,
  the card included (Leo, 2026-11-30: 「再点一次已选中的套餐，完全不动，卡片也不关。」). Closing the card after such a
  tap moves the camera as it would have without it: to the reset view just after a swap, nowhere otherwise.*
```

## 五、新的单元测试 `src/store/sameChoice13.test.ts`：66 条，逐类（A–E 51 条，加 F 类 15 条）

五个套餐 × 三种形状（L、一字型、U），房间照 `packageSwitchNotice.test.ts` 的立法。
"什么都不动"指五样都不变：房间版本号、选中的机型、布局参数、打开的卡片、提示条。

- **A 类，15 条：套餐**。先打开油烟机的卡片，再点一次已选中的套餐。五样都不变（答案 1：卡片不关）。
- **B 类，15 条：布局选项**。9 个布局选项逐个用现在的值再设一次，每一个都不能动。
  - 有几个选项在某种形状的布局页签上不出现（例如一字型没有转角）。测试照样在 store 这层逐个设一遍：挡在 store 里，按钮出不出现不影响。
- **C 类，15 条：油烟机**。卡片开着，在卡里再选一次已选中的油烟机，五样都不变。
- **D 类，3 条：退回的提示**（答案 6）。每种形状一条：凡是换套餐以后留下带"退回"的提示的，再点一次那个套餐，提示还在，五样都不变。
  - L 型 10 次换套餐，一字型 10 次，U 型 8 次（测试里先断言至少有一次，防止空过）。
- **F 类，15 条：别的开口**（Leo 2026-11-30：「选机型的挡管所有开口，前提是证明别的开口行为不变」）。每个套餐每种形状，油烟机以外每个开口（灶、烤箱塔、冰箱、洗碗机、酒柜、冷冻柱、微波抽屉、咖啡机……，这个房间有的全部），卡片开着再选一次已选中的那台：五样都不变。**旧代码上应当本来就是绿的**；有一条不绿就停下来报，退回只挡油烟机的做法。
- **E 类，3 条：对照**。换别的套餐、别的布局选项、别的油烟机，版本号照样加 1。防止测试靠"什么都冻住"过关。

**先红（最终版本，2026-11-30 11:24 重跑）**：在旧代码上（`r24/wt-13` = 8b5c5fd 加这一个文件）。
- 结果：**48 红、3 绿**（3 绿是 E 类）。
- 输出：`red-final.json`、`red-final-each.txt`。测试里关了截断（`chai.config.truncateThreshold = 0`），每条红的全文都在。
- 每类红的样子：
  - A 类：`v1->2, card slot-hood->none`（一字型、U 是 `v2->3`：先切形状已经加过一次）；
  - B 类：`sinkLeg=back: v1->2; fridgeEnd=left: v2->3; … islandOrientation=parallel: v9->10`，9 个选项每个都重建一次；
  - C 类：`v1->2`；
  - D 类：L 型 `A->B: v2->3 toast yes->none; …`，十次换套餐每次提示都没了；一字型十次；U 型八次。

**故意改坏**（修好以后做，每次只改一处，改完复原再跑）：
1. 去掉 `setPackageId` 的挡 → A 类 15、D 类 3 要红。
2. 去掉 `setLayout` 的挡 → B 类 15 要红。
3. 去掉 `selectAppliance` 的挡 → C 类 15 要红。
4. 挡过了头，三种各试一次：
   - `setPackageId` 一律返回 → E 类"换别的套餐"要红；
   - `setLayout` 的挡不比值 → E 类"换别的布局选项"要红；
   - `selectAppliance` 一律返回 → E 类"换别的油烟机"要红。
5. 挡住了版本号却仍然关卡片（`setPackageId` 里只留 `selectedSlot: null`）→ A 类要红。
- 每一种各自要红，复原后全绿。记录每次的输出文件。

## 六、浏览器测试 `tests/sameChoice13.test.ts`（打算写成文件）

- 三档宽度：
  - 1440 × 900 鼠标；
  - 767 × 1024 手指；
  - 390 × 844 手指。
  - 手机上从「家电」列表选机器，不点场景里的标签。
- 看法和复现时一样：`cabinet-layer` 的编号、标签是不是同一个元素、镜头位置和缩放、卡片、提示条、淡化的柜体数。
- 守的几样：
  1. **再点一次已选中的套餐**：先换到 D，提示条带"退回套餐 A"。打开油烟机卡片，再点一次 D。
     - 编号不变、标签还是那些元素、镜头不动；
     - **卡片还开着**；
     - **提示还在，退回按钮还在**。
  2. **再点一次已选中的布局选项**：编号不变、标签不变、镜头不动。
6. **别的开口**（F 类的浏览器那一半）：灶、冰箱各一次，卡片开着再点一次已选中的那台，镜头位置和缩放前后不变、编号不变。旧代码上也要绿。
  3. **再点一次已选中的油烟机**（卡片开着、飞近）：编号不变、卡片还开着、镜头不动。
  4. **镜头的两种情况**：
     - (a) **换过型号**：在卡里换一台油烟机（镜头到换型号的位置，不淡化）→ 再点一次现在选中的那台 → 镜头不动、不淡化 → 关卡片 → **镜头回重置视角**（和按"重置"一样的位置、角度、缩放）。
     - (b) **没换型号**：飞到油烟机、卡片开着 → 再点一次已选中的那台 → 关卡片 → **镜头不动**（D12：别的时候关卡片不动镜头）。
  5. **对照**：点一个没选中的套餐、选项、油烟机，编号要变（真的重建）。
- **先红**：在 8b5c5fd 的构建上跑。1、2、3、4(a) 要红；对照要绿。
  - 4(b) 在旧代码上本来就是"不动"（今天再点会清标记，但没换型号时标记本来就没设），**红不了**。照 12e-2 的做法在测试旁注明，由故意改坏证明它守得住：让关卡片一律回重置视角 → 4(b) 要红。
- 浏览器测试都用 4174 端口，一次只跑一个。**跑之前先停掉 4180 的原型预览，并告诉你。**
- 修好以后，附近的现有浏览器测试单独先跑一遍：
  - `cameraKeep`、`fadeRebuild`、`modelCard`、`packageSwitchUndo`、`layoutTabSwitch`；
  - 链接的三条：`shareLink`、`shareLinkCut`、`shareNotice`（答案 5）。

## 七、滑杆：这一轮只查不修（答案 4）

- 读代码看到的：
  - 滑杆每次 input 事件都调 `setLayout`（`primitives.tsx` 第 135–138 行）。
  - 从别的数拖回原来的数，最后一步也是从别的数变过来，本来就该重建。
  - 但墙长滑杆往"放得下的最小值"以下拖时，每一下都被夹回最小值（第 137 行 `feasible && next < feasible.minIn ? feasible.minIn : next`）。当前已经是最小值时，就是用同一个数一下一下地调 `setLayout`，照代码每一下都重建。
- 这一轮怎么查：
  - 1440 真实鼠标，在 8b5c5fd 和修好后的构建上各一次；
  - 后墙、左墙滑杆各拖到最小值以下停住来回拖；
  - 别的滑杆拖走再拖回；
  - 键盘方向键顶在两头按；
  - 数 `cabinet-layer` 编号换了几次、数值变了几次。
- 有同样的毛病：另登记一项，原话照你的。这一轮不修。
- 因为挡只认 9 个布局选项（第三节），修好以后滑杆的行为应当和 8b5c5fd 一样。上面在两个构建上各查一次，就是为了证明这一点。

## 八、像素证明（照第一稿）

- 旧版本：8b5c5fd 的副本构建（不用 git archive，不带 dev 标记）。
- **必须全同**：
  - 45 个状态：画布和整个画面逐像素相同；
  - 30 个默认房间：画布相同（遮盖层都隐藏）；
  - 三个 dump（L、一字型、U）：几何和文字逐字节相同。
- 有意要变的只在"再点一次已选中的"之后，像素状态里没有，靠第五、六节的测试证明。

## 九、文档改动（随这一轮提交，原文拟好）

**1. 顺序那一处（"Where the order stands"），旧的旁边加注明，不改原文**

12f 那一行（第 12212 行起）末尾加：
```
    *Note, 2026-11-30: item 13 goes first; 12f waits until Leo has answered (Leo, 2026-11-30: 「第 13 项先做，12f 等我答完再做。」).
    Since 2026-11-29 its questions carry the page's own examples, a prototype of 甲, 乙 and 丙 is local (not in the
    repository), and the twenty currents are an answer sheet; still nothing in it decided.*
```
第 13 项那一行（第 12222 行）末尾加：
```
    *Note, 2026-11-30: its turn now, before 12f (Leo, 2026-11-30: 「第 13 项先做，12f 等我答完再做。」); its plan answered by
    Leo the same day (item 13, below).*
```
（提交时第 13 项那一行还要按这一轮的结果再写一句，到时候拟好给你看。）

**2. 第 13 项的登记**（第 13809 行那一条下面加一段，你的六条原话）：
```
      - **Leo's answers, 2026-11-30** (to the first draft of its plan, 2026-11-29), word for word:
        1 「再点一次已选中的套餐，完全不动，卡片也不关。」 2 「换过型号、镜头还停在那个位置时，再点一次已选中的不算重建；之后关卡片，
        镜头回重置视角。」 3 「只在 store 一处挡，按钮上不另挡。」 4 「滑杆拖回原来的数，这一轮只查不修；有同样的毛病就另登记。」
        5 「分享链接用现有三条测试证明不变就够。」 6 「再点一次已选中的套餐，退回的提示留着。」
```

**3. D1 第六条、D12 的注明**：第四节那两段。

**4. 8b5c5fd 自己上线的补记和待办的 Done**
- 日期照你说的改：Done 写比对做完的那天 2026-11-30；补记写 "2026-11-29 to 30"。
- **推送的开始时间**：在 `docs/plans/item12e3-2026-11-23/raw/release-record-2026-11-28/steps.log` 第 10 行（`steps-final.log` 第 10 行同）：`git push 22:17:34-22:17:37 exit=0`。所以补记保留 "pushed 22:17:34-22:17:37"。
  - 上次报告只写了结束时间，是我报告里省掉了，日志里有。

放在 12e-3 的 "Shipped" 下面、图片那一段之后：
```
      - **The release commit's own release: `8b5c5fd`** (docs only; checked as the next round's first step, 2026-11-29
        to 30; Leo, 2026-11-28: 「写一条待办：这一次上线记录提交自己的部署和 20 个文件对比，由下一轮开工第一步核对后补记。」). Before the push, CI's three
        commands in a fresh worktree of `8b5c5fd`, 2026-11-28: `npm ci` 22:16:05-22:16:15, `npm run test:unit`
        22:16:15-22:17:06 (156 files, 4,713 passed), `npm run build` 22:17:06-22:17:29, each exit 0; pushed
        22:17:34-22:17:37 (`e600893..8b5c5fd`). Pages run 46232820974: build 22:17:41-22:18:45 and deploy
        22:18:49-22:18:59 (local time, GitHub's record), each a success. Built at `8b5c5fd` with the counter's address in
        a fresh worktree with its own `npm ci` (2026-11-29 23:59:39 to 2026-11-30 00:00:02, exit 0): `index-D4PbL4cQ.js`,
        741,064 bytes. Compared with the twenty files fetched from the live site (2026-11-30 00:00:03-00:00:11): **twenty
        of twenty the same byte for byte**. Against `e600893`'s live files (fetched 2026-11-25) only the main chunk and
        `index.html` differ; the other 18 are the same byte for byte. The output is local, under
        `docs/plans/item12e3-2026-11-23/raw/live-check-2026-11-29/`, not committed.
```
待办那条（第 12208 行起）末尾加：
```
    *Done 2026-11-30: see 12e-3's "Shipped".*
```

**5. 这一轮自己的记录**（第 13 项的 "Shipped" 等）：上线以后照前几轮的做法，另一次提交。

## 十、确认过的（2026-11-30）

- Q1：「setLayout 只挡 9 个布局选项，不挡滑杆的数。」
- Q2：「选机型的挡管所有开口，前提是证明别的开口行为不变。」
- Q3：「D1 第三条不另加注明。」

## 十一、做的顺序（2026-11-30 改）

1. **主文件夹里**改 `useAppStore.ts` 三处，加两个新测试文件（单元、浏览器）。别的源文件一个不动，要动先报。**另拉的干净副本只用来跑先红和故意改坏**。
2. 单元测试：新测试全绿；故意改坏逐条红（在副本里）；单元全套跑一遍。
3. 停掉 4180 的原型预览并告诉你。
4. 浏览器测试一个接一个：新的一条（先在副本的旧代码上跑先红），加附近八条。
5. 滑杆的检查（第七节），8b5c5fd 和修好后的构建各实拖一次。
6. 构建和 8b5c5fd 的构建逐个文件比；像素和三个 dump（第八节）。
7. 起预览，报主文件名。**停下来等你看**。
8. 你说"预览可以"后改文档（第九节）。
9. 报预计几点结束，等你说"可以跑" → 全套测试（按 2 小时 15 分排）。
10. 提交说明给你看 → 提交。
