import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type {
  Stop,
  ScheduleResponse,
  Favorite,
  CreateFavoriteInput,
  User,
  LoginResponse,
  StopLinesResponse,
  SearchResult,
  BookletUrl,
  Bulletin,
} from '../types';

// Vite injects import.meta.env at build time
const API_BASE_URL = (import.meta as unknown as { env: { VITE_API_URL?: string } }).env.VITE_API_URL || '/api';

class ApiClient {
  private client: AxiosInstance;
  private accessToken: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: true,
    });

    this.client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      if (this.accessToken) {
        config.headers.Authorization = `Bearer ${this.accessToken}`;
      }
      return config;
    });

    this.client.interceptors.response.use(
      response => response,
      async error => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            await this.refreshToken();
            originalRequest.headers.Authorization = `Bearer ${this.accessToken}`;
            return this.client(originalRequest);
          } catch {
            this.clearAuth();
            window.location.href = '/login';
            return Promise.reject(error);
          }
        }

        return Promise.reject(error);
      }
    );

    // Load token from localStorage on init
    this.loadToken();
  }

  private loadToken(): void {
    const token = localStorage.getItem('accessToken');
    if (token) {
      this.accessToken = token;
    }
  }

  private saveToken(token: string): void {
    this.accessToken = token;
    localStorage.setItem('accessToken', token);
  }

  private clearAuth(): void {
    this.accessToken = null;
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
  }

  setAccessToken(token: string): void {
    this.saveToken(token);
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  async refreshToken(): Promise<void> {
    const response = await this.client.post('/auth/refresh');
    const { accessToken } = response.data;
    this.saveToken(accessToken);
  }

  // Auth
  async register(email: string, password: string, name?: string): Promise<LoginResponse> {
    const response = await this.client.post('/auth/register', { email, password, name });
    const { user, accessToken, expiresIn } = response.data;
    this.saveToken(accessToken);
    localStorage.setItem('user', JSON.stringify(user));
    return { user, accessToken, expiresIn };
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const response = await this.client.post('/auth/login', { email, password });
    const { user, accessToken, expiresIn } = response.data;
    this.saveToken(accessToken);
    localStorage.setItem('user', JSON.stringify(user));
    return { user, accessToken, expiresIn };
  }

  async logout(): Promise<void> {
    await this.client.post('/auth/logout');
    this.clearAuth();
  }

  async getMe(): Promise<User> {
    const response = await this.client.get('/auth/me');
    return response.data.user;
  }

  async updateProfile(data: { name?: string; email?: string }): Promise<User> {
    const response = await this.client.patch('/auth/me', data);
    const user = response.data.user;
    localStorage.setItem('user', JSON.stringify(user));
    return user;
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.client.post('/auth/change-password', { currentPassword, newPassword });
  }

  // Stops
  async searchStops(query: string, limit = 20): Promise<SearchResult> {
    const response = await this.client.get('/stops/search', { params: { q: query, limit } });
    return response.data;
  }

  async getStop(stopId: string): Promise<Stop> {
    const response = await this.client.get(`/stops/${stopId}`);
    return response.data;
  }

  async getStopLines(stopId: string): Promise<StopLinesResponse> {
    const response = await this.client.get(`/stops/${stopId}/lines`);
    return response.data;
  }

  async getStopLineDirections(stopId: string, lineCode: string): Promise<{ directions: Array<{ direction: string; directionName: string; originStopId?: string; destinationStopId?: string }> }> {
    const response = await this.client.get(`/stops/${stopId}/lines/${lineCode}/directions`);
    return response.data;
  }

  // Schedule
  async getSchedule(stopId: string, lineCode: string, direction: string): Promise<ScheduleResponse> {
    const response = await this.client.get(`/schedule/${stopId}/${lineCode}/${direction}`);
    return response.data;
  }

  async getRealTimeWait(stopId: string, lineCode: string, direction: string): Promise<{ waitTime: number | null; timestamp: string }> {
    const response = await this.client.get(`/schedule/${stopId}/${lineCode}/${direction}/realtime`);
    return response.data;
  }

  async getLineRoute(lineCode: string, direction: string): Promise<any> {
    const response = await this.client.get(`/schedule/lines/${lineCode}/route/${direction}`);
    return response.data;
  }

  async getPDFBooklet(lineCode: string): Promise<{ urls: BookletUrl[] }> {
    const response = await this.client.get(`/schedule/lines/${lineCode}/pdf`);
    return response.data;
  }

  // Favorites
  async getFavorites(): Promise<{ favorites: Favorite[] }> {
    const response = await this.client.get('/favorites');
    return response.data;
  }

  async checkFavorite(stopId: string, lineCode: string, direction: string): Promise<{ isFavorite: boolean }> {
    const response = await this.client.get('/favorites/check', { params: { stopId, lineCode, direction } });
    return response.data;
  }

  async createFavorite(data: CreateFavoriteInput): Promise<{ favorite: Favorite }> {
    const response = await this.client.post('/favorites', data);
    return response.data;
  }

  async updateFavorite(id: number, data: { customName?: string; sortOrder?: number }): Promise<{ favorite: Favorite }> {
    const response = await this.client.patch(`/favorites/${id}`, data);
    return response.data;
  }

  async deleteFavorite(id: number): Promise<void> {
    await this.client.delete(`/favorites/${id}`);
  }

  async reorderFavorites(favoriteIds: number[]): Promise<void> {
    await this.client.post('/favorites/reorder', { favoriteIds });
  }

  // Bulletins
  async getBulletins(): Promise<{ bulletins: Bulletin[] }> {
    const response = await this.client.get('/bulletins');
    return response.data;
  }

  async getBulletinsForStopLine(stopId: string, lineCode: string): Promise<{ bulletins: Bulletin[] }> {
    const response = await this.client.get(`/bulletins/stop/${stopId}/line/${lineCode}`);
    return response.data;
  }

  async getBulletinsForFavorites(): Promise<{ bulletins: Bulletin[] }> {
    const response = await this.client.get('/bulletins/favorites');
    return response.data;
  }
}

export const api = new ApiClient();