# Apptsl

一个面向 Tesla 车主的个人车辆数据项目，计划在浏览器和微信小程序里查看行程、充电记录与能耗趋势。

**当前版本 · 连接检查**　前端已支持 H5 和微信小程序构建，后端已实现数据库健康检查。Tesla 授权和车辆数据接入仍在开发中。

[开发指南](docs/development.md) · [架构与接口](docs/architecture.md) · [部署说明](docs/deployment.md)

## 现在能看到什么

打开 H5 首页，点击「重新检测」，可以分别检查网页能否访问 Go 接口、数据库是否响应，以及应用公钥文件能否读取。这样可以先排查自己的服务，再调试车辆授权。

| 首页项目 | 当前检查方式 |
| --- | --- |
| Go 接口 | 请求同源的 `GET /api/health` |
| PostgreSQL | 后端调用 `psql` 执行 `SELECT 1` |
| 应用公钥 | 浏览器检查公钥文件的 PEM 标头 |
| Tesla Fleet API | 显示「未注册」，尚未向 Tesla 查询注册状态 |

微信小程序复用页面布局。小程序构建时需要设置 VITE_WX_API_BASE 并配置微信合法请求域名。

## 从哪里开始读代码

- [首页](web/src/pages/index/index.vue) 包含检测按钮、状态展示和请求逻辑。
- [页面配置](web/src/pages.json) 定义首页路由和导航栏。
- [Go 服务](backend/main.go) 通过 Unix 套接字接收请求并返回 JSON。

前端使用 uni-app、Vue 3 和 TypeScript。后端使用 Go 标准库，数据库为 PostgreSQL。构建和运行步骤见[开发指南](docs/development.md)。

## 接下来

1. 完成 Tesla OAuth 授权、车辆选择和只读数据接入。
2. 记录每次行程的里程、耗时与能耗。
3. 按充电记录汇总电量和费用，让车主能比较不同月份的使用情况。

## 隐私与项目说明

示例和问题报告请使用模拟数据。提交前请移除车辆识别码、位置、行程轨迹、授权令牌和私钥。不要把服务端凭据写进网页或小程序代码。

Apptsl 是独立个人项目，与 Tesla, Inc. 无隶属关系，未获其官方背书。
