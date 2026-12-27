<template>
  <view class="product">
    <view class="body">
      <view class="summary">
        <view class="pair">
          <text class="quiet">{{ state.isMockMode ? '演示车辆 · 模拟数据' : '当前车辆' }}</text>
          <view v-if="canChoose" class="action picker" role="button" :aria-expanded="selecting"
            @click="selecting = !selecting">{{ selecting ? '收起' : '切换演示车' }}<view class="arrow" :class="{ up: selecting }" /></view>
        </view>
        <view class="hero">{{ activeVehicle?.nickname || activeVehicle?.modelName || '暂无车辆' }}</view>
        <view v-if="activeVehicle?.nickname && activeVehicle.nickname !== activeVehicle.modelName" class="model">{{ activeVehicle.modelName }}</view>
        <view v-if="activeVehicle" class="quiet details">{{ activeVehicle.paintName || '—' }} · {{ activeVehicle.wheelName || '—' }}</view>
        <view v-if="canChoose && selecting" class="options">
          <view v-for="v in vehicles" :key="v.id" class="pair option" role="button" @click="select(v.id)">
            <view class="grow">
              <view class="crop">{{ v.nickname || v.modelName || '未命名车辆' }}</view>
              <view class="quiet">{{ v.modelName }}</view>
            </view>
            <text v-if="v.id === activeVehicle?.id" class="blue small">使用中</text>
          </view>
        </view>
      </view>
      <Feedback />

      <view class="pair">
        <text class="heading">账户与连接</text>
        <text class="quiet">实车接入暂未开放</text>
      </view>
      <view class="entry guides">
        <view v-for="guide in guides" :key="guide.title" class="guide">
          <view class="pair trigger" role="button" :aria-expanded="opened === guide.title"
            @click="opened = opened === guide.title ? '' : guide.title">
            <text class="grow">{{ guide.title }}</text>
            <text class="small blue">{{ opened === guide.title ? '收起' : '查看步骤' }}</text>
            <view class="arrow" :class="{ up: opened === guide.title }" />
          </view>
          <view v-if="opened === guide.title" class="steps">
            <view v-for="(step, index) in guide.steps" :key="step" class="row step">
              <text class="number">{{ index + 1 }}</text>
              <text class="grow">{{ step }}</text>
            </view>
          </view>
        </view>
      </view>

      <template v-if="activeVehicle">
        <view class="section">车辆外观<text class="unit">首页模型</text></view>
        <view class="entry appearance">
          <view class="pair">
            <text>{{ paint.name }}</text>
            <view v-if="manual" class="action" role="button" @click="choosePaint(null)">恢复默认</view>
            <text v-else class="gold small">{{ activeVehicle.paintCode === 'unknown' ? '示意配色' : '跟随车辆' }}</text>
          </view>
          <view class="swatches">
            <view v-for="p in paints" :key="p.code" class="sample" role="button"
              :aria-label="p.name + ((manual || activeVehicle.paintCode) === p.code ? '，已选择' : '')"
              :class="{ selected: (manual || activeVehicle.paintCode) === p.code }" @click="choosePaint(p.code)">
              <view class="chip" :style="{ background: p.swatch }" />{{ p.name }}
            </view>
          </view>
        </view>
      </template>
      <view class="section">隐私设置</view>
      <view class="entry pair">
        <view class="grow">
          <view>隐藏位置</view>
          <view class="secondary">仅隐藏本机地名和地图，不影响车辆采集和其他成员的显示。</view>
        </view>
        <switch color="#2563b3" aria-label="隐藏位置" :checked="state.privacyMode" @change="togglePrivacy" />
      </view>
    </view>
    <GlassTabBar current="profile" />
  </view>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppearance } from '../../services/appearance'
import GlassTabBar from '../../components/GlassTabBar.vue'
import Feedback from '../../components/Feedback.vue'
import { useApptslStore } from '../../services/store'

