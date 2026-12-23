<template>
  <view class="apple-page">
    <view class="apple-shell">
      <view class="login-hero">
        <view class="brand-badge glass-pill glass-pill-gold">
          <text>LEIKO · APPTSL</text>
        </view>
        <text class="hero-title">{{ store.state.loggedIn ? '账户与车辆中心' : '登录 Apptsl' }}</text>
        <text class="hero-desc">
          {{
            store.state.loggedIn
              ? '管理本应用身份、名下 Tesla 车辆外观匹配与中国区 Fleet API 只读授权。'
              : '两层安全架构：先建立本应用身份，再通过 Tesla 官方 OAuth 授权绑定车辆。'
          }}
        </text>
      </view>

      <!-- Logged-Out Login Card -->
      <view v-if="!store.state.loggedIn" class="auth-card glass-card glass-card-gold">
        <text class="card-heading">账号 / 一次性绑定码登录</text>
        <view class="field-group">
          <text class="field-label">车主昵称或邮箱</text>
          <input
            v-model="accountInput"
            class="glass-input"
            placeholder="例如：leiko@apptsl.cn"
            placeholder-style="color:#657389"
          />
        </view>
        <view class="field-group">
          <text class="field-label">联调码 / 一次性绑定码（可选）</text>
          <input
            v-model="codeInput"
            password
            class="glass-input"
            placeholder="用于双端账号关联或开发网关验证"
            placeholder-style="color:#657389"
          />
        </view>

        <button class="glass-btn glass-btn-gold mt-14" @click="handleAccountLogin">
          登录并进入车况首页
        </button>

        <!-- #ifdef MP-WEIXIN -->
        <button class="glass-btn glass-btn-blue mt-10" @click="handleWechatLogin">
          微信一键登录（小程序）
        </button>
        <!-- #endif -->

        <view class="divider-row">
          <view class="divider-line" />
          <text class="divider-text">开发验收通道</text>
          <view class="divider-line" />
        </view>

        <button class="glass-btn" @click="handleDemoLogin">
          使用模拟数据一键体验（免登录）
        </button>
      </view>

      <!-- Logged-In Account & Vehicle Matching Panel -->
      <template v-else>
        <view class="profile-card glass-card glass-card-gold">
          <view class="profile-top">
            <view class="avatar-ring">
              <text class="avatar-text">{{ store.state.userName.slice(0, 1).toUpperCase() }}</text>
            </view>
            <view class="profile-info">
              <text class="profile-name">{{ store.state.userName }}</text>
              <text class="profile-meta">
                {{ store.state.isMockMode ? '模拟数据模式 · 支持全 4 页预览' : '实时后端模式' }}
              </text>
            </view>
            <view class="glass-pill glass-pill-blue" @click="handleLogout">
              <text>退出</text>
            </view>
          </view>
        </view>

        <!-- Vehicles under Account (Automatically drives 3D Model + Paint on Home Tab) -->
        <view class="section-heading">
          <text class="section-title">账号下车辆（自动匹配 3D 车型与车漆）</text>
          <text class="section-sub">{{ store.vehicles.length }} 辆车</text>
        </view>

        <view class="veh-list">
          <view
            v-for="v in store.vehicles"
            :key="v.id"
            class="veh-card glass-card"
            :class="{ 'glass-card-blue': store.activeVehicle.value.id === v.id }"
            @click="selectVehicle(v.id)"
          >
            <view class="veh-row">
              <view class="veh-swatch" :style="{ background: PAINT_SPECS[v.paintCode].swatch }" />
              <view class="veh-meta">
                <view class="veh-title-line">
                  <text class="veh-name">{{ v.nickname }}</text>
                  <text v-if="store.activeVehicle.value.id === v.id" class="veh-active-pill">当前展示</text>
                </view>
                <text class="veh-sub">{{ v.modelName }} · {{ v.paintName }} · {{ v.wheelName }}</text>
                <text class="veh-vin tabular-num">
                  {{ store.state.privacyMode ? 'VIN 已脱敏' : v.vinMasked }} · {{ v.batteryCapacityKwh }} kWh
                </text>
              </view>
            </view>
          </view>
        </view>

        <!-- Tesla China OAuth Binding Card -->
        <view class="section-heading">
          <text class="section-title">Tesla 中国区 Fleet API 授权</text>
          <text class="section-sub">仅申请只读车况权限</text>
        </view>

        <view class="oauth-card glass-card">
          <view class="oauth-head">
            <text class="oauth-title">官方 OAuth 车主授权</text>
            <text class="oauth-status" :class="store.state.teslaAuthorized ? 'ok' : 'wait'">
              {{ store.state.teslaAuthorized ? '已模拟绑定' : '未绑定真车' }}
            </text>
          </view>
          <text class="oauth-desc">
            令牌仅保存在上海 ECS 后端加密库中，绝不写入前端代码。正式接入中国区注册与公钥验证后，点击下方按钮即可跳转 Tesla 官方授权页。
          </text>
          <button class="glass-btn glass-btn-blue mt-12" @click="toggleTeslaAuth">
            {{ store.state.teslaAuthorized ? '撤销模拟授权状态' : '模拟完成 Tesla 车主只读授权' }}
          </button>
        </view>

        <!-- Privacy & Connection Diagnostics Entry -->
        <view class="section-heading">
          <text class="section-title">安全与诊断</text>
          <text class="section-sub">保留原始连接检查页</text>
        </view>

        <view class="settings-card glass-card">
          <view class="set-row" @click="store.togglePrivacy">
            <view>
              <text class="set-title">一键隐私脱敏模式</text>
              <text class="set-sub">隐藏 VIN 与家庭/公司精确地址，便于截图分享</text>
            </view>
            <text class="set-state" :class="store.state.privacyMode ? 'gold-text' : 'muted-text'">
              {{ store.state.privacyMode ? '已开启' : '已关闭' }}
            </text>
          </view>
          <view class="set-row" @click="backToDiagnostics">
            <view>
              <text class="set-title">返回连接检查页（原 index）</text>
              <text class="set-sub">检测 Go 接口、PostgreSQL、公钥与联调码</text>
            </view>
            <text class="blue-text">前往 →</text>
          </view>
        </view>
      </template>
    </view>

    <GlassTabBar current="login" />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { setDevCode } from '../../api/client'
