# Apptsl

一个面向 Tesla 车主的个人车辆数据项目，计划在浏览器和微信小程序里查看行程、充电记录与能耗趋势。

默认打开车况首页，使用模拟数据展示车况、行程和电量。Go 服务目前只提供数据库健康检查。Tesla 授权与实车数据接入尚未完成。

[开发与部署指南](docs/开发与部署指南.md) · [架构与接口](docs/架构与接口.md) · [接口契约](docs/接口契约.md) · [全部文档](docs/)

## 从哪里开始

- [车况首页](web/src/pages/tesla/home.vue)展示车辆状态和续航。
- [连接检查页](web/src/pages/index/index.vue)可从登录页进入，用于验证 [Go 服务](backend/main.go)及数据库连接。开发模式下还会检查公钥文件标头。
- 前端数据源（`web/src/services/source.ts`）选择模拟数据或 HTTP 接口。

## 车辆模型署名

[2024 Tesla Model 3](https://sketchfab.com/3d-models/2024-tesla-model-3-fd22be415215453693d67e33aa7812d0) 由 [RBLXSupercars](https://sketchfab.com/RBLXSupercars) 制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可。项目使用压缩版 GLB，在渲染时调整车辆朝向、车漆与灯光。

## 隐私与项目说明

示例和问题报告请使用模拟数据。提交前请移除车辆识别码、位置、行程轨迹、授权令牌和私钥。不要把服务端凭据写进网页或小程序代码。

Apptsl 是独立个人项目，与 Tesla, Inc. 无隶属关系，未获其官方背书。
