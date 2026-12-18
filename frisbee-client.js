const endpoint = import.meta.env.VITE_STATIC_ONLY === "true" ? "" : import.meta.env.VITE_FRISBEE_API;
export const isCloudConfigured = Boolean(endpoint);
const adminKey = "dlut-frisbee.admin";
const guestKey = "dlut-frisbee.guest";

export const getCurrentUser = async () => sessionStorage.getItem(adminKey) ? { admin: true } : null;

export const ensureAnonymousSession = async () => {
  if (!localStorage.getItem(guestKey)) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    localStorage.setItem(guestKey, Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""));
  }
  return localStorage.getItem(guestKey);
};

export const callMemberApi = async (action, payload = {}) => {
  if (!endpoint) throw new Error("当前为静态展示模式。");
  const session = location.pathname.endsWith("/admin.html") ? sessionStorage.getItem(adminKey) : null;
  const visitor = await ensureAnonymousSession();
  let result;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload, session, visitor }),
      signal: AbortSignal.timeout(["listMembers", "listPhotos"].includes(action) ? 6000 : 30000),
    });
    result = await response.json();
  } catch {
    throw new Error("连接飞盘队服务失败，请检查网络后重试。");
  }
  if (!result?.ok) {
    if (session && result?.error?.code === "FORBIDDEN") sessionStorage.removeItem(adminKey);
    throw Object.assign(new Error(result?.error?.message || "请求失败，请稍后重试。"), {
      code: result?.error?.code,
    });
  }
  return result.data;
};

export const signInAdmin = async (username, password) => {
  const { token } = await callMemberApi("login", { username, password });
  sessionStorage.setItem(adminKey, token);
};

export const signOut = async () => {
  try {
    if (sessionStorage.getItem(adminKey)) await callMemberApi("logout");
  } finally {
    sessionStorage.removeItem(adminKey);
  }
};
