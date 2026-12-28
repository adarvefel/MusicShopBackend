import { z } from 'zod';

export const albumCoversSchema = z.object({
  albums: z
    .array(z.object({ title: z.string().trim().min(1).max(200), artist: z.string().trim().min(1).max(200) }))
    .min(1)
    .max(30),
});
