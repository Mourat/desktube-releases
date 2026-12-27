<template>
  <div class="menuStart">
    <button
      class="menuButton"
      :aria-label="label"
      :aria-expanded="isOpen"
      :title="label"
      @click="toggleMenu(route.path)"
    >
      <FontAwesomeIcon :icon="['fas', 'navicon']" />
    </button>
    <RouterLink
      v-if="!hideHeaderLogo"
      class="logo"
      dir="ltr"
      :title="logoTitle"
      :to="landingPage"
    />
    <span
      v-if="!hideHeaderLogo && country"
      class="country"
      :title="t('YouDesk.Country of the connection')"
    >
      {{ country }}
    </span>
  </div>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import store from '../../store/index'

import { translateWindowTitle } from '../../helpers/strings'
import { isDrawerOpen, isMenuExpanded, isWatchPath, toggleMenu } from './menu'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const isOpen = computed(() => isDrawerOpen.value || (isMenuExpanded() && !isWatchPath(route.path)))
const label = computed(() => isOpen.value ? t('Compact side navigation') : t('Expand side navigation'))

/** @type {import('vue').ComputedRef<boolean>} */
const hideHeaderLogo = computed(() => store.getters.getHideHeaderLogo)
/** @type {import('vue').ComputedRef<string | undefined>} */
const country = computed(() => store.getters.getAccount.country)
const landingPage = computed(() => '/' + store.getters.getLandingPage)
const logoTitle = computed(() => t('Go to page', {
  page: translateWindowTitle(router.resolve(landingPage.value).meta.title)
}))
</script>

<style scoped src="./MenuButton.css" />
