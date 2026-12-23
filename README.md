# 芯图谱 · 半导体三维课堂

双击根目录的 `index.html` 即可离线学习。页面内嵌 Three.js 和 GLB，使用支持 WebGL 2 的浏览器。只有主动打开参考资料时才需要访问外部网站。

- **FinFET** 展示三条硅鳍、栅极、栅介质、源漏、隔离与衬底。切到「工作原理」模拟提高栅压，观察电子运动方向。
- **金属层与通孔互连** 展示两条 M1 走线与 M2 交叉的情形。切换到俯视图，再旋转到正视图，检查哪一处交叉有通孔。
- **标准单元**（`#stdcell`）展示 INV_X1 的单元边界、电源轨、输入输出引脚及布线阻挡。切换外部接线可检查 Via 1 接入。
- **小型芯片**（`#chip`）展示外围焊盘、SRAM、逻辑阵列和电源网络。可隐藏电源网格观察核心区。
- **PR Flow**（`#prflow`）可点选或播放初始位置、Place、CTS、Route、Filler、Dummy 六个状态。铜黄色线表示时钟分配，红线表示两条示例数据路径。流程讲解参考 [OpenROAD 教程](https://openroad-flow-scripts.readthedocs.io/en/latest/tutorials/FlowTutorial.html)，实际演示由预设坐标与连接驱动。
- **OpenROAD 后端实验**（`#openroad`）回放真实工具在 16 位流水线上的结果，覆盖平面规划、全局布局、合法化、CTS、全局布线、详细布线、填充和 STA 复盘。可通过 `#openroad/filler` 筛选填充单元，通过 `#openroad/dummy` 选择 M4 密度窗口。详见[复现实验与课堂练习](modeling/openroad/README.md)。

后端实验中，选择阶段即可观看本段动画。「自动播放」会在每段终态停留后继续下一步。模型上方可暂停、拖动进度、调速和跳到终态。点选几何可暂停并读取终态坐标。开启系统的减少动态效果选项时，手动切换阶段会直接显示终态，可按「重播」观看动画。

GPL 从示意阵列出发，Place 的金色短线连接同一实例在全局布局和合法化后的中心。CTS 先展示缓冲器和逻辑分支，Route 按相连的线段和过孔展开。Filler 按行展示，Dummy 依次展示两种尺寸。各阶段终态依据 OpenROAD 输出，插值、绘制顺序与 STA 高亮节奏用于教学，不能据此推断求解器迭代或电路延时。

可通过 `#prflow/filler` 与 `#prflow/dummy` 直接打开两种填充演示。选择「对比填充前」可在同一视角移除该步新增的几何。蓝色 Filler 填补布局行空位，黄绿色 Dummy 是浮空金属片。示例把两步放在 Route 之后，实际项目按工艺和工具流程安排。参考 [OpenROAD 行内填充](https://openroad.readthedocs.io/en/latest/main/openroad/dpl/README.html#filler-placement) 与 [金属密度填充](https://openroad.readthedocs.io/en/latest/main/openroad/fin/README.html)。

基础示意模型仅用于讲解几何关系和定性原理。示意尺寸不对应具体工艺，动画未进行电学仿真。教学参考包括 [Intel 三栅晶体管技术介绍](https://download.intel.com/newsroom/kits/22nm/pdfs/22nm-Details_Presentation.pdf) 和 [SKY130 互连规则示例](https://skywater-pdk.readthedocs.io/en/main/rules/summary.html)。

## 从源文件构建

使用原生 Sculta 0.4.7、Node.js 和 npm。在项目根目录运行以下命令。

```sh
cd atlas
npm ci
npm run build
```

构建时从 `modeling/*.sculta` 生成模型。仅改页面文案且已有 GLB 时，在 atlas 目录直接运行 `node build.mjs`。浏览器测试使用 `npx playwright install chromium` 和 `npm test`，也可通过环境变量 BROWSER_PATH 指定本机 Chromium 可执行文件。

## 新增课程

1. 在 modeling 目录新建 Sculta 模型。每个要独立点选的部件使用唯一名称，单独运行 `./modeling/build 模型名` 检查几何。
2. 在 atlas/src/lessons.js 添加课程。课程 id 与文件名对应，部件 id 与 Sculta 节点名对应。标注锚点与分解偏移量使用建模坐标，Z 轴向上。当前展示比例按约 160 × 130 示意坐标设计。
3. 在 atlas/src/scene.js 中按需配置演示路径、半透明材质和取景。在 atlas/package.json 的 build 命令中加入新模型。PR 分步几何位于 atlas/src/flow.js。重建后检查模型库、各视角标注和移动端排版。

## 局域网部署

在使用 systemd 的 Linux 主机上运行 `./deploy/install.sh <局域网IPv4地址/前缀长度> 8310`。每次发布都重新执行，服务名为 chip-atlas.service。服务读取单个 HTML 文件，只在指定地址监听，仅处理同网段请求。更新服务会替换上次部署的网页，局域网地址变更时请重新部署。

```sh
systemctl --user status chip-atlas
systemctl --user disable --now chip-atlas
```

第一条命令查看状态。第二条仅在需要停用网站时执行。

若浏览器开启了代理，请将服务所在的局域网 IP 设为直连。使用 `curl --noproxy '*' http://地址:8310/` 可核对服务是否响应。主机防火墙与无线网络的客户端隔离也会影响其他设备的访问。
