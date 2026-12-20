import { defineCollection, reference, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { LEVELS } from './lib/levels';

const missions = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/missions' }),
  schema: z.object({
    name: z.string(),
    label: z.string(),
    status: z.string(),
    valueUsd: z.string().optional(),
    composition: z.array(z.string()).optional(),
    crew: z.number().int().optional(),
    image: z.string(),
    imageAlt: z.string(),
    /** A 3D model for the mission page (spin axis = glTF Y) and its rendered still; the photo is used elsewhere. */
    model: z.object({ src: z.string(), still: z.string(), alt: z.string() }).optional(),
    order: z.number(),
    summary: z.string(),
    timeline: z.array(z.object({ id: z.string(), date: z.string(), title: z.string(), text: z.string() })),
  }),
});

const archive = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/archive' }),
  schema: z.object({
    title: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    author: z.object({ name: z.string(), role: z.string() }),
    clearance: z.enum(LEVELS),
    mission: reference('missions').optional(),
    event: z.string().optional(),
    type: z.string(), // free text: memo, incident report, mission log, transcript, email…
    summary: z.string().optional(),
  }),
});

export const collections = { missions, archive };
