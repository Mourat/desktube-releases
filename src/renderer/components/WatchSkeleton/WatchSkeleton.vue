<template>
  <!-- As high as the page that follows, so that nothing jumps -->
  <div
    v-if="isList"
    class="list"
    aria-hidden="true"
  >
    <div
      v-for="i in 8"
      :key="i"
      class="row"
    >
      <span class="grey picture" />
      <div class="lines">
        <span class="grey line" />
        <span class="grey line short" />
        <span class="grey line shorter" />
      </div>
    </div>
  </div>
  <div
    v-else
    class="information"
    aria-busy="true"
  >
    <h1
      v-if="title"
      class="title"
      dir="auto"
    >
      {{ title }}
    </h1>
    <span
      v-else
      class="grey title"
    />
    <div class="row channel">
      <span class="grey round avatar" />
      <div class="lines name">
        <span class="grey line" />
        <span class="grey line short" />
      </div>
      <span class="grey pill" />
      <span class="space" />
      <span class="grey pill" />
      <span class="grey pill" />
      <span class="grey pill" />
    </div>
    <div class="box">
      <p class="views">
        {{ views }}
      </p>
      <div class="lines">
        <span class="grey line" />
        <span class="grey line short" />
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    default: ''
  },
  views: {
    type: String,
    default: ''
  },
  /** The next videos in place of the information */
  isList: {
    type: Boolean,
    default: false
  }
})
</script>

<style scoped src="./WatchSkeleton.css" />
