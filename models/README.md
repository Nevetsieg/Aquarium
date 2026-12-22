# 潮汐 · 可独立使用的动物模型

本目录中 16 份 GLB 均有完整蒙皮、骨架和可播放动作。打开 [catalog.jpg](catalog.jpg) 可按外观选择模型，图鉴画面来自实际导出的 GLB。所有尺寸以米为单位，Y 轴向上。鱼体默认朝局部 +X，螃蟹正面朝局部 +Z。

每条鱼的身体和鳍膜共享一套骨架。图鉴中的骨骼数只含控制动物的关节，文件中另有一个承载整体位移的 `MotionRoot`。因此清单 `manifest.json` 中的 `bones` 比图鉴数字多 1。海鳝和海参只是以盘曲或着底姿态绑定，可以独立放置。

| 动物 | 文件 | 三角形 | 动作 |
| --- | --- | ---: | --- |
| 蓝吊 | [Blue-tang.glb](Blue-tang.glb) | 31,184 | 游动、带位移游动 |
| 黄吊 | [Yellow-tang.glb](Yellow-tang.glb) | 31,184 | 游动、带位移游动 |
| 公子小丑 | [Clownfish.glb](Clownfish.glb) | 31,184 | 游动、带位移游动 |
| 海金鱼 | [Anthias.glb](Anthias.glb) | 31,184 | 游动、带位移游动 |
| 青绿光鳃雀鲷 | [Green-chromis.glb](Green-chromis.glb) | 31,184 | 游动、带位移游动 |
| 马夫鱼 | [Bannerfish.glb](Bannerfish.glb) | 34,264 | 游动、带位移游动 |
| 六线龙 | [Six-line-wrasse.glb](Six-line-wrasse.glb) | 31,184 | 游动、带位移游动 |
| 火焰神仙 | [Flame-angelfish.glb](Flame-angelfish.glb) | 31,184 | 游动、带位移游动 |
| 皇家草莓 | [Royal-gramma.glb](Royal-gramma.glb) | 31,184 | 游动、带位移游动 |
| 蜂巢海鳝 | [Honeycomb-moray.glb](Honeycomb-moray.glb) | 97,332 | 连续头颈、背鳍、呼吸与探头 |
| 珊瑚蟹 | [Reef-crab.glb](Reef-crab.glb) | 60,676 | 爬行和游动，各有原地、带位移两种 |
| 蓝晶虾 | [Cleaner-shrimp.glb](Cleaner-shrimp.glb) | 90,420 | 爬行和游动，各有原地、带位移两种 |
| 海参 | [Sea-cucumber.glb](Sea-cucumber.glb) | 50,616 | 蠕动、摄食触手 |
| 海星 | [Sea-star.glb](Sea-star.glb) | 24,080 | 贴面爬行、腕部和管足运动 |
| 五爪贝 | [Giant-clam.glb](Giant-clam.glb) | 34,816 | 壳瓣和外套膜开合 |
| 蓝水母 | [Blue-jellyfish.glb](Blue-jellyfish.glb) | 139,840 | 收伞、舒展和触丝拖曳，含原地和带位移两种 |

## 使用说明

- 蓝水母的 689 根关节骨骼包括伞体的 21 圈肌肉、16 根触丝和 4 条口腕的控制关节。`Pulse_InPlace` 和 `Pulse_Travel` 各保留 8 秒形变，导入时请保留骨骼缩放轨道。GLB 使用半透明顶点色材质，精细分支脉络、动态水流和实时透光由 HTML 中的着色器和流体模拟提供。

- `InPlace` 仅保留局部骨骼和鳍膜动作，适合外部路径控制。`Travel` 保留从原场景采样的位移、偏航与侧倾，建议看这个版本检查脚的落点。更换地形后需按新地表重新计算落脚点。
- 动作按每秒 30 次从模拟中采样，适合单次回放。它们没有在首尾强制拼接，循环播放时会跳回第一帧。蓝晶虾和珊瑚蟹游泳动作也包含起落过渡。
- 蓝晶虾沿用上一版的文件名。头朝局部 +X，含 124 根关节骨骼。六节腹甲、五片尾扇、八条步足、十条腹足与触须均可单独驱动。选用 `Walk_Travel` 可检查转弯及前进方向，选用 `Swim_Travel` 可观察离底后的腹足扇动。
- 海星的 `Reef` 动作保留爬行的位移、表面朝向和五条腕的关节姿态。场景中的腕足松脱和受扰坠落由实时交互触发。
- 礁鱼贴图已内嵌。虾蟹、海鳝等采用烘焙顶点色，请让导入器保留 `COLOR_0`。九种礁鱼各带 8 个鳍膜形变目标和对应权重轨道，请保留 morph targets 和动画。
- 原场景使用定制着色器。导出文件采用通用 glTF 材质，保留体色和形态，光照、焦散、折射观感、景深、动态水流和碰撞需要由宿主场景提供。需要实时水流交互时请打开项目中的 Aquarium.html。
- `manifest.json` 的 `finEnergy` 为保留的鳍膜网格位移平方和占比。这个数值描述压缩后的形变数据保真程度，不衡量真实生物的物理准确度。
