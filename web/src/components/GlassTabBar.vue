<template>
  <!-- Keep the legacy prefix inline because the WXSS optimizer drops it. -->
  <view class="nav" style="-webkit-backdrop-filter: blur(18px)"
    ><view
      v-for="tab in tabs"
      :key="tab.key"
      class="navitem"
      :class="{ selected: current === tab.key }"
      @click="go(tab)"
      ><image class="navicon" :src="current === tab.key ? tab.activeIcon : tab.icon" />{{ tab.label }}</view
    ></view
  >
</template>

<script setup lang="ts">
import { onScopeDispose } from 'vue'
import { createNavigationGuard } from '../utils/navigation'

export type TabKey = 'home' | 'drives' | 'energy' | 'profile'

const props = defineProps<{
  current: TabKey
}>()

interface TabDef {
  key: TabKey
  label: string
  icon: string
  activeIcon: string
  url: string
}

const tabs: TabDef[] = [
  { key: 'home', label: '首页', icon: '/static/home.png', activeIcon: '/static/home-active.png', url: '/pages/home/index' },
  { key: 'drives', label: '行程', icon: '/static/drives.png', activeIcon: '/static/drives-active.png', url: '/subpackages/drives/list/index' },
  { key: 'energy', label: '电量', icon: '/static/energy.png', activeIcon: '/static/energy-active.png', url: '/subpackages/energy/overview/index' },
  { key: 'profile', label: '我的', icon: '/static/profile.png', activeIcon: '/static/profile-active.png', url: '/pages/profile/index' },
]

const navigation = createNavigationGuard()
onScopeDispose(navigation.cancel)
function go(tab: TabDef) {
  if (tab.key === props.current) return
  navigation.run(({complete, fail}) => {
    const stack = getCurrentPages()
    const home = stack.findIndex(p => p.route === 'pages/home/index')
    if (tab.key === 'home' && home >= 0 && home < stack.length - 1) {
      uni.navigateBack({delta: stack.length - 1 - home, complete, fail})
    } else if (props.current === 'home') {
      uni.navigateTo({url: tab.url, complete, fail})
    } else {
      uni.redirectTo({url: tab.url, complete, fail})
    }
  }, ({complete, fail}) => uni.reLaunch({url: tab.url, complete, fail}))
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

</style>
