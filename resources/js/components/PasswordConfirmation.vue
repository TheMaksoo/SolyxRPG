<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import api from '../api/client';

const dialog = ref(null);
const password = ref('');
const busy = ref(false);
const error = ref('');
const show = () => {
  if (!dialog.value.open) dialog.value.showModal();
};
onMounted(() => {
  window.addEventListener('solyx:confirm-password', show);
});
onUnmounted(() => window.removeEventListener('solyx:confirm-password', show));

async function confirm() {
  if (busy.value) return;
  busy.value = true;
  try {
    await api.post('/auth/confirm-password', { password: password.value });
    // Never replay a payment, deletion or other mutation automatically.
    dialog.value.close();
    window.location.replace(location.pathname + location.hash);
  } catch (e) {
    error.value = e.response?.data?.message || 'Please try again.';
  } finally {
    busy.value = false;
    password.value = '';
  }
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="confirm-title" @close="password = ''; error = ''">
    <form @submit.prevent="confirm">
      <h2 id="confirm-title">Confirm your password</h2>
      <p>After confirming, repeat the action. Sensitive controls stay unlocked for 15 minutes.</p>
      <label>Password <input v-model="password" type="password" autocomplete="current-password" required autofocus /></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="button" :disabled="busy" @click="dialog.close()">Cancel</button>
      <button type="submit" :disabled="busy">Confirm</button>
    </form>
  </dialog>
</template>

<style scoped>
dialog { margin:auto; width:min(92vw,26rem); padding:1.4rem; background:#151518; color:white; border:1px solid #535357; border-radius:14px }
dialog::backdrop { background:#000a }
p { margin:1rem 0; line-height:1.5 }
input { display:block; width:100%; margin:.5rem 0 1rem; padding:.8rem; background:#222; color:white; border:1px solid #777 }
button { padding:.8rem 1.2rem; background:#353537; color:white; border-radius:8px; margin-right:.5rem }
button[type=submit] { background:#ab3020 }
</style>
