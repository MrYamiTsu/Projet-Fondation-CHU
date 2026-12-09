<template>
  <Header />
  <router-view v-slot="{ Component, route }">
    <Transition name="page-fade" mode="out-in">
      <div :key="route.path">
        <component :is="Component" />
      </div>
    </Transition>
  </router-view>
  <ToastNotification />
</template>

<script setup>
import Header from './components/Header.vue'
import ToastNotification from './components/ToastNotification.vue'
</script>
