# Sculta 建模工作区

在 3D_FinFET 项目根目录运行下列命令。已安装的原生版为 0.4.7，旁边的 sculta/ 是上游开发分支源码。当前版本的语法以 `sculta spec` 为准。

```sh
./modeling/build
```

编辑 modeling/demo.sculta 顶部的数字后重新运行。示例为简化的 FinFET 几何体，尺寸仅用于测试。Z 轴向上，模型单位为微米，参数用纳米表示，例如 `12 * nm` 等于 0.012 微米。新模型可复制为 modeling/device.sculta 并运行 `./modeling/build device`。每次构建会覆盖 output/ 中对应的同名输出。

- PNG 用于快速预览。需要四视图时可运行 `sculta render --scene --view quad --size 1024 -o modeling/output/quad.png modeling/demo.sculta`。
- GLB 保留多部件和颜色，按米存储。构建脚本回读 GLB 并以微米报告尺寸。示例外形为 140 × 96 × 75 nm。
- STEP 使用微米。0.4.7 导出的示例声明 1 微米的距离不确定度，超过整个示例的尺寸。若目标 CAD 按此值合并顶点，可能丢失细节。导入时请核查容差和最小结构。源脚本与 GLB 可用于核对。

可选运行 `./modeling/codex-sculta` 启动带本地 Sculta MCP 的 Codex 会话。服务的文件访问范围设为 modeling/，不修改全局配置。当前会话可直接使用 sculta 命令。

## 课堂模型

`./modeling/build finfet` 与 `./modeling/build routing` 分别生成三鳍晶体管和双层布线模型。它们使用示意坐标，忽略实际物理尺寸。为便于整组点选，三条鳍的同类区域各自归为同一部件，检查器可能报告多个互不连接的壳体。修改部件名时请同步更新 atlas/src/lessons.js 中的标注和演示。

## 后端课程

- `stdcell.sculta` 展示跨 8 个 site 的单行反相器抽象边界，输入 A 上方另加了通孔与一段 M2 接入线。
- `chip.sculta` 用 52 个外围焊盘、两个 SRAM、12 行逻辑与两层电源条带示意小芯片的楼层规划。红、蓝两组分别通过同网通孔跨层连接。
- `prflow.sculta` 提供 7 行、每行 20 个 site 的布局底图，以及布局完成后的 14 个组合单元、4 个寄存器和 3 个待插入的时钟缓冲器。教学页面按阶段控制可见性与位置，并在运行时绘制时钟、数据连接。

上述尺寸仅用于教学，未使用工艺 PDF 中的尺寸或规则。各组模型包含独立的封闭壳体，供页面统一选中和移动。

PR Flow 的填充由 atlas/src/fill.js 根据布局和连线动态生成。44 个 Filler 占 94 个 site，宽度为 1、2 或 4 个 site。Dummy 使用 6 × 4 的金属片，按走线和通孔的平面投影留出 3 个示意单位间距。新增面积比例以 160 × 112 的布局行区域为分母，未计算工艺密度窗口。修改模型后运行 `cd atlas && npm run build && node fill.test.mjs` 核对占位、间距及动画阶段。
