<template>
  <view
    v-if="fleetBusy || fleetError || status?.error || status?.busy || empty"
    class="notice"
    @click="again"
    >{{ fleetError || status?.error || (fleetBusy || status?.busy ? '加载中…' : empty)
    }}<text v-if="fleetError || status?.error" class="blue">　重试</text></view
  >
</template>
<script setup lang="ts">
import { useApptslStore } from '../services/store'
const { fleetBusy, fleetError, retry } = useApptslStore()
const props = defineProps<{ status?: { busy: boolean; error: string }; empty?: string }>()
const emit = defineEmits(['retry'])
function again() {
  if (fleetError.value) retry()
  else if (props.status?.error) emit('retry')
}
</script>
