import { z } from 'zod';
import { isoDateTime } from '../utils/datetime';

const todoFieldsSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullish(),
  dueDate: isoDateTime().nullish(),
  hiveId: z.uuid().nullish(),
  completed: z.boolean().optional(),
});

// Schema for creating todos. A client may choose the id so a repeated create
// (an offline retry) stores the todo once.
export const createTodoSchema = todoFieldsSchema.extend({
  id: z.uuid().optional(),
});

// Schema for updating todos
export const updateTodoSchema = todoFieldsSchema.partial();

// Schema for todo response
export const todoResponseSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullish(),
  dueDate: z.iso.datetime().nullish(),
  completed: z.boolean(),
  hiveId: z.uuid().nullish(),
  hiveName: z.string().nullish(),
  apiaryId: z.uuid(),
  createdAt: z.iso.datetime(),
});

export type CreateTodo = z.infer<typeof createTodoSchema>;
export type UpdateTodo = z.infer<typeof updateTodoSchema>;
export type TodoResponse = z.infer<typeof todoResponseSchema>;
