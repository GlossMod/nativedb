# Native DB

### 这是什么？
Native DB 库是为Mod开发者准备的一个数据库，你可以便捷的在里面搜索、查询 并使用 游戏指令. 

并且我们将所有已知数据进行的汉化，开发者可便捷的搜索、想要的内容.

数据库添加了高效的搜索功能，可以快速的在 Native DB 库中进行搜索你想要的内容.

很久很久以前挖的一个坑, 现在终于填上了。

### 地址

Native DB 地址: https://nativedb.aoe.top

### 包含游戏
- [GTAVI-Xbox](public/data/GTAVI-Xbox/natives.json)（Xbox Scarlett 1.0.2.1，6,829 条声明）
- [GTA5](https://mod.3dmgame.com/GTA)
- [荒野大镖客: 救赎](https://mod.3dmgame.com/RDR)
- [荒野大镖客：救赎2](https://mod.3dmgame.com/RDR2)

### 如何使用
使用方法参考我之前写的教程: 
- [【Mod开发实例】利用Script Hook RDR2 用C++ 为荒野大镖客2 制作脚本Mod 实现“传送到坐标点”](https://blog.aoe.top/Mod/643/)

### 参与开发

如果你也想参与 Native DB 的维护，可以直接在 [GitHub](https://github.com/GlossMod/nativedb) 上进行 PR

数据在 [public/data](https://github.com/GlossMod/nativedb/tree/main/public/data) 目录下

### 原始数据
- GTAVI-Xbox 数据整理自 Gloss-Hook-VI SDK 的 [natives.h](public/data/GTAVI-Xbox/natives.h)。原型、VM 单元布局、命名空间和命名置信度来自 modpapi/scripthook-vi 贡献者的 [GTA VI NativeDB](https://github.com/modpapi/scripthook-vi/tree/78032d49a1e67941f370962707bb324670f82ca1/nativedb/db/1794606036)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权，此处转换为 Native DB 的 JSON 格式。
- [gta5-nativedb-data](https://github.com/alloc8or/gta5-nativedb-data)
- [rdr3-nativedb-data](https://github.com/alloc8or/rdr3-nativedb-data)
- [rdr-nativedb-data](https://github.com/emoose/rdr-nativedb-data)

### 更新 GTAVI-Xbox 数据

用新版 SDK 的同名头文件替换 `public/data/GTAVI-Xbox/natives.h` 后，在项目根目录运行 `node scripts/import-gtavi-xbox.mjs` 可重新生成数据库。`HASH_` 加 16 位十六进制数表示未命名条目。每条记录保留相对游戏映像基址的处理函数 RVA、命名置信度及参数和返回值占用的 VM 单元数，每个单元为 8 字节。此构建的 SDK 通过快照提供 `PLAYER::PLAYER_PED_ID` 和 `ENTITY::GET_ENTITY_COORDS` 两个可调用包装。其余条目用于查阅签名。

### 反馈

- [Issues](https://github.com/GlossMod/nativedb/issues)
- [Discord](https://discord.gg/TF46tu7Upw)
- [QQ频道](https://pd.qq.com/s/hco46ol54)



