import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api, getToken, setToken, type AdminUser } from "../api";

export function useAdminSession() {
  const route = useRoute();
  const router = useRouter();
  const user = ref<AdminUser | null>(null);
  const checking = ref(true);

  async function verify() {
    if (!getToken()) {
      user.value = null;
      checking.value = false;
      return;
    }
    try {
      user.value = await api.me();
      if (user.value.role === "support" && !route.path.startsWith("/support")) {
        await router.replace("/support");
      }
    } catch {
      user.value = null;
    } finally {
      checking.value = false;
    }
  }

  function onAuthenticated(nextUser: AdminUser) {
    user.value = nextUser;
    if (nextUser.role === "support") void router.replace("/support");
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      // Clear the local session even when the server is unreachable.
    }
    setToken("");
    user.value = null;
    await router.push("/dashboard");
  }

  onMounted(verify);
  return { user, checking, onAuthenticated, logout };
}
