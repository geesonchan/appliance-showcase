*Note, 2026-12-03: paths in this plan without a folder (`steps.log`, `download-list.txt`, `count12f.mjs`, `count12f.out`) are under this folder's `raw/plan-2026-12-01/`, and `pdf-sha256.txt` under `raw/manuals-2026-12-01/`; `../plan-2026-11-24/` and `../prep-2026-11-29/` (and `prep-2026-11-29/answerProbe.json`) are `raw/plan-2026-11-24/` and `raw/prep-2026-11-29/`; `r24/…`, `r25/…` and `r26/…` are this machine's scratch folder; all local, not in the repository. Leo's answers to it are in its section 零之二 and, with those after it, under 12f in decisions.md. The pictures in `small/` (11 files, 1,443,070 bytes) are made smaller from local originals: the four `12f-proto-*` from the prototype of 2026-11-29 (`raw/prep-2026-11-29/compare/`), the seven `12f-built-*` from the built preview of 2026-12-02 (`raw/impl-2026-12-02/preview-shots/`).*

# 12f 正式计划：页面上写回路电流的地方，照丙写（2026-12-01）

- 只写计划。你确认之前不动主文件夹的代码、数据和文档，不提交。
- 行号以 05be262 为准。从 8b5c5fd 到 05be262，`data/`、`src/data/`、`src/i18n/`、`src/ui/` 都没有改动（`git diff --quiet` 为空）。
- 第一稿：`../plan-2026-11-24/item12f-plan-draft1b.md`（2026-11-24）。
- 准备材料：`../prep-2026-11-29/`（原型、答题单、对照图）。
- 本稿的日志：`steps.log`。每步的起止时间和 exit code 都在里面。

## 零、你定的（2026-12-01，原话）

答案：
1. 「写法用丙。」
2. 「丙新加的那一条，开头用"回路和断路器："，英文 Circuit and breaker:。」
3. 「清单因此多一条，可以。」
4. 「店里做法那段话，清单写全，规格卡和配置单写短的。」
5. 「店里做法管所有 240V、电器要 40A 的地方，D 的 L 型和 U 型也管。」
6. 「英文用 shop practice。」
7. 「PH36HWS 的电流改成 15A，出处是安装指南印刷第 7 页的 15A 回路。」
8. 「规格卡电源那一行写回路的数，不写机器自己的用电量。」
   - 酒柜、两台 Zephyr、JVM、T18IW100SP 这几台的 15A 不改。
9. 「20 条开口电流，我认第 10 条（咖啡机位 120V 15A）和第 18 条（D 的烤箱塔 240V 40A）。其余 18 条登记成页面不显示、出处未核，不类推，不改数。」
10. 「缺的说明书，只从 Bosch、Thermador 自己的网站下载清单里列出的那些，我同意。」
    - MD24BS 和 MFGS4030RS 官网没有安装说明的，照实写查不到，不拿通用的说明书顶。

这一轮不动的：
1. 「专线」后缀照旧。
2. PHxxGWS 配某些风机要 20A 断路器那句，不写进页面，登记一条。
3. slots.json 第 208、382 行不动。
4. 风机的电流页面不显示，不用处理。11-24 那稿里"页面各 15A"的说法加注明更正（第十节第 6 条）。
5. README 和原页对不上的几处，这一轮顺手改正，只动文档，逐处列新旧原文（第十节第 7 条）。

## 零之二、你 2026-12-02 定的，和因此改的计划（这一节是 2026-12-02 加的）

你的原话（2026-12-02）：
- 「12f 的正式计划我确认了，可以动手。先改计划里几处，再照计划做。」
- Q1「扩容那句照出，后面带上店里做法。」这一句也进 reviewed.json。只在开口是 240V 40A 时带括号里那半句；别的扩容情况照旧。
- Q2「HIS8055U 这一轮不改，只登记。」登记写清两本各写什么、页码，和"需新增 240V/50A 专线"那句要一起定。
- Q3「两台洗碗机写 15A。」出处写安装说明那句"15 or 20 amps"和页码。改完用 dump 核清单没有多出扩容的提示；多出来就停下来报。
- Q4「T36FT820NS 不改，留 15A。」和 T18IW100SP 同样处理，文档里写明规格表的原文。
- Q5 只记下，不改。
- Q6「下载的 16 本说明书不放进仓库。」文档里写只在本地，并写厂家的地址；README 不加行。
- 第十二节：「B、E 烤箱塔换这两台时，清单不加电流那一条，只在规格卡和配置单上写。」「rule.ovenCircuit.manual 不要。」今天没有房间用到的句子不进词典。「README 第 31 行加 PH36HWS 出处那一句，可以。」
- 新句子：第四节的 1、2、3、5、6、7 六句和 Q1 那一句，中英文都认，可以写进 reviewed.json。
- 计划改一处：shopBreakerFor 的条件写成：240V、大于 30A、小于 50A → 50；别的都是 null。50A 以上的不许算成 50。测试里加 240/60 → null；故意改坏里加一条：把上限去掉，这一条要红。

