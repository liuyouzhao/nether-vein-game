# 地图与单位渲染系统（Map & Unit Rendering）

本文整理用户确认的渲染需求以及当前 HTML 原型实现。地图渲染、纸娃娃与精细特效属于待进一步实现的表现系统；本文件不是综合 Demo 说明文档。

## 1. 用户确认的原则

| 系统 | 需求 |
|---|---|
| Map Rendering | 地下城地图、环境、墙体及房间渲染 |
| Depth Sorting | 必须，正确处理前后遮挡关系 |
| Occlusion Transparency | 必须，墙体等遮挡人物时局部半透明 |
| Line of Sight | 必须，单独处理可见性 |
| Fog of War | 不需要，不记录探索/未探索历史 |
| Dynamic Lighting & Shadows | 需要，作为后续表现系统 |
| Viewport Culling | 必须，只需按屏幕可见区域简单裁剪 |
| Paper Doll Rendering | 需要，后续定义人物与装备分层规则 |
| Spell VFX | 允许使用通用、合法授权的粒子贴图，不要求沿用某个现有游戏的美术 |

渲染只消费地图和单位数据。障碍物透明或被裁剪时不能改变物理碰撞、技能判定和 LOS。

## 2. 世界坐标和投影

原型以二维平面坐标 (x,y) 储存地图与单位；等距斜视是投影，不是逻辑地图本身。

当前原型：

```text
projectedX = x - y
projectedY = (x + y) * 0.53

screenX = width / 2 + (projectedX - cameraX) * zoom
screenY = height * 0.49 + (projectedY - cameraY) * zoom
```

cameraX/Y 为主角位置的投影坐标。鼠标点地面时反向变换：

```text
A = (screenX - width/2) / zoom
B = (screenY - height*0.49) / zoom / 0.53
worldX = hero.x + (A + B) / 2
worldY = hero.y + (B - A) / 2
```

0.53 与 0.49 为演示参数。物理碰撞、空间哈希、技能和视线查询均使用世界坐标。正式渲染可将屏幕逻辑与相机输入进一步封装，避免把渲染缩放传入战斗或移动算法。

## 3. 渲染分层与深度排序

1. 静态地面及适合缓存的后方墙面作为底层。原型使用离屏 Canvas 缓存，按相机范围复制可见部分。
2. 地面效果（AOE 蒙版、目标提示等）。
3. 墙体、装饰物、门、宝箱及单位加入统一绘制队列。
4. 依据对象投影后的地面落脚点 Y 升序排序：较远的先绘制，较近的后绘制。相同 Y 可在正式实现中加稳定 ID 作为次级排序键，保证不闪动。
5. 投射物、粒子、飘字等按照表现类型分到对应渲染层；原型部分特效直接绘制在单位上方。
6. 屏幕光效、暗角、HUD。

```text
RenderItem { id, worldPosition, screenBounds, footY,
             drawLayer, textureOrDrawCommand, alpha }

queue = items intersecting viewport and allowed by visibility
sort(queue, by footY ascending)
draw(queue)
```

精细的粒子深度、较大墙体跨越多个深度层和纸娃娃内部排序需要针对素材的锚点与高度扩展。原型尚未解决所有复杂场景。

## 4. 遮挡半透明

目的：近处墙体或物件盖住可见角色时，玩家仍能看到角色所在位置。

推荐流程：

```text
for occluder in visibleForeground:
    if its projected bounds overlap a protected actor
       and it is in front of that actor:
        desiredAlpha = fadedAlpha
    else:
        desiredAlpha = 1
    render occluder using desiredAlpha
```

当前 Demo 的墙体使用简单的投影位置邻近判定：X 差小于 56 且 Y 差小于 62 时透明度设为 0.32。其他物体使用投影宽度和高度近似矩形检测角色。由于是粗略近邻判定，偶尔可能多淡化一块墙；它不是像素级的遮挡测试。原型直接切换透明度，没有渐变插值。正式实现可对目标 Alpha 进行平滑插值，消除突变，并增加地面锚点的前后关系检测。

任何透明度变化均不得写回地图通行性和 LOS 数据。

## 5. LOS 与屏幕裁剪

- 先根据屏幕矩形及对象尺寸确定是否可能出现在视口内，考虑贴图高度、粒子半径等边距，避免对象中心已离开但图像仍可见时被裁剪。
- 对需要受到 LOS 限制的敌方单位，查询与主角的距离及实际视线。当前 Demo 敌人须存活、可投影视口可见、主角距离小于 425 世界单位且视线通畅才绘制；己方单位仅须存活且在视口。
- 地图本身不需要战争迷雾；没有已探索/未探索状态。原型迷你地图依然可显示地图和敌方标记，这不等于敌人已在主视图 LOS 内。
- 同样原则可用于特效裁剪，但不影响粒子碰撞和伤害更新。

当前原型裁剪条件为投影中心距离相机的 X 差小于 W/(2zoom)+75、Y 差小于 H/(2zoom)+145。静态地面裁剪缓存绘制范围；目前并非每种特效和装饰物都使用了显式裁剪。正式实现可直接用 AABB 与可见屏幕矩形相交判断，不必引入复杂的遮挡剔除。

## 6. 动态光影（需求与现状）

动态光影是正式需求。原型以火把和角色周围的径向渐变、暗角、攻击闪光等模拟动态明暗。它还不是完整的动态遮挡阴影实现。

后续可采用光照 RenderTexture/遮罩：

1. 收集屏幕附近的光源与遮挡物。
2. 为每个光源计算半径内的光照区域；如需墙体投射阴影，结合可见性多边形或光线几何求交。
3. 在离屏光照纹理中合成环境光、局部灯光与阴影。
4. 通过合适的混合模式与场景纹理合成。

光照的呈现不替代 LOS 游戏判定。Raylib 可作为绘制、纹理、离屏缓冲及 Shader 的基础框架，但不把上述地下城遮挡和深度排序视为已有的一键完整功能。此处只定义算法边界，并未实现 Raylib 版本。

## 7. 纸娃娃渲染（待开发）

用户提出将纸娃娃渲染作为独立系统，目前仅确定需要该模块，尚未确认装备层级、朝向数、帧表和素材规范。建议结构如下：

```text
PaperDoll
  worldPosition / footAnchor
  facing
  animationState / animationFrame
  bodySprite
  equipmentLayers[]
  weaponLayer
```

- 身体、武器、护甲等图层使用共享的地面锚点。
- 每层采用同一动作、方向和帧的时序，但可拥有自己的绘制顺序和偏移。
- 内部装备层顺序与角色在世界中的深度排序分开处理。
- 从 Unit Data Model 读取装备和动作状态，不从图片像素推导属性。
- 使用原创素材或取得授权的通用素材。当前 Demo 使用程序绘制的占位美术，未实现完整纸娃娃。

## 8. 验收

- 角色在墙体前后移动时应正确改变遮挡关系。
- 人物体积和贴图尺寸变化时，深度仍以落脚点为准。
- 遮挡时半透明显示，移开后恢复；墙依然阻挡移动、投射物和 LOS。
- 相机移动/缩放下点击世界坐标应准确，不应提前裁掉贴图边缘。
- 无战争迷雾状态；敌方单位 LOS 中断后停止在主视图显示。
- 动态光源移动不能影响战斗规则；完整阴影和纸娃娃待相关系统开发后单独验收。
