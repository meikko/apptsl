<template>
  <view v-if="!detail" class="pair">
    <view class="grow">
      <view class="route">
        <view class="stop"><text>{{ clock(session.startTs) }}</text><text class="level">{{ num(session.startBattery, '%') }}</text></view>
        <view class="stop"><text>{{ clock(session.endTs) }}</text><text class="level">{{ num(session.endBattery, '%') }}</text>
          <text v-if="later" class="later">{{ later }}</text>
        </view>
      </view>
      <view class="secondary">{{ calendarLabel(session.startTs) }} · {{ duration(minutes(session)) }}</view>
    </view>
    <view class="right">
      <view class="amount">{{ num(session.energyAddedKwh, '', 1) }}<text v-if="session.energyAddedKwh != null" class="unit">kWh</text></view>
      <view class="secondary">{{ chargeName(session.chargeType) || '—' }}</view>
    </view>
  </view>
  <view v-else>
    <view class="pair">
      <text class="calendar">{{ calendarLabel(session.startTs) }}</text>
      <text class="quiet">{{ duration(minutes(session)) }}</text>
    </view>
    <view class="row clocks">
      <text>{{ clock(session.startTs) }}</text>
      <text class="arrow">→</text>
      <text v-if="later" class="later">{{ later }}</text>
      <text>{{ clock(session.endTs) }}</text>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import type { Charge } from '../../../services/types'
import { chargeName, num, calendarLabel, clock, duration, endDayLabel, minutes } from '../../../utils/format'
const props = defineProps<{ session: Charge; detail?: boolean }>()
const later = computed(() => endDayLabel(props.session.startTs, props.session.endTs))
</script>
<style scoped>
.calendar { font-weight: 600; color: #7e5e2d; }
.route { position: relative; padding-left: 18px; }
.stop { position: relative; display: flex; align-items: center; flex-wrap: wrap; gap: 2px 10px; line-height: 23px; font-size: 16px; font-weight: 500; }
.stop + .stop { margin-top: 7px; }
.stop::before { content: ''; position: absolute; top: 7px; left: -18px; width: 6px; height: 6px; border-radius: 50%; border: 2px solid #4877ab; }
.stop + .stop::before { background: #b28e55; border-color: #b28e55; }
.stop:first-child::after { content: ''; position: absolute; left: -14px; top: 19px; bottom: -12px; width: 2px; background: #cbd8e6; }
.level { color: #505c6c; font-weight: 400; font-size: 14px; }
.amount { color: #78572a; }
.secondary { margin-top: 9px; }
.clocks { font-size: 20px; font-weight: 600; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 8px; }
.arrow { font-weight: 400; color: #9a6c1b; }
@media (max-width: 365px) { .stop { font-size: 15px; gap: 2px 7px; } }
.later { white-space: nowrap; color: #795623; font-size: 12px; padding: 2px 6px; border-radius: 6px; background: #f7efdf; }
</style>
