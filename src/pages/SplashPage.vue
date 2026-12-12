<template>
  <q-page class="column flex-center text-center q-pa-xl">
    <div class="text-h4 text-weight-bold">SplitKaro</div>

    <template v-if="app.status !== 'failed'">
      <q-spinner-dots size="40px" color="primary" class="q-mt-lg" aria-label="Loading" />
      <div class="sk-muted q-mt-md">Opening your local data…</div>
    </template>

    <template v-else>
      <q-icon
        name="error_outline"
        size="48px"
        color="negative"
        class="q-mt-lg"
        aria-hidden="true"
      />
      <p role="alert" class="sk-muted q-mt-md">{{ app.message }}</p>
      <q-btn
        class="q-mt-md sk-touch"
        color="primary"
        unelevated
        no-caps
        label="Try again"
        @click="retry"
      />
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAppStore } from '@/stores/app.store';

const app = useAppStore();
const route = useRoute();
const router = useRouter();

function nextDestination(): string {
  const next = route.query.next;
  return typeof next === 'string' && next.startsWith('/') ? next : '/';
}

async function start(): Promise<void> {
  await app.start();
  if (app.status === 'ready') {
    await router.replace(nextDestination());
  }
}

function retry() {
  void start();
}

onMounted(() => {
  void start();
});
</script>

<style scoped>
.sk-muted {
  color: var(--sk-text-muted);
  max-width: 320px;
}
</style>
