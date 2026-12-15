import { apiRequest } from './client';
import type { AvailabilitySlot } from '../types/Schema';

export const getAvailability = () => apiRequest<AvailabilitySlot[]>('/availability');

export const addAvailability = (body: {
  day_of_week: number;
  start_time: string;
  end_time: string;
}) =>
  apiRequest<AvailabilitySlot>('/availability', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const deleteAvailability = (id: number) =>
  apiRequest<void>(`/availability/${id}`, { method: 'DELETE' });

export const getBestAvailability = () => apiRequest<AvailabilitySlot[]>('/availability/best');