因此改的地方：
1. 第四节第 4 句 `rule.ovenCircuit.manual` 删掉。说明书写 30A、50A 的双门烤箱（今天没有），清单就不写回路那一条。
2. 第四节加第 8 句 `rule.ampUpgradeShop`（Q1，原文照第五节 Q1 的丙）：
   - 中：「现有回路需扩容至 {amps}A（店里做法：240V 40A 的回路电工一般已备 50A 断路器，请电工确认）」
   - 英："Existing circuit must be uprated to {amps}A (shop practice: a 240V 40A circuit usually already has a 50A breaker; have the electrician confirm)"
   - {amps} 和今天的 `rule.ampUpgrade` 一样，是机器的数；今天用到它的只有 MEM301WS 的 50A，显示出来和你认的原文一字不差。
3. 第六节 `shopBreakerFor`：240V、大于 30A、小于 50A → 50；别的都是 null（60A 也是 null）。
4. 第七节加两个文件（Q1 和 Q3 要的，原来的清单里没有）：
   - `data/rules.json`：`amp-upgrade` 加一个条件"开口不是 240V 40A"；新加 `amp-upgrade-shop`，只在开口是 240V 40A 时出，用第 8 句。规则引擎（rules.ts）不改。
   - `data/appliances.json`：SHV78CM3N、SHX78CM5N 的 `amps` 12 → 15（Q3）。
5. 出处写在哪：appliances.json 每台只有一个 `sourceUrl`（规格表的地址），没有写一个数出处的地方；加字段要改 schema.ts。**这一轮不加字段**，出处写在 `powerLine.test.ts` 那张表每一行旁边，文档里（第十节）再写一遍。这和第三节第 4 条、第十节第 5 条说的"写进 appliances.json 的出处"不一样，列成问题等你定。
6. 第八节：shopPractice.test 加 240/60 → null、240/45 → 50；故意改坏加第 6 条"把上限去掉"（240/60 要红），第 7 条"Q1 的条件去掉"（扩容那句在别的开口也带括号，要红）。
7. 第十节：Q2、Q4、Q5、Q6 的登记照你的话写；README 第 31 行照写；不加 16 行。

## 一、开工第一步：05be262 自己的上线，只核对（结果）

- 新拉的干净副本 `r26/wt-live`（05be262），自己跑 `npm ci`：22:58:14–22:58:20，exit 0。
- 带计数器地址构建：22:58:20–22:58:41，exit 0。
  - 主文件 `index-wJ8WjT17.js`，741,348 字节，带着 05be262 的版本戳。
- 线上 20 个文件（22:58:42–22:58:50，都是 200）：**20 个全部逐字节相同**。
- 和 8432ceb 的线上文件（`r25/live`，2026-12-01 17:26:30 取的）比：只有主文件和 index.html 不同，其余 18 个相同。
- 输出：`docs/plans/item13-2026-11-29/raw/release-record-13/live-check-05be262/`（cmp-live.txt、run-46825320403.json 等）。
- 补记原文拟好了，见第十节第 1 条；现在不写。
- 副本 `r26/wt-live` 留着，删要你点头。

## 二、下载的说明书，和读到的

### 下载
- 16 个文件，40,512,974 字节，都从 media3.bsh-group.com（Bosch 和 Thermador 页面上的文件）下载。
  - 名单和大小和 2026-12-01 那份清单逐个对过，0 处不同（`download-list.txt`）。
  - 23:01:09–23:01:27 下完，大小逐个相同，每个都是 PDF。
- 放在 `docs/plans/item12f-2026-11-20/raw/manuals-2026-12-01/pdf/`（本地，不进仓库）。
  - 校验值：`pdf-sha256.txt`。
- 要不要进仓库（放进 `docs/reference/`、README 加行）：等你定（第五节 Q6）。
- Maytag 的 MFGS4030RS 不在 Bosch、Thermador 网站上，没下。
- MD24BS 没有安装说明可下，通用的 MicroDrawer 说明书没下。

### 读到的电流、断路器、回路（原文；页码写"印刷第 N 页（文件第 M 页）"，两个一样就只写一个）
- **HIS8055U**（Bosch 感应炉）
  - 规格表 `19837387_HIS8055U Spec Sheet.pdf` 第 1 页（没印页码）："Circuit breaker 40 A"，"Volts 208V / 240V"，"Watts 8,000 W"。
  - 安装说明 `9001805168_D.pdf`（英、法）印刷第 13 页："Use only cord kits rated 208/240 volts, 50 amperes"，"a correctly polarized 240-Volt circuit"。**没写断路器多大。**
  - `9001805279_C.pdf` 是同一本的西班牙文版，第 13 页同样写 50 安培的线。
  - **页面今天写 240V 50A**（规格卡、配置单；灶位换它时清单「需新增 240V/50A 专线」）。规格表写的断路器是 40 A。见 Q2。
