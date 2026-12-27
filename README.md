# 小特助手 · Apptsl

一个面向 Tesla 车主的个人车辆数据项目，计划在浏览器和微信小程序里查看行程、充电记录与能耗趋势。

默认打开车况首页，使用模拟数据展示车况、行程和电量。Go 服务目前只提供数据库健康检查。Tesla 授权与实车数据接入尚未完成。

[文档导航与开发进度](docs/README.md) · [数据库物理设计](docs/PostgreSQL物理设计.md) · [后端业务与接口确认稿](docs/后端业务与接口确认稿.md)

## 身份认证与实车接入（已定稿，待实现）

[小特助手身份认证与车辆接入方案 V1.0](docs/设计与开发/小特助手身份认证与车辆接入方案%20V1.0.md) 是账户、车辆和家庭共享的统一依据。微信唯一建号，一车一 UID。手机首次接车通过一次性链接进入 H5，普通网页登录由本人微信匹配数字确认。家庭成员与车主在微信及 H5 使用相同页面和权限，各自登录。实车接入与解绑均须验收 Fleet Telemetry 配置。

## 从哪里开始

- [车况首页](web/src/pages/home/index.vue)展示车辆状态和续航。
- [行程记录与报告](web/src/subpackages/drives/list/index.vue)和[轨迹回放](web/src/subpackages/drives/replay/index.vue)属于行程分包。
- [电量总览](web/src/subpackages/energy/overview/index.vue)和[充电曲线](web/src/subpackages/energy/charge-detail/index.vue)属于电量分包。
- [我的](web/src/pages/profile/index.vue)当前提供演示选车、车辆外观与隐私设置。正式账户不提供多车切换。完整页面列表见[开发与部署指南](docs/设计与开发/开发与部署指南.md)。
- [前端数据源](web/src/services/source.ts)选择模拟数据或 HTTP 接口。字段含义见[字段溯源](docs/接口资料/字段溯源.md)，响应格式见[示例数据](docs/接口资料/responses.json)。

在本地编辑 [Vue 源码](web/src/)和[页面配置](web/src/pages.json)，在 ECS 隔离目录编译验证。微信成品同步时会整体替换 `miniprogram/`。日常验证无需发布线上服务。生产包检查方式与模型路径见[开发与部署指南](docs/设计与开发/开发与部署指南.md)。

微信默认使用模拟车辆和内置 Brotli 车模，网络接口与远程模型分别配置。见[构建和资源约定](docs/设计与开发/开发与部署指南.md)与[真机回归清单](docs/设计与开发/前端设计与验收规范.md)。ECS 构建成功不代表已通过微信审核。

## 车辆模型署名

[2024 Tesla Model 3](https://sketchfab.com/3d-models/2024-tesla-model-3-fd22be415215453693d67e33aa7812d0) 由 [RBLXSupercars](https://sketchfab.com/RBLXSupercars) 制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。项目使用压缩版 GLB，在渲染时调整车辆朝向、车漆与灯光。

## 隐私与项目说明

示例和问题报告请使用模拟数据。提交前请移除车辆识别码、位置、行程轨迹、授权令牌和私钥。不要把服务端凭据写进网页或小程序代码。

Apptsl 是独立个人项目，与 Tesla, Inc. 无隶属关系，未获其官方背书。
