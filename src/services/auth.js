import axios from "axios";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_BASE_URL;
const USER_ID_STORAGE_KEY = "researchhub-user-id";

if (!BASE_URL) {
  throw new Error(
    "Set VITE_API_BASE_URL or VITE_BASE_URL in the Vite environment file."
  );
}

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const requestUrl = request?.url ?? "";
    const isLoginRequest = requestUrl.includes("/auth/login");
    const isRefreshRequest = requestUrl.includes("/auth/refresh");

    if (error.response?.status !== 401 || isLoginRequest || isRefreshRequest) {
      if (error.response?.status === 401 && !isLoginRequest && !isRefreshRequest) {
        window.dispatchEvent(new Event("auth:unauthorized"));
      }
      return Promise.reject(error);
    }

    if (!request || request._retry) {
      window.dispatchEvent(new Event("auth:unauthorized"));
      return Promise.reject(error);
    }

    request._retry = true;
    try {
      if (!refreshPromise) {
        refreshPromise = api
          .post("/auth/refresh")
          .finally(() => {
            refreshPromise = null;
          });
      }
      await refreshPromise;
      return api.request(request);
    } catch (refreshError) {
      window.dispatchEvent(new Event("auth:unauthorized"));
      return Promise.reject(refreshError);
    }
  }
);

export default api;

export function getStoredUserId() {
  try {
    return sessionStorage.getItem(USER_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveUserId(userId) {
  sessionStorage.setItem(USER_ID_STORAGE_KEY, userId);
}

export function clearUserId() {
  try {
    sessionStorage.removeItem(USER_ID_STORAGE_KEY);
  } catch {
    console.warn("Could not clear the saved user ID from browser storage.");
  }
}

export async function signUpUser(userData) {
  const response = await api.post("/users/signup", userData);
  return response.data;
}

export async function saveResearchStep(userId, researchData) {
  const response = await api.patch(
    `/users/onboarding/research/${userId}`,
    researchData
  );
  return response.data;
}

export async function saveAcademicStep(userId, academicData) {
  const response = await api.patch(
    `/users/onboarding/academic/${userId}`,
    academicData
  );
  return response.data;
}

export async function loginUser(credentials) {
  const response = await api.post("/auth/login", credentials);
  return response.data;
}

export async function logoutUser() {
  const response = await api.post("/auth/logout");
  return response.data;
}

export async function fetchData() {
  const response = await api.get("/posts");
  return response.data;
}

export async function fetchProfile(userId) {
  const response = await api.get(`/users/profile/${userId}`);
  return response.data;
}

export async function updateProfile(updatedData) {
  const response = await api.patch("/users/update-profile", updatedData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
}

export async function fetchAllUsers() {
  const response = await api.get("/users/fetch-all");
  return response.data;
}