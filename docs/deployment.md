# 部署说明

## 运行后端

在 Linux 上完成[构建](development.md)，确认 psql 位于 PATH，并通过 PostgreSQL 客户端配置指定数据库。使用有连接权限的普通账户，从仓库根目录运行以下命令。

```sh
export APP="$PWD"
mkdir -p "$APP/state"
psql -XAtq -c 'SELECT 1'
./backend/api
```

在另一个终端从仓库根目录验证服务。

```sh
curl --unix-socket "$PWD/state/api.sock" http://localhost/api/health
```

## 连接 H5

1. 将 H5 构建产物发布到独立的静态目录。避免将整个仓库设为网站根目录。
2. 让 Web 服务器通过 Unix 套接字转发 `/api/health`，并确保服务用户有权限访问套接字。
3. 如需测试公钥读取，只在 `/.well-known/appspecific/com.tesla.3p.public-key.pem` 提供公钥。私钥、令牌和数据库配置保存在站点及仓库之外。
4. 使用 HTTPS 打开首页，检查浏览器网络面板中各项请求的状态。

Vite 开发代理使用本机 HTTP 上游。Go 服务只监听 Unix 套接字，开发时需要一个 HTTP 网关转发，或调整 [Vite 配置](../web/vite.config.ts) 指向已有网关。
