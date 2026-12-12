import { defineBoot } from '#q-app';
import { useSettingsStore } from '@/stores/settings.store';

// Apply the saved theme before the first render so there is no light/dark flash.
export default defineBoot(() => {
  useSettingsStore().applyTheme();
});
