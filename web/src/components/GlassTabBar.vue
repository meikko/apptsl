<template>
  <view v-if="current !== 'login'" class="nav"
    ><view
      v-for="tab in tabs"
      :key="tab.key"
      class="navitem"
      :class="{ selected: current === tab.key }"
      @click="go(tab)"
      ><image class="navicon" :src="'/static/' + tab.key + (current === tab.key ? '-active' : '') + '.svg'" />{{ tab.label }}</view
    ></view
  >
  <view v-else class="glass-dock-wrap">
    <view class="glass-dock">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="dock-item"
        :class="{ active: current === tab.key }"
        @click="go(tab)"
      >
        <view class="dock-icon" :class="{ 'dock-icon-active': current === tab.key }">
          <text class="dock-glyph">{{ tab.glyph }}</text>
        </view>
        <text class="dock-label">{{ tab.label }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
export type TabKey = 'home' | 'drives' | 'energy' | 'login'

const props = defineProps<{
  current: TabKey
}>()

interface TabDef {
  key: TabKey
  label: string
  glyph: string
  url: string
}

const tabs: TabDef[] = [
  { key: 'home', label: '首页', glyph: '◈', url: '/pages/tesla/home' },
  { key: 'drives', label: '行程', glyph: '⌖', url: '/subpackages/drives/list' },
  { key: 'energy', label: '电量', glyph: '⚡', url: '/subpackages/energy/index' },
  { key: 'login', label: '登录', glyph: '◉', url: '/pages/auth/login' },
]

function go(tab: TabDef) {
  if (tab.key === props.current) return
  uni.redirectTo({
    url: tab.url,
    fail() {
      uni.reLaunch({ url: tab.url })
    },
  })
}
</script>

<style scoped>
.nav {
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: calc(10px + env(safe-area-inset-bottom));
  margin: auto;
  max-width: 470px;
  display: flex;
  padding: 4px 6px;
  z-index: 90;
  background: rgba(255,255,253,.94);
  border: 1px solid rgba(161,146,123,.16);
  border-radius: 26px;
  box-shadow: 0 8px 24px rgba(30,44,64,.11);
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
}
.navitem {
  flex: 1;
  padding: 5px 0;
  text-align: center;
  color: #676f7b;
  font-size: 11px;
  font-weight: 500;
  transition: transform .18s;
}
.navitem:active { transform: scale(.93); }
.navicon { display: block; width: 24px; height: 24px; margin: 0 auto 2px; }
.selected { color: #2563b3; font-weight: 600; }
.selected:nth-child(3) { color: #906830; }

.glass-dock-wrap {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 90;
  padding: 8px 16px calc(12px + env(safe-area-inset-bottom));
  pointer-events: none;
  display: flex;
  justify-content: center;
}

.glass-dock {
  pointer-events: auto;
  width: 100%;
  max-width: 460px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  border-radius: 28px;
  background: linear-gradient(150deg, rgba(24, 29, 42, 0.78) 0%, rgba(10, 13, 20, 0.88) 100%);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-top-color: rgba(228, 198, 142, 0.34);
  box-shadow:
    0 20px 48px rgba(0, 0, 0, 0.65),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(28px) saturate(200%);
  -webkit-backdrop-filter: blur(28px) saturate(200%);
}

.dock-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 7px 6px;
  border-radius: 22px;
  color: #8895ab;
  transition: all 0.22s ease;
}

.dock-item.active {
  background: linear-gradient(135deg, rgba(201, 164, 106, 0.24) 0%, rgba(47, 124, 246, 0.26) 100%);
  border: 1px solid rgba(201, 164, 106, 0.38);
  color: #f6ecd7;
  box-shadow:
    0 6px 18px rgba(47, 124, 246, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
}

.dock-icon {
  width: 24px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dock-glyph {
  font-size: 16px;
  line-height: 1;
}

.dock-icon-active .dock-glyph {
  color: #e4c68e;
  text-shadow: 0 0 12px rgba(201, 164, 106, 0.65);
}

.dock-label {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.4px;
}
</style>
