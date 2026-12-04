*Note, 2026-12-04: confirmed by Leo the same day (「预览可以。链接提示的正式计划我确认，四个问题都照你写的定。」); his answers to its section 五 are under "The link notice" in decisions.md. Paths in it are local, not in the repository: `raw/…` folders are under `docs/plans/item12f-2026-11-20/raw/` (this round's proof in `raw/linknotice-2026-12-04/`, the main folder's steps in `raw/linknotice-main-2026-12-04/`); `r36/wt-ln` and `r36/wt-red` are this machine's scratch folder. The plan's paths are kept as written.*

# 链接提示出错 正式计划（2026-12-04 夜，在 7839bfa 上重写，等 Leo 确认）

- 底子是 `7839bfa`（12f 上线、上线记录也上线以后）。
- 下面提到的四个代码文件，在 05be262 和 7839bfa 之间一行没变（`git diff 05be262 7839bfa` 对这四个文件是空的）；行号都在 7839bfa 上重新核过。
- 这一轮的代码只在副本里做：`r36/wt-ln`（本机临时文件夹）。主文件夹不改，不提交。
- 先红用另一个副本：`r36/wt-red`（7839bfa 加最终版的测试）。
- 日志和结果都在本地 `docs/plans/item12f-2026-11-20/raw/linknotice-2026-12-04/`，不提交。

## 零、你定的（原话）

2026-12-03：
1. 「链接提示出错这件事单独一轮修，排在 12f 上线之后。」
2. 「修法照你的计划：打开链接时把每一行的项目名定下来；兜底提示给链接提示加关闭；补测试。」不用退回 slots.json 名字的那种小改法。
3. 「换套餐时不收起链接提示，D23 不改。」

对初稿的四条答复（2026-12-03）：
1. 「关闭以后把出错的标记一起清掉，加测试守。」
2. 「提示行的写法搬进 shareNoticeText.ts，可以。」
3. 「浏览器测试测 D 换 A 和 E 换 C 就够。」
4. 「两个测试文件的名字可以。」

2026-12-04：「第三件：链接提示这一轮，在副本里做全」。

## 一、毛病

- 打开一个不完整的链接，提示条列出链接里缺的项。
- 提示条不关，换到另一个套餐。
- 提示条重画时，每一行的项目名按"现在的房间"去找开口的名字。
- 现在的房间没有那个开口，就抛错：
  - `TypeError: Cannot read properties of undefined (reading 'labelKey')`；
  - 出在 `src/data/machineLabel.ts` 第 112 行，`slotLabelKey` 里的 `SLOT_BY_ID[slotId].labelKey`；`SLOT_BY_ID` 只装当前套餐的开口。
- 链接提示的围栏接住这个错，显示兜底提示。兜底提示关不掉：
  - 重试：重画，又抛同一个错；
  - 提示条自己的 ×：在出错的那一块里，跟着一起没了；
  - 兜底提示只有"重试"，没有"关闭"。
- 线上早就有：05be262、8b5c5fd 上一样（`raw/fence-2026-12-02/`）。

## 二、改哪些文件（7839bfa 的行号）

### 1. 打开链接时把每一行的项目名定下来

- `src/store/useAppStore.ts`：
  - `ToastMessage`（第 71 行 `notice?` 后面）加一项 `noticeItems?: string[]`，+8 行（含说明）。
  - 每一行一个文案键，和 `notice` 的行一一对应。
  - 不改 `NoticeLine`：shareLink.test.ts 里比对 `notice` 的测试一条不动。
- `src/store/openLink.ts`：
  - 第 14 行后，从 `./shareLink` 多引一个 `noticeItemKey`。
  - 第 186 行，立提示时加 `noticeItems: lines.map((line) => noticeItemKey(line.field, line.to))`。
  - 此刻链接的房间还在，名字和以前打开时完全一样。+11 −1。
- `src/ui/shareNoticeText.ts`（新文件，37 行）：提示条每一行的文字。
  - 原来写在 `SceneControls.tsx` 的 ShareNotice 里（第 265–286 行），原样搬出来（你的答复第 2 条）。
  - 只改一处：项目名先用 `noticeItems`；没有这一项的提示才照旧现找。
- `src/ui/SceneControls.tsx`：
  - 第 6 行：不再引 `LINK_FIELDS`、`noticeItemKey`，改引 `noticeLineTexts`。
  - 第 188 行：ShareNotice 多传 `items={toast.noticeItems}`。
  - 第 265–286 行：换成一行 `noticeLineTexts(...)`。

### 2. 兜底提示给链接提示加关闭

- `src/ui/SceneControls.tsx` 第 186 行后：链接提示的围栏加 `onClose={dismissToast}`（+3 行，含说明）。
- 兜底提示里就有"关闭"，和配置单页一样；文字用现成的 `quote.close`（关闭 / Close），不加新句子。

### 3. 关闭以后把出错的标记一起清掉（你的答复第 1 条，试修里没有）

- `src/ui/PartFence.tsx`：
  - 第 44 行前加 `partFailedNow(part)`：读"这一块现在算不算出错"。`usePartFailed`（第 45–47 行）改用它，行为不变。
  - 第 55 行 `onClose` 的说明：从"配置单页的出口"改成"这一块的出口（配置单页、链接提示）"。
  - 第 60 行：`class Fence` 加 `export`，单元测试才拿得到。
  - 第 93 行后（`retry` 之后）加 `close`：先把这一块的出错标记清掉，再调外面给的 `onClose`。
  - 第 100 行：兜底提示的"关闭"接 `this.close`，不再直接接 `this.props.onClose`。
