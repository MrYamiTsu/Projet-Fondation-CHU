<template>
  <Header />
  <router-view v-slot="{ Component }">
    <Transition name="page-fade" mode="out-in">
      <component :is="Component" />
    </Transition>
  </router-view>
  <ToastNotification />
</template>

<script setup>
import Header from './components/Header.vue'
import ToastNotification from './components/ToastNotification.vue'
</script>
