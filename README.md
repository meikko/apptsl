# Apptsl 开发环境

以 deploy 登录，执行 cd /opt/apps/apptsl && source ./env。公共软件位于 /opt/software，需自行维护升级。
- ./manage status 检查数据库、接口和公钥。./manage start 启动服务。
- ./manage build 编译 Go、网页和微信小程序。更新后端后运行 systemctl --user restart apptsl-api。手动构建输出到 web/dist，3000 的自动预览由独立服务发布。微信小程序 web/dist/build/mp-weixin 尚未配置 AppID。
- ./manage dev 仅供服务器本机调试。
- systemctl --user status leiko-db apptsl-api leiko-nginx 查看状态。日志可用 journalctl --user -u apptsl-api 等查看，Nginx 错误日志位于 /opt/software/nginx/logs。
- nginx -t -p /opt/software/nginx/ -c conf/nginx.conf -e stderr && systemctl --user reload leiko-nginx
- HTTPS 3000 提供预览、健康检查与公钥。系统 leiko-https.socket 将 443 接到 127.0.0.1:14443，仅公开公钥。未注册 Fleet API，未实现授权回调。
- 数据与数据库套接字在 /opt/data/postgresql。应用套接字在 state。禁止提交证书、密钥和数据库。
- certs/apptsl.leiko.cn.pem 与 certs/apptsl.leiko.cn.key 供两个入口使用。/opt/apps/appcar/certs 备用。DigiCert 手动更换。通配符由 /opt/certs/wildcard 独立管理，未启用自动续期。Fleet 私钥位于 ~/.config/apptsl。
- 本站配置在 /opt/software/nginx/conf/conf.d/apptsl.leiko.cn.conf。修改后先测试公共配置再重载。

## 3000 自动预览
- 编辑 web/src/pages/index/index.vue 并保存。查看 state/preview-status.txt，出现“已发布 H5”后刷新 https://apptsl.leiko.cn:3000/ 。
- scripts/preview.py 监控 web/src 下的非隐藏源码，以及 web 下的 index.html、package.json、package-lock.json、vite.config.ts、tsconfig.json。更新依赖仍须单独安装。
- apptsl-preview.service 启动时也会构建一次。H5 使用临时输出目录，成功后原子交换 state/preview，失败时仍提供原页面。不要手改 preview。微信小程序需要单独构建。
- 编译错误详情用 journalctl --user -u apptsl-preview -n 50 查看。使用 systemctl --user restart apptsl-preview 可强制重试。
- 预览无登录保护，只用模拟数据。随源码发布的浏览器代码对访问者可见。现有 Nginx 仅允许首页及 assets 下的 JS 和 CSS，新增图片或字体需另配路径。
