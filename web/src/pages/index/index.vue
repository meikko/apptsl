<template>
<view class="wrap">
 <view class="top"><text>LEIKO   /   APPTSL</text><text class="tag">开发环境</text></view>
 <view class="title">连接检查</view>
 <view class="sub">apptsl.leiko.cn</view>
 <view class="panel"><view v-for="(label,i) in labels" :key="label" class="row"><text>{{label}}</text><text :class="state[i]==='正常'?'ok':'wait'">{{state[i]}}</text></view></view>
 <view class="note">当前仅供内部测试。完成特斯拉平台注册后，才能连接车辆。</view>
 <button v-if="isWeb" @click="check">重新检测</button>
</view></template>
<script setup lang="ts">
import {ref} from 'vue'
// 每次重新请求健康接口和公钥，分别展示本机检测与平台状态。
const labels=['Go 接口','PostgreSQL 数据库','应用公钥','Tesla Fleet API']
const state=ref(['待联调','待联调','待联调','未注册'])
const isWeb=ref(false)
function check(){
 // #ifdef H5
 isWeb.value=true
 state.value=['检测中','检测中','检测中','未注册']
 fetch('/api/health').then(r=>r.json()).then(d=>{state.value[0]=d.api?'正常':'异常';state.value[1]=d.database?'正常':'异常'}).catch(()=>{state.value[0]='请求失败';state.value[1]='未检测'})
 fetch('/.well-known/appspecific/com.tesla.3p.public-key.pem').then(r=>r.text()).then(k=>state.value[2]=k.startsWith('-----BEGIN PUBLIC KEY')?'正常':'异常').catch(()=>state.value[2]='请求失败')
 // #endif
}
check()
</script>
<style scoped>
.wrap{max-width:520px;margin:auto;padding:8vh 24px}.top,.row{display:flex;align-items:center;justify-content:space-between}.top{font-size:12px;letter-spacing:2px;color:#92a9af}.tag,.ok{color:#74dfc2}.title{font-size:36px;font-weight:600;margin:42px 0 6px}.sub,.note{font-size:14px;color:#a1b3b9;line-height:1.7}.panel{background:#19272e;border-radius:20px;padding:4px 22px;margin:28px 0 18px}.row{height:64px;font-size:15px;border-bottom:1px solid #2b3940}.row:last-child{border:none}.wait{color:#efbf75}button{margin-top:30px;background:#90ebd1;color:#132c26;font-size:16px;border-radius:14px;line-height:50px}
</style>