- **SHV78CM3N、SHX78CM5N**（Bosch 洗碗机）
  - 规格表第 1 页（两本一样，没印页码）："Current 12 Amps"，"Volts 120 V"，"Watts 1440 W"。这是机器的用电量。
  - 安装说明 `9001831461_A.pdf` 印刷第 6 页："connected to a dishwasher-dedicated, properly grounded electrical circuit with a fuse or breaker rated 15 or 20 amps"。
  - `9002059335_A.pdf` 文件第 9 页（这一页没印页码），同一句。
  - `9001568307_C.pdf` 是 1 页的门板模板，没有电。
  - 两本安装说明封面只写 "Dishwasher"，没写型号；它们是挂在这两台的产品页上的。
  - **页面今天写 120V 12A**（机器的用电量）。答案 8 说写回路的数，回路是"15 或 20 A"。见 Q3。
- **PRG304WH、PRG366WH**（Thermador 燃气炉）
  - 规格表各自第 1 页（"Page 1 of 5"）："Circuit Breaker 15 A"，"Volts 120 V, 60Hz"。
  - 安装说明 `8001265281_A.pdf` 印刷第 17 页的表 "Dedicated circuit"："Pxx366Wx 120 VAC 15 Amps"、"Pxx305Wx 120 VAC 15 Amps"。
    - 封面列着 PRG304WH，可表里没有 "Pxx304"。PRG304WH 的回路只有规格表的 15 A 可依。
  - 页面今天写 120V 15A，**和说明书一致**。
- **MD24BS**（微波抽屉）
  - 规格表第 1 页（"Page 1 of 3"）："Circuit Breaker 15 A"，"Volts 120 V"。
  - 安装说明：Thermador 网站上查不到（产品页和两个服务页都没有）。
  - 页面今天写 120V 15A，**和规格表一致**。开口是 120V 20A（slots.json 第 249 行，页面不显示）。
- **T36BT120NS、T36IT100NP**（冰箱）
  - 规格表各自第 2 页（"Page 2 of 6"、"Page 2 of 5"）："Required Power Supply 110-120 V, 60 Hz, 15 Amp"。
  - 页面今天写 15A，**一致**。
- **T36FT820NS**（冰箱）
  - 规格表第 2 页（"Page 2 of 4"）："Required Power Supply 110-127 V, 60 Hz, 10 Amp"。
  - 安装说明 `9001590388_C.pdf`：24 页，14 页没有文字（图页），有文字的页里没有电流。图页没有逐页看。
  - **页面今天写 15A**，规格表写 10 Amp。见 Q4。
- **MFGS4030RS**：查不到（Maytag，不在 Bosch、Thermador 网站上；也没有安装说明可下）。

### 第一稿"查不到"的，现在补上的
- HIS8055U：规格表 Circuit breaker 40 A（和页面不同，Q2）。
- 两台洗碗机：回路 15 或 20 A（安装说明）；12 A 是机器的用电量（规格表）。
- PRG366WH：15 A（规格表、安装说明第 17 页）；PRG304WH：15 A（规格表）。
- MD24BS：15 A（规格表）。
- T36BT120NS：15 Amp（规格表第 2 页）。T36IT100NP 同。
- T36FT820NS：10 Amp（规格表第 2 页，和页面的 15A 不同，Q4）。
- 仍然查不到：MFGS4030RS；MD24BS 的安装说明。

## 三、丙落到页面上的每一处（房间数从 758 个房间数出来）

- 数法：`count12f.mjs` 读 `prep-2026-11-29/answerProbe.json`。
  - 那是 8b5c5fd 上立起的 758 个房间：每个套餐、每种形状的默认房间，加逐台换型号。
  - 和三个 dump 对过：L 538、一字型 108、U 112，共 758 个房间；带烤箱把手那句的 111 + 2 + 30 = 143，两边一样。
- 页面上 240V、要 40A 的机器只有两台：**PODS302B、PO302W**（appliances.json）。
  - Q2 如果把 HIS8055U 改成 40A，它也会进来，见第五节。

### 1. 清单：烤箱把手那句拆成两条（新的一条开头「回路和断路器：」）
- 只在 D 的烤箱位（`slot-oven`）。那里今天就有把手那句，共 **143 个房间**：
  - D 的 L：PODS302B 110 个（今天写 240V 40A），PO302W 1 个（240V 40A）；
  - D 的 U：PODS302B 29 个（240V 40A），PO302W 1 个（240V 40A）；
  - D 一字型：PODS302B 1 个，PO302W 1 个（今天写 240V 50A，开口的数）。
