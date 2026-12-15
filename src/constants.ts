export const API_URL: string = import.meta.env.VITE_API_URL ?? "/api/v1";

export const API_APP_URL = API_URL + "/bingo";

export const API_URL_BINGO_BALLS_LIST = API_APP_URL + "/balls-list/";
export const API_URL_BINGO_CARDS_LIST = API_APP_URL + "/cards-list/";

// Indirizzo dell'admin del backend: in produzione si imposta con VITE_ADMIN_URL (es. https://api.miodominio.it/admin/)
export const ADMIN_URL: string = import.meta.env.VITE_ADMIN_URL ?? "http://localhost:8000/admin/";
