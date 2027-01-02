import shaka from 'shaka-player'
import { watch } from 'vue'

import i18n from '../../../i18n/index'
import { PlayerIcons } from '../../../../constants'

export class AmbientLightToggle extends shaka.ui.Element {
  /**
   * @param {import('vue').Ref<boolean>} isOn
   * @param {() => void} toggle
   * @param {HTMLElement} parent
   * @param {shaka.ui.Controls} controls
   */
  constructor(isOn, toggle, parent, controls) {
    super(parent, controls)

    /** @private */
    this.button_ = document.createElement('button')
    this.button_.role = 'switch'
    // eslint-disable-next-line no-new
    new shaka.ui.Icon(this.button_, PlayerIcons.AMBIENT_LIGHT)

    const label = document.createElement('label')
    label.classList.add('shaka-overflow-button-label', 'shaka-simple-overflow-button-label-inline')
    /** @private */
    this.nameSpan_ = document.createElement('span')
    const knob = document.createElement('span')
    knob.classList.add('menuSwitch')
    label.append(this.nameSpan_, knob)
    this.button_.appendChild(label)
    this.parent.appendChild(this.button_)

    this.eventManager.listen(this.button_, 'click', toggle)

    /** @private */
    this.stopWatching_ = watch(isOn, (value) => { this.button_.ariaChecked = String(value) }, { immediate: true })

    this.updateLocalizedStrings()
  }

  /** @override */
  release() {
    this.stopWatching_()
    super.release()
  }

  /** @override */
  updateLocalizedStrings() {
    const label = i18n.global.t('App.Ambient mode')
    this.nameSpan_.textContent = label
    this.button_.ariaLabel = label
  }

  /** @override */
  checkAvailability() {
    this.button_.classList.toggle('shaka-hidden', this.isSubMenuOpened)
  }
}