- 143 个房间里，烤箱都是 240V 40A，所以每个房间都多出这一条。清单条数加 1（烤箱组从 7 条变 8 条，双门烤箱从 4 条变 5 条，原型里看到过）。
- D 一字型这 2 个房间：今天那句的 50A 是开口的数（你 2026-11-18：「一字型D的电路，清单写50A是对的」）。改成丙以后，新的一条写"说明书写 240V 40A"，50A 由店里做法那半句"电工一般备 50A 断路器"说出来。
- B、E 的烤箱塔（`slot-microwave`）换成这两台时（各 6 个房间）：清单里今天没有带电流的句子，**这一轮也不加**。电流只在规格卡和配置单上出现（下面第 2、3 条）。请你确认（第十二节第 1 条）。

### 2. 规格卡：「电源」一行拆成两行
- 机器是 240V、要 40A 时，规格卡写两行：
  - 「电源（说明书）」：240V · 40A · 专线
  - 「电源（店里做法）」：短的那句
- 出现在这两台的规格卡打开时（选中那个开口）。有这两台中一台的房间共 **155 个**（`count12f.out` 第 B 组）：
  - D 的烤箱位 143 个（同上）；
  - B、E 的烤箱塔：两台 × 两个套餐 × 三种形状，12 个。
- 别的机器：规格卡照旧一行（专线照旧）。

### 3. 配置单：那一行的电源照规格卡写两段
- 配置单每台机器一行，用 " · " 连起来。这两台那一行：
  - 「电源（说明书） 240V · 40A · 电源（店里做法） 短的那句 · …」（原型丙的样子）。
- 出现在这两台在的 **155 个房间**，配置单打开就有。
- 配置单的 JSON（`QuotePage.tsx` 第 64 行）：读的是机器的 `requires`，不受影响，照旧。实现时核一遍。
- 复制的摘要（quote.ts 的 formatQuote）：只带清单的发现。新的一条会跟着出现，143 个房间。

### 4. PH36HWS 改成 15A（答案 7）
- 数据改一处：`data/appliances.json` 里 PH36HWS 的 `requires.amps` 3 → 15，出处写安装指南印刷第 7 页（文件第 11 页）"The unit requires a 120V AC, 60Hz. 15A branch circuit"。
- 页面上变的：PH36HWS 的规格卡和配置单那一行，「120V · 3A · 专线」→「120V · 15A · 专线」。
- 出现在 **147 个房间**：A 的 L 110、U 14、一字型 15，加 B、D、E 换成它的 8 个。
- 清单：PH36HWS 15A 不比油烟机开口的 15A 大，不会出「扩容」那句；实现时用 dump 核。

### 5. 不变的地方
- 咖啡机那句「120V {amps}A 电源」（第 10 条开口，你认了）：不动，238 个房间（D 的 L 113、U 32，E 的 L 75、U 18、一字型 18）。
- 「需新增 {V}V/{A}A 专线」（灶位换感应炉、嵌入灶，18 个房间）：不动。
  - HIS8055U 那 12 个房间的数，要等 Q2。
- 「现有回路需扩容至 50A」（D 的 L、U 换 MEM301WS，各 1 个房间）：等 Q1。
- 开口的数、粗装、尺寸线旁的字：都不动。

## 四、新句子中英文全文（进 reviewed.json 的逐句列出，等你读）

写法照词典里旁边的句子：
- 中文用全角分号「；」、冒号「：」；
- 英文用 "; "；
- 电流写 "240V 40A"（和今天把手那句一样）；
- 把手的高度照 D25 用 ″。

### 清单（改两句、加两句）
1. `rule.steamOven.handle`（改，已审过的句子，要重读）
   - 中：「蒸烤箱下门把手在 {handleIn}″」
   - 英："Steam oven lower door handle at {handleIn}″"
   - 今天是「蒸烤箱下门把手在 {handleIn}″；240V {amps}A 专用回路」，去掉后半句。
2. `rule.doubleOven.handle`（改，同上）
   - 中：「烤箱下门把手在 {handleIn}″」
   - 英："Oven lower door handle at {handleIn}″"
3. `rule.ovenCircuit.shop`（新；143 个房间都用这一句）
   - 中：「回路和断路器：说明书写 240V {amps}A 专用回路；店里做法：240V 一般只有 30A、50A 两档，电器要 {amps}A，电工一般备 {breaker}A 断路器」
   - 英："Circuit and breaker: its manual, 240V {amps}A dedicated circuit; shop practice: 240V circuits come in 30A and 50A, so for a {amps}A appliance the electrician usually fits a {breaker}A breaker"
4. `rule.ovenCircuit.manual`（新；今天没有房间用到）
   - 中：「回路和断路器：说明书写 240V {amps}A 专用回路」
   - 英："Circuit and breaker: its manual, 240V {amps}A dedicated circuit"
   - 用在：双门烤箱的说明书写 30A 或 50A、店里做法不另说的时候。今天两台双门烤箱都是 40A，所以 0 个房间。要不要这一句，请你定（第十二节第 2 条）。

