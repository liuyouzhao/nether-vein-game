# 空间哈希（Spatial Hash）

对应演示：`spatial-hash-demo.html`，保存版本 v0。

## 1. 已确认的原则

- 空间哈希是核心地图算法，快速获取当前位置附近的单位。
- 地牢中的碰撞、敌方 AI 感知、目标查询、区域伤害和粒子/投射物候选检测应优先使用局部查询。
- 使用简单的均匀分区，不需要复杂的全局空间树或全图扫描。空间哈希只筛出候选，实际碰撞、距离、阵营及 LOS 仍由各自系统判断。

## 2. 数据模型

```text
CellSize = S > 0
bucketKey(x,y) = (floor(x/S), floor(y/S))
buckets: Map<CellKey, Set<EntityId>>
entries: Map<EntityId, {entity, key}>
```

每个活动单位按其世界坐标圆心存入一个桶，单位 ID 唯一。地图的障碍栅格可单独查询。原型代码使用字符串 key `"cx,cy"`，C++ 可使用整数坐标结构和 hash。

## 3. 维护流程

### 插入、移除

- insert(entity)：计算单元格，必要时创建桶，保存 ID 和反向索引。
- remove(id)：根据反向索引直接从旧桶删除 ID；桶为空时释放；删除 entries 记录。

### 移动

```text
move(id, newX, newY):
    entry = entries[id]
    newKey = bucketKey(newX,newY)
    if newKey != entry.key:
        oldBucket.remove(id)
        eraseOldBucketIfEmpty()
        newBucket.insert(id)
        entry.key = newKey
    更新 entity 世界坐标
```

同一单元格内部移动只更新坐标，不反复重建哈希。跨格时增量迁移一次。逃离屏幕后的传送、死亡、复活及新房间生成也必须维护索引。

## 4. 邻域查询算法

### 圆形查询 queryCircle(x,y,r)

1. 计算候选圆的 AABB，从 floor((x-r)/S) 到 floor((x+r)/S) 遍历 x、y 单元格。
2. 收集这些桶里所有实体的 ID，取实体记录。
3. 精确过滤 (entity.x-x)^2 + (entity.y-y)^2 <= r²。
4. 返回结果、粗选候选、涉及单元格（后两者主要用于可视化调试）。

### 矩形查询 queryAABB(minX,minY,maxX,maxY)

流程相同，最终按照实体圆心是否在 AABB 内过滤。

```text
candidateIDs = empty
for key in cellsOverlapping(queryBounds):
    candidateIDs.addAll(buckets[key])
for id in candidateIDs:
    if exactGeometryTest(entity[id], query):
        results.add(entity[id])
```

当前实现每个实体只有一个桶，因此不同桶的 ID 不会重复。如果未来将大型实体加入多个覆盖格，查询时需要去重。

## 5. 与其他系统集成

- 移动检测：查询扫掠线段邻近区域，对敌我及敌敌进行精确扫掠圆碰撞。
- 攻击、AI：查询行动半径内的实体，然后检查阵营、实际距离、视线。
- 投射物/面积伤害：先查询可能受影响的敌人，再进行线段求交或区域掩码判断。
- 视口裁剪：可用屏幕逆变换后的保守 AABB 粗选单位，再做实际屏幕边界判断；综合 Demo 当前使用简单投影边界筛选，不依赖哈希完成全部渲染裁剪。

由于原型按圆心存储，查询实际圆形碰撞时必须把查询边界扩大至少对应目标最大碰撞半径，不能只查希望碰撞的点大小。否则大型敌人的圆边缘可能位于查询区内，而圆心在查询区外，导致漏检。综合 Demo 采用按局部移动行程、单位半径及额外裕量扩大查询范围。

## 6. 性能与验收

在哈希表平均 O(1) 的前提下，插入/删除/跨格迁移平均 O(1)。查询为 O(涉及格数 + 候选数)，高密度桶仍可能退化；单元格太小增加格子遍历，太大增加无关候选。应按常见单位尺寸和查询半径配置。综合 Demo 使用 96 世界单位作为桶边长（试玩参数）。

测试：

- 与全量扫描的圆查询、AABB 查询结果一致。
- 单位跨格、负坐标、边界、传送、删除后索引正确。
- 高密度区域和大量移动实体下检查候选数量、跨格迁移次数和查询时间。
- 友军互穿状态下依然保留在空间索引中，是否发生碰撞取决于阵营过滤。
