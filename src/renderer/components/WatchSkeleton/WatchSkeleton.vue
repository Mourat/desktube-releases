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
      <span class="shimmer picture" />
      <div class="lines">
        <span class="shimmer line" />
        <span class="shimmer line short" />
        <span class="shimmer line shorter" />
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
      class="shimmer title"
    />
    <div class="row channel">
      <span class="shimmer round avatar" />
      <div class="lines name">
        <span class="shimmer line" />
        <span class="shimmer line short" />
      </div>
      <span class="shimmer pill" />
      <span class="space" />
      <span class="shimmer pill" />
      <span class="shimmer pill" />
      <span class="shimmer pill" />
    </div>
    <div class="box">
      <p class="views">
        {{ views }}
      </p>
      <div class="lines">
        <span class="shimmer line" />
        <span class="shimmer line short" />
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