### 规格卡、配置单（加三句）
5. `spec.powerManual`（新）
   - 中：「电源（说明书）」
   - 英："Power (manual)"
6. `spec.powerShop`（新）
   - 中：「电源（店里做法）」
   - 英："Power (shop practice)"
7. `spec.shopBreaker`（新，"短的那句"）
   - 中：「{breaker}A 断路器（240V 一般只有 30A、50A 两档）」
   - 英："{breaker}A breaker (240V circuits come in 30A and 50A)"

- 以上 7 句都进 reviewed.json（中英各一条），"approval": "read"，写明你哪天读过。
- 原型里丙的规格卡和配置单就是 5、6、7 这三句；清单那句是原型丙的 `power2`，开头照你的答案 2。

### 实际例子（D 的 L 配 PODS302B，把手 34″）
- 清单：
  - 「蒸烤箱下门把手在 34″」
  - 「回路和断路器：说明书写 240V 40A 专用回路；店里做法：240V 一般只有 30A、50A 两档，电器要 40A，电工一般备 50A 断路器」
- 规格卡：
  - 「电源（说明书）  240V · 40A · 专线」
  - 「电源（店里做法）  50A 断路器（240V 一般只有 30A、50A 两档）」
- 配置单那一行：「电源（说明书） 240V · 40A · 电源（店里做法） 50A 断路器（240V 一般只有 30A、50A 两档） · …」

## 五、问题，等你定（不替你定）

### Q1（你要我列的）：MEM301WS 换进 40A 的开口
- 今天：D 的 L、U，烤箱开口 240V 40A（packages.json 第 349 行）。换成 MEM301WS（240V 50A），清单出：
  - 「现有回路需扩容至 50A」/ "Existing circuit must be uprated to 50A"
  - 共 2 个房间（D 的 L 1 个、U 1 个）。它是警告（黄色），不是拦截。
- 店里做法管了以后，同一个开口放 PODS302B 时，新的一条说"电工一般备 50A 断路器"。所以同一个 40A 开口：
  - 放 PODS302B，清单说电工备 50A；
  - 换 MEM301WS，清单又说要扩容到 50A。
- 两三种做法（只列，不选）：
  - **甲，照旧**：还出「现有回路需扩容至 50A」。开口的数据 40A 不动。
  - **乙，不出扩容那句**：店里做法下这个 40A 开口本来就备 50A 断路器，和 MEM301WS 的 50A 一样，所以不出。只在规格卡写 240V · 50A。
  - **丙，扩容那句后面带上店里做法**：
    - 中：「现有回路需扩容至 50A（店里做法：240V 40A 的回路电工一般已备 50A 断路器，请电工确认）」
    - 英："Existing circuit must be uprated to 50A (shop practice: a 240V 40A circuit usually already has a 50A breaker; have the electrician confirm)"
- 另外：B、E 的烤箱塔开口是 50A，MEM301WS 放进去不出这句，和这个问题无关。

### 下载以后新查到的，和页面不一致（都没改，等你定）
- **Q2 HIS8055U**：规格表 "Circuit breaker 40 A"，页面写 240V 50A。
  - 照答案 8（写回路的数），它该是 40A，那样店里做法也管它：规格卡两行，"需新增 240V/40A 专线"或别的写法。
  - 安装说明只写线是 50 安培的，没写断路器。
  - 改不改，怎么写？
- **Q3 两台洗碗机**：页面写 12A，是规格表的 "Current 12 Amps"（机器的用电量）。
  - 安装说明写回路"15 or 20 amps"。照答案 8 该写回路的数，写 15A、20A，还是"15 或 20A"？
- **Q4 T36FT820NS**：页面写 15A，规格表写 "110-127 V, 60 Hz, 10 Amp"。照不照规格表改成 10A？
- **Q5 PRG304WH**：安装说明的表里没有 Pxx304，只有规格表写 15 A。页面 15A 和规格表一致，只记下，不改。（不用答，除非你要查。）
- **Q6 下载的 16 个文件**：这一轮提交时放不放进 `docs/reference/`，README 加不加它们的行？
  - 放：仓库多 40,512,974 字节（约 40 MB）。
  - 不放：留在本地 raw，计划和文档里写"本地"。

## 六、店里做法这条规矩只写一处

- **文档里**：decisions.md 第 12f 条，2026-11-18 登记的那段 "The shop's practice, registered as a rule for every machine"（原文不改）。旁边加一条注明，写你 2026-12-01 的答案 2、4、5、6 和管到哪里（第十节第 2 条）。
  - HANDOFF 第 868 行（"The shop's practice and a manual's figure are written apart"）只加一句指到那里，不另写规矩。
