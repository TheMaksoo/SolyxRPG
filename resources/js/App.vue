<script setup>
import PasswordConfirmation from './components/PasswordConfirmation.vue';
import CookieConsent from './components/CookieConsent.vue';
</script>

<template>
  <div id="app-root" v-twemoji>
    <router-view />
    <CookieConsent />
    <PasswordConfirmation />
  </div>
</template>
