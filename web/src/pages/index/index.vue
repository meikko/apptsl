<template>
<view class="wrap">
 <template v-if="dev"><view class="top"><text>LEIKO   /   APPTSL</text><text class="tag">开发环境</text></view>
 <view class="title">连接检查</view>
 <view class="sub">Leiko · Apptsl</view>
 <view class="panel"><view v-for="(label,i) in labels" :key="label" class="row"><text>{{label}}</text><text :class="state[i]==='正常'?'ok':'wait'">{{state[i]}}</text></view></view>
 <view class="note">当前仅供内部测试。完成特斯拉平台注册后，才能连接车辆。</view>
 <view class="note">开发后端版本 {{ build }}</view>
 <button @click="check">重新检测</button>
 <input v-model="code" password placeholder="联调码（仅测试业务接口时需要）" />
 <button @click="connect">验证联调</button>
 <view class="note">{{ result }}</view>
 </template><view v-if="!dev" class="title">连接检查</view><view v-if="!dev" class="note">{{state[0]}}</view><button v-if="!dev" @click="check">重新检测</button><view class="tesla-entry">
  <view class="tesla-entry-head">
   <text class="tesla-entry-tag">APPTSL · TESLA STUDIO</text>
   <text class="tesla-entry-badge">小特助手</text>
  </view>
  <view class="tesla-entry-desc">查看车况、行程与充电记录。</view>
  <button class="tesla-entry-btn" @click="enterTeslaApp">进入 Apptsl 车辆应用 →</button>
 </view>
</view></template>
<script setup lang="ts">
import {ref} from 'vue'
import {request, setDevCode} from '../../api/client'
const dev=import.meta.env.DEV
const labels=['Go 接口','PostgreSQL 数据库','应用公钥','Tesla Fleet API']
const state=ref(['待联调','待联调','待联调','未注册'])
const build=ref('—')
const result=ref('')
const code=ref('')
function enterTeslaApp(){
 uni.navigateTo({url:'/pages/tesla/home'})
}
async function connect(){
 if(code.value.trim()) setDevCode(code.value.trim())
 code.value=''
 try {
  const r=await request('/api/dev/check','POST')
  result.value=r.connected ? '联调成功 · '+r.build : '未连接'
 } catch(e:any) {
  if(e.message==='请检查联调码') setDevCode('')
  result.value=e.message
 }
}
function check(){
 build.value='—'
 state.value=['检测中','检测中','检测中','未注册']
 request('/api/health').then(d=>{
  state.value[0]=d.api?'正常':'异常'
  state.value[1]=d.database?'正常':'异常'
  build.value=d.build||'未标记'
 }).catch(e=>{state.value[0]=e.message;state.value[1]='未检测'})
 if(dev)request('/.well-known/appspecific/com.tesla.3p.public-key.pem').then(k=>{
  state.value[2]=String(k).startsWith('-----BEGIN PUBLIC KEY')?'正常':'异常'
 }).catch(()=>{state.value[2]='请求失败'})
}
check()
</script>
<style scoped>
input{margin-top:18px;padding:12px;background:#19272e;border-radius:10px}
.wrap{max-width:520px;margin:auto;padding:8vh 24px}.top,.row{display:flex;align-items:center;justify-content:space-between}.top{font-size:12px;letter-spacing:2px;color:#92a9af}.tag,.ok{color:#74dfc2}.title{font-size:36px;font-weight:600;margin:42px 0 6px}.sub,.note{font-size:14px;color:#a1b3b9;line-height:1.7}.panel{background:#19272e;border-radius:20px;padding:4px 22px;margin:28px 0 18px}.row{height:64px;font-size:15px;border-bottom:1px solid #2b3940}.row:last-child{border:none}.wait{color:#efbf75}button{margin-top:30px;background:#90ebd1;color:#132c26;font-size:16px;border-radius:14px;line-height:50px}
.tesla-entry{margin-top:34px;padding:18px;border-radius:22px;background:linear-gradient(145deg,rgba(44,36,24,.56) 0%,rgba(14,20,34,.82) 100%);border:1px solid rgba(201,164,106,.34);box-shadow:0 16px 36px rgba(0,0,0,.42)}
.tesla-entry-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.tesla-entry-tag{font-size:11px;letter-spacing:1.6px;color:#e4c68e;font-weight:600}
.tesla-entry-badge{font-size:11px;color:#8cc5ff;padding:3px 9px;border-radius:999px;background:rgba(47,124,246,.2);border:1px solid rgba(99,179,255,.32)}
.tesla-entry-desc{font-size:13px;color:#aeb9cc;line-height:1.6}
.tesla-entry-btn{margin-top:14px;background:linear-gradient(135deg,#d9b87c 0%,#b58d50 100%);color:#0b0d12;font-weight:600;border-radius:14px;line-height:46px}
</style>
