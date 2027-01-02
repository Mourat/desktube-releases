<template>
  <div
    ref="root"
    class="voiceOver"
    :class="{ short: isShort }"
    @keydown.esc="isOpen = false"
  >
    <button
      v-if="!isShort"
      class="tonalButton"
      type="button"
      :title="$t('App.Voice-over')"
      :aria-label="$t('App.Voice-over')"
      :aria-expanded="isOpen"
      :aria-pressed="mode !== 'off'"
      @click="isOpen = !isOpen"
    >
      <FontAwesomeIcon
        class="icon"
        :icon="['fas', 'yt-translate']"
      />
      {{ mode === 'off' ? $t('App.Voice-over') : getLanguageName(to, locale) }}
    </button>
    <div
      v-if="isOpen"
      class="menu"
      tabindex="-1"
    >
      <p
        class="status"
        role="status"
      >
        {{ status }}
      </p>
      <VoiceOverSettings
        v-model="mode"
        :from="from"
        :to="to"
        @update:from="setSpoken"
        @update:to="setLanguage"
      />
    </div>
  </div>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import store from '../../store/index'

import VoiceOverSettings from '../VoiceOverSettings/VoiceOverSettings.vue'

import { useVoiceOver } from '../../helpers/player/voice-over'
import { getLanguageName, getOtherVoice, getVoiceLanguage, LIVE_VOICE } from '../../helpers/player/voice-languages'
import { usePopup } from '../../helpers/popup'

const props = defineProps({
  videoId: {
    type: String,
    required: true
  },
  duration: {
    type: Number,
    required: true
  },
  title: {
    type: String,
    required: true
  },
  /** Null without the sound that Yandex needs for a new translation @type {import('vue').PropType<import('../../views/Watch/Watch').SabrData | null>} */
  sabrData: {
    type: Object,
    default: null
  },
  /** A short has no button here: the menu of the player opens the voice-over */
  isShort: {
    type: Boolean,
    default: false
  },
  /** @type {import('vue').PropType<() => HTMLVideoElement | undefined>} */
  getVideo: {
    type: Function,
    required: true
  }
})

const { locale, t } = useI18n()
const root = useTemplateRef('root')
const isOpen = usePopup(root)

defineExpose({ open: () => { isOpen.value = true } })

const { state, start, stop } = useVoiceOver(() => props.getVideo(), () => props.title, () => props.sabrData)

/**
 * Only for this video: many videos are in Russian already, so the user turns it on for each one
 * @type {import('vue').Ref<'off' | 'yandex' | 'live'>}
 */
const mode = ref('off')
/** Of the video, empty when Yandex has to find it out. Also only for this video */
const from = ref('')
/** Of the voice */
const to = ref('')

/** @param {string} language */
function setSpoken(language) {
  from.value = language
  if (to.value !== language) { return }
  // Only for this video: the next ones are translated into the usual language again
  to.value = getOtherVoice(language)
  if (mode.value === 'live' && to.value !== LIVE_VOICE) { mode.value = 'yandex' }
}

/** The next videos get this language too @param {string} language */
function setLanguage(language) {
  to.value = language
  if (from.value === language) { from.value = '' }
  if (mode.value === 'live' && language !== LIVE_VOICE) { mode.value = 'yandex' }
  store.dispatch('updateVoiceOverLanguage', language)
}

watch(() => props.videoId, async (videoId) => {
  mode.value = 'off'
  from.value = ''
  to.value = getVoiceLanguage(store.getters.getVoiceOverLanguage, locale.value)
  // The person asked for this translation and has not heard it yet
  const ordered = await window.ftElectron.getTranslationOrder(videoId)
  if (ordered && videoId === props.videoId && mode.value === 'off') {
    mode.value = ordered.mode
    from.value = ordered.from ?? ''
    to.value = ordered.to
  }
}, { immediate: true })
watch([mode, from, to], ([mode, from, to], [oldMode]) => {
  if (mode !== 'off' || oldMode !== 'off') { start({ videoId: props.videoId, duration: props.duration, from, to }, mode) }
})
onBeforeUnmount(stop)

const status = computed(() => {
  switch (state.status) {
    case 'loading':
      return t('App.Voice-over loading')
    case 'waiting':
      return t('App.Voice-over waiting')
    case 'failed':
      return t('App.Translation failed')
    case 'noSound':
      return t('App.Voice-over no sound', { refusal: state.refusal })
    case 'silent':
      return t('App.Voice-over no answer', { refusal: state.refusal && ` (${state.refusal})` })
    case 'same':
      return t('App.Voice-over same language')
    case 'unavailable':
      return t('App.Voice-over unavailable')
    case 'playing':
      if (state.isLive) { return t('App.Voice-over live') }
      if (state.awaitsLive) { return t('App.Voice-over live waiting') }
      if (state.needsAccount && state.isAccountRefused) { return t('App.Voice-over account refused') }
      return state.needsAccount ? t('App.Voice-over needs account') : t('App.Voice-over ordinary')
    default:
      return t('App.Voice-over')
  }
})
</script>

<style scoped src="./VoiceOver.css" />
