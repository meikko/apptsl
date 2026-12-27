import { createSSRApp } from 'vue'
import App from './App.vue'
// 网页与微信小程序共享入口。
export function createApp(){ return {app:createSSRApp(App)} }