const { activeVehicle, vehicles, state, togglePrivacy, setVehicle } = useApptslStore()
const { manual, paint, choosePaint, paints } = useAppearance()
const selecting = ref(false)
const opened = ref('')
const canChoose = computed(() => state.isMockMode && vehicles.length > 1)

function select(id: string) {
  if (canChoose.value && id !== activeVehicle.value?.id) setVehicle(id)
  selecting.value = false
}

// 只提供操作说明。身份、授权和同步进度需以服务端结果为准。
const guides = [
  {
    title: '首次连接 Tesla',
    steps: [
      // #ifdef H5
      '在微信搜索「小特助手」，进入「我的」。用手机接车时，复制本人生成的接入链接，在系统浏览器打开。',
      '用电脑接车时，先在小程序获取 UID，再登录网页版。两种方式都只在微信建号。',
      // #endif
      // #ifdef MP-WEIXIN
      '在「我的」复制本人专用的接入链接，5 分钟内用系统浏览器打开。电脑接车可先获取 UID，再登录网页版。',
      // #endif
      '核对 UID，在 Tesla 官方页面授权，确认车辆和位置采集范围。一个账户只能连接一辆车。',
      '在 Tesla App 添加虚拟钥匙。配置提交后可离开，车辆联网后开始同步。',
    ],
  },
  {
    title: '网页登录',
    steps: [
      '在网页版输入小程序中的六位 UID，记住网页显示的两位数字。',
      '打开小程序，核对设备并选择相同数字。非本人申请请拒绝。',
      '返回原浏览器查看车辆。需要时可在小程序退出全部网页登录。',
    ],
  },
  {
    title: '家庭共享',
    steps: [
      '车主或已加入的家人在小程序开启「允许家庭成员加入」，每次开放 10 分钟。',
      '家人在小程序选择「加入家庭共享」，输入车主 UID 和自己的称呼，无需另建账户。',
      '请核对申请人再同意。加入后，家人可在小程序和网页查看与车主相同的数据，包括位置和轨迹。家人也能管理成员、解绑车辆并删除历史记录。',
    ],
  },
]
</script>
<style scoped>
.summary .hero { font-size: 26px; margin-top: 8px; overflow-wrap: anywhere; }
.model { margin-top: 4px; }
.details { margin-top: 8px; }
.picker { margin: -10px 0; font-size: 13px; gap: 8px; }
.arrow { width: 6px; height: 6px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: translateY(-2px) rotate(45deg); margin-right: 2px; }
.arrow.up { transform: translateY(2px) rotate(225deg); }
.options { margin-top: 14px; }
.option { padding: 10px 0; border-top: 1px solid #89652f26; }
.heading { font-size: 20px; font-weight: 600; }
.product .guides { margin-top: 12px; padding-block: 0; }
.guide + .guide { border-top: 1px solid var(--line); }
.trigger { min-height: 54px; }
.trigger .arrow { color: var(--blue); }
.steps { padding-bottom: 15px; color: var(--soft); font-size: 14px; line-height: 1.6; }
.guides .step { align-items: flex-start; }
.step + .step { margin-top: 10px; }
.number { width: 22px; line-height: 22px; text-align: center; border-radius: 50%; background: var(--mist); color: var(--blue); font-size: 12px; }
.appearance .pair { min-height: 44px; }
.swatches { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: 15px 0; margin: 12px -5px 2px; }
.sample { display: flex; flex-direction: column; align-items: center; gap: 7px; font-size: 12px; color: var(--soft); cursor: pointer; }
.chip { width: 32px; height: 32px; border-radius: 50%; box-shadow: inset 0 0 0 1px #24304122; }
.chip::after { content: ''; display: block; height: 100%; border-radius: inherit; background: radial-gradient(ellipse at 34% 18%,#ffffff55,transparent 52%); }
.selected { color: var(--gold); font-weight: 600; }
.selected .chip { box-shadow: inset 0 0 0 1px #24304122,0 0 0 2px white,0 0 0 4px #c69c5c; }
</style>