- **代码里**：新文件 `src/data/shopPractice.ts`，一个函数 `shopBreakerFor(voltage, amps)`：
  - 240V、要 40A（比 30A 大、不是 50A）→ 50；
  - 别的（120V，或者说明书的数已经是 30A 或 50A）→ null。
  - 原型里同名的函数原样搬过来。
- **话**：店里做法的字只在词典的两个句子里：
  - 清单写全：`rule.ovenCircuit.shop`；
  - 规格卡、配置单写短：`spec.shopBreaker`。
  - 清单、规格卡、配置单都调 `shopBreakerFor`，不各算各的。

## 七、改哪些文件、不改哪些

改（主文件夹，你确认以后）：
- `src/data/shopPractice.ts`（新）。
- `src/data/useChecklist.ts`（steamOven，第 416–426 行，把手那句在第 418 行起）：
  - 把手那句不带电流；
  - 后面加「回路和断路器：」那一条，用机器的数（说明书），店里做法由 `shopBreakerFor` 定。
  - 第 359 行读开口数的 `amps`，这里就不用了（咖啡机那句第 459 行照旧读开口的数）。
- `src/ui/SpecCard.tsx`（第 128–133 行）：电源一行，遇到店里做法拆成两行。
- `src/ui/QuotePage.tsx`（第 230 行）：配置单那一行同样两段。
- `data/appliances.json`：只改 PH36HWS 的 `amps` 3 → 15，加出处。
- `src/i18n/en.json`、`zh.json`：改 2 句、加 5 句。
- `src/i18n/reviewed.json`：7 句，中英各一条。
- 测试（第八节）。

不改：
- 开口的数据（slots.json、packages.json），包括第 208、382 行。
- 「专线」后缀。
- 咖啡机那句、扩容那句（等 Q1）、新增专线那句（等 Q2）。
- 粗装、尺寸线、几何、柜体。
- 风机（页面不显示电流）。
- 别的机器的数（Q2–Q4 等你）。

## 八、守护和测试

### 每台机器规格卡的数一张表
- 新测试 `src/data/powerLine.test.ts`：44 台机器，每台一行，写死页面上规格卡电源的样子。
  - 240V 50A（3 台）：HIS8055U、CIT367YG、MEM301WS → 一行「240V · 50A · 专线」。
  - 240V 40A（2 台）：PO302W、PODS302B → 两行（说明书 40A；店里做法 50A 断路器）。
  - 240V 30A（1 台）：ME301YP → 一行。
  - 120V 15A（35 台，加 PH36HWS 共 36 台）→ 一行「120V · 15A · 专线」。
  - 120V 12A（2 台）：SHV78CM3N、SHX78CM5N → 一行（等 Q3）。
  - 表里每行旁边写说明书的出处（文件、页码）；查不到的写"查不到"。
- 规格卡和配置单都用这张表核。

### 店里做法和说明书的数各有测试守
- `src/data/shopPractice.test.ts`：
  - 240/40 → 50；240/30、240/50 → null；120/15、120/20 → null。
- 说明书的数：`powerLine.test.ts` 的"说明书"那一行，等于 appliances.json 的 `requires.amps`。
- 店里做法的数：同一张表的"店里做法"那一行，等于 `shopBreakerFor` 的结果。
- 改了其中一边，只红它自己那一行。

### 清单的句子逐台写死
- 新测试 `src/data/ovenCircuit12f.test.ts`：
  - D 的 L、U、一字型 × PODS302B、PO302W、MEM301WS、ME301YP，中英文逐字写死：
    - PODS302B、PO302W：把手那句 + 「回路和断路器：…」；
    - MEM301WS（L、U）：扩容那句照旧（等 Q1）；
    - ME301YP：没有把手那句，也没有新的一条。
  - B、E 烤箱塔换这两台：清单里没有新的一条。
- 现有测试要跟着改的（逐个列，原文改成新的）：
  - `src/data/steamSill.test.ts` 第 193–202 行；
  - `src/data/underOven12d.test.ts` 第 148–153 行；
  - 数清单条数的测试（12e 以后的），实现时用 grep 找全，逐个列给你看。

### 浏览器测试
- 新的 `tests/power12f.test.ts`：1440 鼠标、767 和 390 手指，各看：
  - D 的 L 默认：清单的烤箱组有新的一条；
  - 规格卡两行；
  - 配置单那一行；
  - A 的油烟机规格卡 15A。
- 附近的现有浏览器测试单独先跑：`modelCard`、`shareLink`、`shareLinkCut`、`shareNotice`、`cameraKeep`，以及 grep 出来点到清单、规格卡、配置单的那几个。

### 先红、故意改坏
- **先红**：在 05be262 的干净副本上，只放新测试和最终版本：
  - powerLine（PODS302B、PO302W 两行；PH36HWS 15A）要红；
  - shopPractice（文件不存在）要红；
  - ovenCircuit12f 要红。
  - 测试中途改过就重跑。
