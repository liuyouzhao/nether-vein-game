# 随从掉队恢复（Off-screen Follower Recovery）

来源：用户的掉队恢复设计；实现位于 `dusk-vault.html` v3 的 `brain()`、`restore()`、`warp()`。该系统未曾单独保存 HTML Demo，因此单独记录其算法与原则，供 NPC 系统复用。

## 1. 已确认的原则

- 单机游戏没有必要对随从跨屏进行全局路径搜索或智能脱困。
- 随从在主角可见屏幕内尽量按照局部移动算法跟随；进入死胡同或卡住是允许的。
- 当掉队随从已经离开主角屏幕，直接将其瞬间传送到主角当前屏幕四周的合法位置，类似经典单机 ARPG 的掉队处理。
- 不允许传送入地图墙壁、不可通行区域、敌人身体。同阵营单位无硬碰撞，但选择分散站位有利于可读性。
- 恢复是局部放置，不是路径规划，也不为掉队随从保存回到主角的路线。

## 2. 判定掉队与选择落点

需要 Leader 世界坐标、Follower 世界坐标和半径、当前相机投影、屏幕有效区域、地图占用、附近敌人，以及 LOS 查询。

目前实现对活着的随从检测以下条件：

```text
offScreen = follower 投影中心位于真实屏幕矩形之外
farEnough = distance(leader, follower) > 180  // Demo 单位
if offScreen && farEnough:
    restore(follower, border=true)
```

正式原则是离屏掉队才传送。Demo 没有独立的卡住时间计数门槛；只要离屏且超过距离阈值就恢复。未来是否增加延迟、屏幕安全边距或进入/退出迟滞，仍可配置。

## 3. 落点采样算法

当前 `restore(u,border)` 的实现：

1. 以主角为中心，采样若干半径递增的圆环。每圈均匀取 24 个角度。
2. 离屏恢复时半径取 1 到 11 个地图格；一般归队（如传送后）取 1 到 3 个格。
3. 将每个候选转换为屏幕坐标，过滤掉屏幕外和 UI 安全边距以外的点。
4. 检查该点以随从碰撞半径放置是否可行，并执行敌我动态碰撞测试。
5. 检查主角到候选的 LOS。保证回到主角能看见的开阔区域，而不是隔墙。
6. 离屏恢复时，选择屏幕边缘距离最小的合法点；普通归队时，选择距当前随从较近的合法点。
7. 采用瞬间位移，清空移动器旧的阻挡状态，更新 Spatial Hash；可附带简短视觉反馈。
8. 没有合法位置则不传送，下一次更新重新尝试。

```text
best = null
for p in sampleRings(leader):
    if not insideScreen(p): continue
    if staticCollisionAt(p, follower.radius): continue
    if hostileCollisionAt(p, follower): continue
    if not lineOfSight(leader,p): continue
    score = distanceToScreenBoundary(p) if border else distance(follower,p)
    best = minScore(best,p,score)
if best exists:
    follower.position = best
    resetSteeringState(follower)
    spatialHash.move(follower.id,best)
```

这是有限局部采样，不使用 BFS、A* 或导航网格。屏幕边缘可能全部是墙，因此不强制必须贴着边缘放置；选择候选集合里最靠边的合法点即可。

## 4. 其他复用场景

- 主角使用传送门进入另一位置后，活着的随从直接尝试在主角附近归队。
- 综合 Demo 的影卫死亡后可在 9 秒后复活并归队。这是试玩设计，非用户确认的永久死亡/复活规则。
- 离屏活着的随从恢复不等同于复活，不应自动改变其 HP、MP、装备和 Buff。

## 5. 验收

- 随从在屏幕内卡住时不会为了追赶直接穿墙传送。
- 角色拉远、随从离屏时，恢复到当前屏幕内且尽可能靠边的合法位置。
- 狭窄房间、满屏墙壁、敌方占据边缘时不出现非法落点。
- 多个掉队随从恢复后更新空间哈希，并重新分配环绕位置。
- 如果没有合法落点，保持原位置并安全重试。