import GlassTabBar from '../../components/GlassTabBar.vue'
import { useApptslStore } from '../../services/store'
import { PAINT_SPECS } from '../../utils/vehicleAppearance'

const store = useApptslStore()
const accountInput = ref('')
const codeInput = ref('')

function handleAccountLogin() {
  if (codeInput.value.trim()) {
    setDevCode(codeInput.value.trim())
  }
  store.loginAccount(accountInput.value || 'Leiko 车主')
  uni.showToast({ title: '登录成功', icon: 'none' })
  uni.redirectTo({ url: '/pages/tesla/home' })
}

function handleWechatLogin() {
  store.loginAccount('微信车主')
  uni.showToast({ title: '微信授权模拟成功', icon: 'none' })
  uni.redirectTo({ url: '/pages/tesla/home' })
}

function handleDemoLogin() {
  store.loginDemo('Leiko 体验车主')
  uni.redirectTo({ url: '/pages/tesla/home' })
}

function handleLogout() {
  store.logout()
  uni.showToast({ title: '已退出登录', icon: 'none' })
}

function selectVehicle(id: string) {
  store.setVehicle(id)
  const v = store.vehicles.find((item) => item.id === id)
  uni.showToast({ title: `首页 3D 已匹配：${v?.paintName} ${v?.modelName}`, icon: 'none' })
}

function toggleTeslaAuth() {
  store.toggleTeslaAuth()
  uni.showToast({
    title: store.state.teslaAuthorized ? '已模拟绑定只读权限' : '已撤销模拟授权',
    icon: 'none',
  })
}

function backToDiagnostics() {
  uni.reLaunch({ url: '/pages/index/index' })
}
</script>

<style scoped>
.login-hero {
  margin-bottom: 18px;
}

.brand-badge {
  margin-bottom: 12px;
}

.hero-title {
  display: block;
  font-size: 30px;
  font-weight: 700;
  color: #f7f3eb;
  letter-spacing: -0.4px;
}

.hero-desc {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: #93a0b5;
  line-height: 1.6;
}

.auth-card {
  padding: 20px 18px;
}

.card-heading {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: #f4ece0;
  margin-bottom: 14px;
}

.field-group {
  margin-bottom: 12px;
}

.field-label {
  display: block;
  font-size: 12px;
  color: #9ba8bd;
  margin-bottom: 6px;
}

.glass-input {
  height: 44px;
  padding: 0 14px;
  border-radius: 14px;
  background: rgba(7, 10, 17, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #f4f6fa;
  font-size: 14px;
  box-sizing: border-box;
}

.mt-10 {
  margin-top: 10px;
}

.mt-12 {
  margin-top: 12px;
}

.mt-14 {
  margin-top: 14px;
}

.divider-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 18px 0 14px;
}

.divider-line {
  flex: 1;
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
}

.divider-text {
  font-size: 11px;
  color: #7c899f;
}

.profile-card {
  padding: 18px;
}

.profile-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.avatar-ring {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, #d9b87c 0%, #2f7cf6 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar-text {
  font-size: 20px;
  font-weight: 700;
  color: #080a0f;
}

.profile-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.profile-name {
  font-size: 17px;
  font-weight: 700;
  color: #f6f8fc;
}

.profile-meta {
  font-size: 12px;
  color: #9ba8bd;
}

.veh-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.veh-card {
  padding: 14px 16px;
}

.veh-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.veh-swatch {
  width: 38px;
  height: 38px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  flex-shrink: 0;
}

.veh-meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.veh-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.veh-name {
  font-size: 15px;
  font-weight: 700;
  color: #f4f6fa;
}

.veh-active-pill {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(201, 164, 106, 0.24);
  color: #e6cb96;
}

.veh-sub {
  font-size: 12px;
  color: #aebad0;
}

.veh-vin {
  font-size: 11px;
  color: #7c89a0;
}

.oauth-card {
  padding: 16px;
}

.oauth-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.oauth-title {
  font-size: 15px;
  font-weight: 600;
  color: #f0f4fa;
}

.oauth-status {
  font-size: 12px;
  font-weight: 600;
}

.oauth-status.ok {
  color: #34d399;
}

.oauth-status.wait {
  color: #e4c68e;
}

.oauth-desc {
  display: block;
  font-size: 12px;
  color: #93a1b7;
  line-height: 1.6;
}

.settings-card {
  padding: 4px 16px;
}

.set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.set-row:last-child {
  border-bottom: none;
}

.set-title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #f0f4fa;
}

.set-sub {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  color: #8492a8;
}

.set-state {
  font-size: 13px;
  font-weight: 600;
  flex-shrink: 0;
}
</style>
