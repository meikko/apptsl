# 架构与接口

浏览器从同一个站点加载网页、接口和公钥。微信小程序目前只复用前端页面。

```mermaid
flowchart LR
  A[H5] --> B[Web 服务器]
  B --> C[网页静态文件]
  B --> D[应用公钥]
  B -->|Unix socket| E[Go 健康检查]
  E -->|psql| F[(PostgreSQL)]
```

## GET /api/health

数据库可用时返回 HTTP 200。若数据库连接失败、找不到 psql 或查询超过两秒，接口返回 HTTP 503，database 字段为 false。

```json
{
  "api": true,
  "database": true,
  "mode": "development",
  "tesla_registered": false
}
```

mode 和 tesla_registered 当前为固定值。网页检查公钥文件的格式，不会验证密钥配对或车辆访问权限。
