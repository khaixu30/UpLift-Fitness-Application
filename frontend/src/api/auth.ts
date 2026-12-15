import { apiRequest } from './client';
import type { User } from '../types/Schema';

export interface AuthResponse {
  token: string;
  user: User;
}

export const login = (body: { email: string; password: string }) =>
  apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const register = (body: { name: string; email: string; password: string }) =>
  apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const getMe = () => apiRequest<User>('/auth/me');
