import type { User, LoginRequest, RegisterRequest, AuthTokens } from '@/types';
import { mockUser } from '@/data/mockData';
import { api } from './api';

const USE_MOCK = !import.meta.env.VITE_API_BASE_URL;

const delay = (ms = 600) => new Promise(resolve => setTimeout(resolve, ms));

// ─── Auth Service ─────────────────────────────────────────────────────────────

export const authService = {
  async login(data: LoginRequest): Promise<{ user: User; token: string }> {
    if (USE_MOCK) {
      await delay(800);
      if (data.email === 'aryan@example.com' && data.password === 'password123') {
        const token = 'mock-jwt-token-' + Date.now();
        return { user: mockUser, token };
      }
      throw new Error('Invalid email or password');
    }
    const json = await api.post<{ user: User; tokens: AuthTokens }>('/auth/login', data);
    return { user: json.user, token: json.tokens.accessToken };
  },

  async register(data: RegisterRequest): Promise<{ user: User; token: string }> {
    if (USE_MOCK) {
      await delay(1000);
      const newUser: User = {
        ...mockUser,
        id: 'user-' + Date.now(),
        name: data.name,
        email: data.email,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const token = 'mock-jwt-token-' + Date.now();
      return { user: newUser, token };
    }
    const json = await api.post<{ user: User; tokens: AuthTokens }>('/auth/register', data);
    return { user: json.user, token: json.tokens.accessToken };
  },

  async logout(): Promise<void> {
    if (USE_MOCK) {
      await delay(200);
      return;
    }
    // Logging out locally must always work, even if the server call fails.
    await api.post('/auth/logout').catch(() => undefined);
  },

  async getMe(): Promise<User> {
    if (USE_MOCK) {
      await delay(300);
      return mockUser;
    }
    return api.get<User>('/auth/me');
  },
};
