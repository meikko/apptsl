import {defineConfig} from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
// 热更新仅限本机，后端请求由本地网关转发。
export default defineConfig({plugins:[uni()],server:{host:'127.0.0.1',strictPort:true,proxy:{'/api':'http://127.0.0.1:3001','/.well-known':'http://127.0.0.1:3001'}}})