- 为什么链接提示要这样，配置单页不用：
  - 链接提示一关，整个围栏跟着提示条拿掉，标记就一直留着。
  - 配置单页的围栏一直在；关掉时 `also` 变了，围栏自己重试，标记本来就会清。
  - 所以配置单页点"关闭"时多清一次，结果和以前一样。
- 现在页面上只有 3D 场景读这个标记（App.tsx 第 43 行读 `scene`），所以这一处页面上看不出差别，靠单元测试守。

### 不改的

- 换套餐时不收起链接提示（D23 不改）。
- 链接的读法、提示条的行、样子、行数都不动。
- `shareLink.ts`、`machineLabel.ts`、`slots.ts`、`fault.ts`、`App.tsx`、文案（en/zh/reviewed）、`data/` 都不动。
- 改的代码文件只有上面五个（四个改，一个新加），加两个新测试文件。

## 三、测试（名字照你的答复第 4 条）

### `src/store/linkNotice.test.ts`（单元，125 条）

- 每个套餐、每种形状，两类链接：
  - 截短的链接 `?v=2&pkg=X&shape=Y&lang=zh`；
  - 完整链接去掉一个开口的型号（每个开口各一条）；
  - 合计 120 条链接。
- 每条链接：打开，记下提示条每一行的中文和英文（旧写法，链接的房间还在）。
- 再从头打开，一次换一个别的套餐或形状：提示条还在的，每一行中英文都要和打开时一字不差，不许抛错。
- 一条总数检查：所有链接合计读过的提示多于 480 次。
- 一条单列：D 的链接换到 A，提示条还在，每一行和换之前一样。
- 新加两条，守"关闭以后清标记"：
  - 兜底提示画出来的"关闭"，接的是围栏自己的 `close`，不是绕过围栏；
  - 链接提示出错后点关闭：标记清掉，提示条也关了。

### `tests/linkNotice.test.ts`（浏览器，6 条；照你的答复第 3 条，只测 D 换 A 和 E 换 C）

- D 的链接换到 A、E 的链接换到 C，电脑鼠标、手机手指各一次：
  - 不出兜底提示；提示条还在，展开后每一行和换之前一样；套餐确实换了；控制台没有错误。
- `?fault=link-notice` 让提示条故意出错（电脑、手机）：
  - 兜底提示出来；点"关闭"，兜底提示和提示条都没了；再点套餐 B，什么都不出错。

## 四、证明（都在副本里跑，一个接一个）

1. 先红：在 `r36/wt-red`（7839bfa 加最终版测试）上跑新测试。
   - 单元测试要 `shareNoticeText.ts` 才能跑，所以把这个新文件也放进去；旧代码里页面不引它，提示条照旧现找名字。
   - 浏览器测试用 7839bfa 自己的打包（打包时把单元测试和 `shareNoticeText.ts` 挪开，tsc 才过；打完放回，逐字节核对）。
2. 转绿：`r36/wt-ln` 上新单元测试全过；单元测试全套；打包。
3. 浏览器，一个接一个：linkNotice、partFence、shareLink、shareLinkCut、shareNotice、sameChoice13、power12f。
4. 故意改坏，一处一处，各自变红，放回后按校验和核对：
   - 改坏 1：打开链接时不定项目名（openLink.ts 去掉 `noticeItems`）。应红：单元 39 条链接加 D 换 A，共 40 条（和没修的代码红的同样那些）；浏览器换套餐 4 条。
   - 改坏 2：链接提示的围栏去掉关闭。应红：浏览器关闭 2 条。
   - 改坏 3：关闭以后不清标记（`close` 里去掉清标记那一句）。应红：单元"关闭后清标记"那一条。
   - 改坏 4：兜底提示的"关闭"绕过围栏，直接接外面的 `onClose`（就是旧写法）。应红：单元"接的是围栏自己的 close"那一条。
5. 构建：和 7839bfa 自己的打包逐个文件比。
   - 有意要变：主文件（`index-*.js`）、`index.html`。
   - 必须相同：其余 18 个（CSS 不变：没有新的样式类，"关闭"按钮的样子配置单页早就用着）。
6. 像素：45 个状态、30 个默认房间（所有叠加层藏起来），旧新各拍两次、交替拍。
   - 必须相同：画布全部相同；屏幕上只许已知的三种抖动。
   - 没有有意要变的：这些状态都不出链接提示。
7. 三个 dump（L 型、一字型、U 型）：
   - 必须逐字节相同：这一轮不碰数据、规则和房间。
8. 做完把副本里的改动存成一份 diff，放进本地 raw。

## 五、要你定的

1. `PartFence.tsx` 为了单元测试，多导出两样：`Fence`（原来不导出）和 `partFailedNow`。可以吗？还是你要另找不导出的测法？
2. 改 `close` 以后，配置单页点"关闭"也会走这一步（先清标记再关）。页面上和以前一样。可以吗？
3. "关闭后清标记"只靠单元测试守，浏览器里看不出来（页面上没有地方显示这个标记）。够吗？
4. 正式做进主文件夹时，全套测试多 1 个浏览器文件（约 45 秒）和 1 个单元文件（约 10 秒）。全套按 2 小时 30 分排不用改。
