# OpenROAD 后端实验复现

实验使用自建门级网表。四级流水线每级包含 16 个 XOR、16 个 MUX 和 16 个寄存器。第 s 级第 i 位在使能有效时取前级第 i 位与第 (i+s+1) mod 16 位的异或，否则通过 MUX 反馈当前寄存器的输出。第 0 级使用输入总线。设计没有复位，假设连续四个有效时钟后观察数据。

## 环境与输入

本次使用 OpenROAD v2.0-17598-ga008522d8（3 个线程）和 [ORFS 公开 Nangate45 平台](https://github.com/The-OpenROAD-Project/OpenROAD-flow-scripts/tree/master/flow/platforms/nangate45)。依赖来自外部，当前仓库只保存自建脚本和实验结果。请在项目外创建空工作目录，准备如下文件。

| 平台文件 | 实验目录文件名 |
| --- | --- |
| lef/NangateOpenCellLibrary.tech.lef | NangateOpenCellLibrary.tech.lef |
| lef/NangateOpenCellLibrary.macro.lef | NangateOpenCellLibrary.macro.lef |
| lib/NangateOpenCellLibrary_typical.lib | cells.lib |
| make_tracks.tcl、setRC.tcl、rcx_patterns.rules | 保留原名 |

将目录路径变量 LAB 指向本 README 所在目录。在外部工作目录运行下列命令。最后一条仅在需要刷新网页数据时运行，会更新仓库里的 pipeline.json 与 reports.json。

```sh
sha256sum -c "$LAB/inputs.sha256"
python3 "$LAB/make.py"
cp "$LAB/fill.json" .
openroad -no_init -exit -threads 3 "$LAB/run.tcl" > log 2>&1
python3 "$LAB/export.py"
```

导出器限定本实验的 DEF 格式、坐标与结果规模。改变库、版本、约束或线程数后需复核日志、导出断言、页面指标、时序路径和窗口范围。按根目录说明重新构建单页。脚本未运行综合、功耗完整性分析、晶圆厂 DRC/LVS、填充后 RC 提取或多角签核。

## 课堂实验与核对点

1. **布局密度**。通过核心区面积 1229.718 µm² 与初始单元面积 510.720 µm² 计算利用率。解释为什么结果约为 41.53%，与 GPL 目标密度 0.62 有别。比较 global.def 和 place.def，查看合法化后 HPWL 增长与位置移动的关系。
2. **时钟负载**。查看 cts.def 中 clknet_3_1__leaf_clk 的接收端。分清 64 个触发器 CK、9 个缓冲器、7 个平衡负载。与 GRT、Route 对比，区分连接拓扑、布线导引和线路形状。
3. **插入填充单元**。对照 LEF 的 SIZE 与 0.19 µm 的 site 宽度。用 206 × 1 + 63 × 4 + 59 × 8 + 15 × 16 + 46 × 32 得到 2642 个填充 site。再与 CTS 后的 1981 个 site 相加，核对 23 × 201 个位置。
4. **金属密度**。网页把核心区等分为 4 × 3 个固定窗口。对窗口内裁剪过的 M4 线路矩形及填充片求并集面积再除以窗口面积。两种大小的浮空片由自定义 fill.json 生成。未计入线端延伸、过孔包围、特殊形状或工艺密度豁免。可改变 space_to_non_fill，重跑并观察片数和局部密度变化。
5. **时序**。对照 SPEF 回读后的报告，核算 reg_0_5 至 reg_1_3 的 setup 裕量。数据到达约 288.5 ps，要求到达约 993.8 ps。比较寄存器路径与全设计最差路径时必须保持路径集合一致。STA 页为填充前结果复盘，执行顺序以 run.tcl 为准。

参考 [OpenROAD 布局与行填充](https://openroad.readthedocs.io/en/latest/main/openroad/dpl/README.html)、[金属填充](https://openroad.readthedocs.io/en/latest/main/openroad/fin/README.html)、[流程教程](https://openroad-flow-scripts.readthedocs.io/en/latest/tutorials/FlowTutorial.html)。
