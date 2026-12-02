import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

// Show the backend error message when there is one
api.interceptors.response.use(
  (res) => res,
  (err) => {
    err.message = err.response?.data?.message || err.message;
    return Promise.reject(err);
  }
);

const get = (url, params) => api.get(url, { params }).then((r) => r.data);
const post = (url, body) => api.post(url, body).then((r) => r.data);
const put = (url, body) => api.put(url, body).then((r) => r.data);

export const statsApi = {
  overview: () => get("/stats/overview"),
  categories: () => get("/stats/categories"),
  lowStock: (limit = 5) => get("/stats/low-stock", { limit }),
  monthlyOrders: (year) => get("/stats/monthly-orders", year ? { year } : undefined),
  suppliers: () => get("/stats/suppliers"),
  inventoryValue: () => get("/stats/inventory-value"),
};

export const productsApi = {
  list: (params) => get("/products", params),
  get: (id) => get(`/products/${id}`),
  create: (data) => post("/products", data),
  update: (id, data) => put(`/products/${id}`, data),
  remove: (id) => api.delete(`/products/${id}`).then((r) => r.data),
  addMovement: (id, data) => post(`/products/${id}/movements`, data),
};

export const categoriesApi = {
  list: () => get("/categories"),
  create: (data) => post("/categories", data),
  update: (id, data) => put(`/categories/${id}`, data),
};

export const suppliersApi = {
  list: () => get("/suppliers"),
  create: (data) => post("/suppliers", data),
  update: (id, data) => put(`/suppliers/${id}`, data),
  remove: (id) => api.delete(`/suppliers/${id}`).then((r) => r.data),
  orders: (id) => get(`/suppliers/${id}/orders`),
};
export const ordersApi = {
  list: (params) => get("/orders", params),
  get: (id) => get(`/orders/${id}`),
  create: (data) => post("/orders", data),
  update: (id, data) => put(`/orders/${id}`, data),
};

export const movementsApi = { list: (params) => get("/movements", params) };