- **故意改坏**（修好以后，在副本里，每次只改一处，改完复原）：
  1. `shopBreakerFor` 把 40 当 40（不改成 50）→ shopPractice、powerLine 的店里做法那几行、ovenCircuit12f 要红。
  2. PH36HWS 改回 3 → powerLine 那一行要红。
  3. 清单不加新的一条 → ovenCircuit12f 要红。
  4. 规格卡不拆成两行 → powerLine 规格卡那两行、浏览器测试要红。
  5. 店里做法也管 120V（120/15 → 20）→ shopPractice 要红。
  - 每一种各自要红，复原后全绿。

## 九、dump 和像素

### 三个 dump（L、一字型、U）
- 几何：**必须逐字节相同**。
- 文字：只有清单里烤箱那一组变：
  - 143 个房间（L 111、一字型 2、U 30）：把手那句去掉后半句，后面多一条「回路和断路器：…」；
  - 别的一个字都不能变。
- dump 里没有规格卡和配置单，PH36HWS 的 15A 在 dump 里看不到，靠测试和像素。

### 像素（45 个状态，30 个默认房间）
- 画布：**全部必须相同**（只改字，不改几何）。
- 整个画面：
  - 有意要变的：清单在画面上的状态。45 个状态里是 `desk-D-install`（D 的 L 默认，烤箱组多一条）。实现时先在原型上核：还有哪个状态看得到 D 的烤箱组或这两台、PH36HWS 的规格卡，逐个列给你看。
  - 别的状态有任何不同，照实报，不算通过。
- 已知的三种抖动照旧补拍确认：(144, 225)、标签字边、(810, 412)。

## 十、文档改动（单列；你看过预览以后改，随这一轮提交）

1. **05be262 的补记**（第 13 项的 "Shipped" 下面，照 8b5c5fd 那次）：
```
      - **The release commit's own release: `05be262`** (docs only; checked as the next round's first step,
        2026-12-01; Leo, 2026-12-01: 「这次上线记录提交自己的部署核对，照前两次写一条待办，留给下一轮开工第一步。」). Before the
        push, CI's three commands in a fresh worktree of `05be262`, 2026-12-01: `npm ci` 22:29:53-22:30:03, `npm run
        test:unit` 22:30:03-22:31:02 (157 files, 4,779 passed), `npm run build` 22:31:02-22:31:21, each exit 0; pushed
        22:31:28-22:31:31 (`8432ceb..05be262`). Pages run 46825320403: build 22:31:37-22:32:53 and deploy
        22:33:00-22:33:09 (local time, GitHub's record), each a success. Built at `05be262` with the counter's address
        in a fresh worktree with its own `npm ci` (2026-12-01 22:58:20-22:58:41, exit 0): `index-wJ8WjT17.js`, 741,348
        bytes. Compared with the twenty files fetched from the live site (22:58:42-22:58:50): **twenty of twenty the
        same byte for byte**. Against `8432ceb`'s live files (fetched 2026-12-01 17:26:30) only the main chunk and
        `index.html` differ; the other 18 are the same byte for byte. The output is local, under
        `docs/plans/item13-2026-11-29/raw/release-record-13/` (`live-check-05be262/`, `ci.log` and `steps.log` beside
        it), not committed.
```
   待办那条（"The release commit after item 13"）末尾加：
```
    *Done 2026-12-01: see item 13's "Shipped".*
```
2. **12f 的登记：你 2026-12-01 的答案**（12f 条目下面，原话照第零节），加管到哪里：
   - 店里做法管所有 240V、电器要 40A 的地方（今天是 PODS302B、PO302W，D 的 L、U、一字型和 B、E 的烤箱塔）。
3. **20 条开口电流**：
   - 认的两条：第 10 条（slots.json 第 423 行，咖啡机位 120V 15A）、第 18 条（packages.json 第 349 行，D 的烤箱塔 240V 40A），写你的原话。
   - 其余 18 条逐条一行："页面不显示、出处未核，不类推，不改数"。行号：
     - slots.json：第 33、79、121、165、208、249、289、338、382、458、501 行（第 1–9、11、12 条）；
     - packages.json：第 111、139、163、296、324、513、559 行（第 13–17、19、20 条）。
4. **PHxxGWS 的 20A 断路器**，登记一条，不写进页面：
   - ph36hws-install 印刷第 7 页（文件第 11 页）、第 15 页（文件第 19 页）；vcin36gws-manual 印刷第 9 页。
   - 适不适用于 PH36HWS、VCIN36GWS，没核。
5. **页面数据改动的出处**：PH36HWS 15A，安装指南印刷第 7 页，写进 appliances.json 的出处，decisions.md 12f 条目里也写一句。
6. **11-24 那稿的更正**（本地文件，旁边加注明，原文不改）：
   - 第三节"VTI2FZ、VTN2FZ、VTR2FZ（风机）：页面各 15A"：风机的电流页面不显示。配置单的风机那一行只有牌子、型号、安装方式、CFM 和价格（QuotePage.tsx 第 124–141 行）；appliances.json 里的 15A 页面上不出现。
