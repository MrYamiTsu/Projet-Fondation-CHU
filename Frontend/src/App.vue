<template>
  <div class="flex min-h-screen flex-col">
    <Header />
    <div class="flex-1">
      <router-view v-slot="{ Component, route }">
        <Transition name="page-fade" mode="out-in">
          <div :key="route.path">
            <component :is="Component" />
          </div>
        </Transition>
      </router-view>
    </div>
    <Footer />
  </div>
  <ToastNotification />
  <ForcePasswordChangeModal />
</template>

<script setup>
import Header from './components/Header.vue'
import Footer from './components/Footer.vue'
import ToastNotification from './components/ToastNotification.vue'
import ForcePasswordChangeModal from './components/ForcePasswordChangeModal.vue'
</script>
