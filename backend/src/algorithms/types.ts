export type Goal = 'strength' | 'hypertrophy' | 'fat_loss' | 'endurance' | 'mobility' | 'general_fitness';

export type Exercise = {
    id: number;
    name: string;
    muscle_group: string;
    pattern: string;
    minutes: number;
} & Record<`${Goal}_value`, number>;

export type Item = { pattern: string; minutes: number; value: number};