7. **README 和原页对不上的，逐处新旧原文**（`docs/reference/README.md`，只动文档）：
   - 第 26 行 pcg366w-spec
     - 旧："NEMA 5-15 within 3ft"
     - 新："page 1: "Circuit Breaker (A) 15 A", NEMA 5-15 within 3ft"
   - 第 28 行 mem301ws-spec
     - 旧："240V 50A fixed connection, 267 lbs."
     - 新："page 1: "Circuit Breaker 50 A", 240 / 208 V, fixed connection; 267 lbs."
   - 第 29 行 hmcb36ws-install：行末加一句
     - 新："Pages 4 and 10: 120V AC, 60Hz, a 15A branch circuit, a dedicated circuit."
   - 第 34 行 CIT367YG_Installation
     - 旧："Pages 8-9: heat shield required over a closed cabinet; up to 2-3/4" below the counter plus 1" for the conduit fitting, 1" air clearance under that; junction box about 12" down on the included 39" conduit; 240/208V, **50A** for CIT367YG."
     - 新："Page 8: heat shield required over a closed cabinet; the junction box within 3 feet. Page 9: up to 2-3/4" below the counter plus 1" for the conduit fitting, 1" air clearance under that; junction box about 12" down on the included 39" conduit; its table, 240/208V, **50A** for CIT367YG."
   - 第 35 行 HMIB42WS_Installation
     - 旧："120V 15A (from the sheet)."
     - 新："120V 15A: page 4 ("120 VAC, 60 Hz 15 A") and page 10 ("120V AC, 60Hz. 15A branch circuit", a dedicated circuit)."
   - 第 39 行 pods302b-spec
     - 旧："240V 40A fixed connection, 333 lbs."
     - 新："page 1: "Circuit Breaker 40 A", 240 / 208 V, fixed connection; 333 lbs."
   - 第 42 行 vcin36gws-manual
     - 旧："an integral VTN2FZ or VTN2DA blower, 120V 15A, and ducted outside only."
     - 新："an integral VTN2FZ or VTN2DA blower, 120V 15A (page 8: "120V AC, 60Hz. 15A branch circuit"), and ducted outside only."
   - 第 44 行 t18iw100sp-spec
     - 旧："120V 10A, reversible door"
     - 新："110-120 V, 60 Hz, Min 10 Amp (page 2), reversible door"
   - 第 31 行 ph36hws-install（**不在第一稿的对不上清单里**，是答案 7 要的出处；请你确认加不加）：行末加一句
     - 新："**Page 7** (file page 11): "The unit requires a 120V AC, 60Hz. 15A branch circuit" — PH36HWS's 15A on the page (Leo, 2026-12-01)."
   - 第 59 行 tidal1a：和原页一致，不改。
8. **HANDOFF 第 868 行**：加一句指到 decisions.md 12f 的店里做法那段（第六节）。新旧原文实现时贴给你。
9. **Q6 定了以后**：如果说明书进仓库，README 加 16 行（每个文件一行：哪台、哪几页有电、原文）。

## 十一、做的顺序

1. 你确认这份计划，答 Q1–Q4、Q6。第十二节第 1、2 条一起答。
2. 主文件夹里改代码、数据、词典、测试；另拉的干净副本只用来跑先红和故意改坏。
3. 单元测试全绿；先红、故意改坏逐条红。
4. 停掉 4180 的原型预览（先告诉你）；浏览器测试一个接一个：新的一条加附近几条。
5. 构建和 05be262 的构建逐个文件比（只有主文件和 index.html 可以不同）；像素、三个 dump（第九节）。
6. 起预览，报主文件名，**停下来等你看**。
7. 你说"预览可以"后改文档（第十节）。
8. 报预计几点结束，等你说"可以跑" → 全套测试（**按 2 小时 30 分排**）。
9. 提交说明给你看 → 按路径提交 → CI → 推送 → 核对线上 → 上线记录另一次提交。

## 十二、拿不准的地方

1. B、E 烤箱塔换 PODS302B、PO302W 时，清单不加电流那一条（今天那里就没有带电流的句子），只在规格卡和配置单上写。这样理解对不对？
2. `rule.ovenCircuit.manual` 今天没有房间用到。要它（将来有 30A、50A 的双门烤箱时用），还是不要？
3. HIS8055U 的安装说明只写线是 50 安培，没写断路器多大；规格表写 40 A。两本说的不是同一样东西，所以写"不一致"，不写"错"。
4. 洗碗机的两本安装说明封面不写型号，是挂在这两台产品页上的，所以算它们的。
5. T36FT820NS 安装说明的 14 页图页没有逐页看，图里有没有电流不知道。
6. PRG304WH 不在安装说明第 17 页的表里（见 Q5）。
