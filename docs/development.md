# 开发指南

## 编辑源文件

用 Zed 打开整个仓库。首页位于 [index.vue](../web/src/pages/index/index.vue)，新增页面需要在 [pages.json](../web/src/pages.json) 注册。后端入口是 [main.go](../backend/main.go)。

## 前端构建

以下命令在装有 Node.js 和 npm 的构建机上运行。项目使用 Node.js 24 构建过。已有远程构建环境时，编辑代码的电脑无需安装这些工具。

```sh
cd web
npm ci --legacy-peer-deps
npm run build:h5
npm run build:mp-weixin
```

| 目标 | 编译产物 | 怎么查看 |
| --- | --- | --- |
| H5 | `web/dist/build/h5/` | 通过静态网站服务访问 |
| 微信小程序 | `web/dist/build/mp-weixin/` | 在微信开发者工具中导入包含 project.config.json 的目录 |

开发机也可以在 web 目录执行 `npm run dev:h5`。单独启动前端时，接口和公钥检测需要另行配置代理，详见[部署说明](deployment.md)。

微信小程序的 AppID 目前留空。预览时使用开发工具支持的测试身份，正式发布前配置自己的 AppID 和合法请求域名。在源文件中修改页面，重新构建后再导入或刷新，直接改编译产物会被覆盖。

## 后端构建

从仓库根目录开始，使用 Go 1.24 或更高版本。

```sh
cd backend
go test ./...
go build -o api .
```

目前没有自动化测试用例。启动和验证接口需要 PostgreSQL 客户端及可连接的数据库。
