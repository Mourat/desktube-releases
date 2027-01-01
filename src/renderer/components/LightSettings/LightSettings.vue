<template>
  <FtToggleSwitch
    :label="isMusic ? t('App.Music light') : t('App.Ambient light')"
    :compact="true"
    :default-value="isOn"
    @change="save('On', $event)"
  />
  <FtSlider
    v-if="isOn"
    :label="isMusic ? t('App.Music light strength') : t('App.Ambient light strength')"
    :default-value="power"
    :min-value="5"
    :max-value="100"
    :step="5"
    value-extension="%"
    @input="save('', Number($event.target.value))"
  />
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import FtSlider from '../FtSlider/FtSlider.vue'
import FtToggleSwitch from '../FtToggleSwitch/FtToggleSwitch.vue'

import store from '../../store/index'

const { isMusic } = defineProps({
  /** The light in the large player of the music, else the one around a video */
  isMusic: {
    type: Boolean,
    default: false
  }
})

const { t } = useI18n()

const name = isMusic ? 'MusicLight' : 'AmbientLight'
const isOn = computed(() => store.getters[`get${name}On`])
const power = computed(() => store.getters[`get${name}`])

/** @param {'' | 'On'} part @param {number | boolean} value */
function save(part, value) {
  store.dispatch(`update${name}${part}`, value)
}
</script>
