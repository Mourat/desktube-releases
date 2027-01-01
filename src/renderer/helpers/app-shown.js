import { ref } from 'vue'

/** `document.hidden` stays false in a hidden tab, so src/main/tabs.js tells it */
export const isAppShown = ref(true)
window.addEventListener('tab-shown', ({ detail }) => { isAppShown.value = detail })
