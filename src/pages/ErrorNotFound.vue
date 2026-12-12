<template>
  <q-page class="column flex-center text-center q-pa-md">
    <div class="text-h4 text-weight-bold">Page not found</div>
    <p class="sk-muted q-mt-sm">The page you asked for doesn't exist in SplitKaro.</p>
    <q-btn
      class="q-mt-lg sk-touch"
      color="primary"
      unelevated
      no-caps
      to="/"
      label="Go to Dashboard"
    />
  </q-page>
</template>

<style scoped>
.sk-muted {
  color: var(--sk-text-muted);
}
</style>
