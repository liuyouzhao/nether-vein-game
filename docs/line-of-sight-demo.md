# 视线检测（Line of Sight / LOS）

对应演示：`line-of-sight-demo.html`，保存版本 v0。

## 1. 已确认的原则

- Line of Sight 很重要，用于敌人感知、攻击、施法、区域魔法遮挡等。
- 不实现战争迷雾，不保存探索历史，不为已经探索过的区域叠加雾层。地图和小地图可以直接显示。
- 遮挡判断由地图几何决定，与渲染透明度无关。墙壁即使视觉半透明，逻辑上仍可阻挡直线视线。
- LOS 是直线可见性测试，不用来寻找绕墙路线。

## 2. 输入与输出

输入：占用格 `grid[y][x]`（0 可通行，非零阻挡），格边长 S，世界坐标 A=(ax, ay)、B=(bx, by)。

输出：

| 字段 | 含义 |
|---|---|
| clear | A 到 B 的有限线段是否清晰 |
| visited | 线段经过的格子，用于调试 |
| blocker | 第一处阻挡格 |
| t | 命中位置在线段上的比例，0–1 |
| x/y | 命中点或终点 |
| visible | 可选：距离不超过视野范围且 clear |

越界位置按墙壁处理。

## 3. 算法流程：二维 DDA / Supercover

线段 P(t)=A+t(B-A)，令 dx=bx-ax、dy=by-ay，t 从 0 到 1。

1. 根据起点计算当前格 i=floor(ax/S)、j=floor(ay/S)。
2. 计算 x、y 移动的符号 sx、sy。
3. 计算沿 x、y 方向穿越一个格的参数增量 deltaX=S/abs(dx)、deltaY=S/abs(dy)，无对应分量时为 Infinity。
4. 计算线段穿过下一条竖直和水平格线的参数 tX、tY。
5. 检查起始格，接着每次推进到较小的穿越参数对应的邻格。
6. 到达终点或遇到第一处墙/越界即结束。

```text
check(startCell)
while min(tX,tY) <= 1:
    if tX == tY:  // 经过格子顶点
        check(x+sx, y)
        check(x, y+sy)
        x += sx; y += sy
        tX += deltaX; tY += deltaY
        check(x,y)
    else if tX < tY:
        x += sx; check(x,y); tX += deltaX
    else:
        y += sy; check(x,y); tY += deltaY
    if blocked: return hit
return clear
```

### 墙角与格线边界

- 线段恰好经过格子顶点时，检查两个侧边相邻格和对角格，避免从两个墙格之间的无限小夹角偷看。
- 若线段完全沿一条格线传播，检查该格线两侧的格子。实现用浮点容差识别这种边界情况。
- 零长度、水平、垂直、负方向和端点落在墙内均有明确处理。

该规则是保守的 Supercover LOS。与角色有半径的扫掠圆碰撞不同，LOS 线段本身是零宽度。魔法具有实际碰撞半径时，仍需要投射物碰撞算法。

## 4. 系统调用流程

```text
candidates = spatialHash.queryCircle(observer, visionRange)
for target in candidates:
    if not validFaction(target): continue
    if distance(observer,target)>visionRange: continue
    if traceLOS(observer,target).clear: markVisible(target)
```

- AI：实体在感知半径内且具有 LOS 才可选作目标。
- 近战：实际攻击范围、活着的敌方单位和无遮挡均成立才进入命中裁决。
- 区域法术：计算掩码时测试区域中心至候选格心的 LOS，伤害时必要时再检测精确目标位置。
- 远程火球：仍需运动线段碰撞；发射、视觉显示与命中是不同环节。
- 渲染：地图全部可见，综合 Demo 对敌人依视野半径及 LOS 控制主画面可见性，小地图直接显示剩余敌人。这是单机试玩选择，不是战争迷雾。

函数：`traceLOS(grid,cellSize,ax,ay,bx,by)`、`visibility(grid,cellSize,a,b,range)`。

## 5. 性能与验收

复杂度 O(线段穿过的格数)，无需对整幅地图逐像素采样。生产代码可关闭 visited 调试记录以节省分配。将探测限制在同屏感知范围并用空间哈希缩小目标集合。

测试无遮挡、隔墙、顶点夹角、沿格线、横竖直线、反向线段、目标越界、起点/终点位于墙内、最大视野距离。验证墙壁半透明不影响判定，不引入战争迷雾或全局寻路。
