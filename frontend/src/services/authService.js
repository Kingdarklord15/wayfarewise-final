import api from "./api";

const data = (res) => res.data;

export const authService = {
  login: (payload) => api.post("/auth/login", payload).then(data),
  signup: (payload) => api.post("/auth/signup", payload).then(data),
  dashboard: () => api.get("/user/dashboard").then(data),
  favorite: (destination) => api.post("/user/favorite", { destination }).then(data),
  unfavorite: (destination) => api.delete(`/user/favorite/${encodeURIComponent(destination)}`).then(data),
  saveTrip: (trip) => api.post("/user/trips", trip).then(data),
  deleteTrip: (id) => api.delete(`/user/trips/${id}`).then(data)
};
