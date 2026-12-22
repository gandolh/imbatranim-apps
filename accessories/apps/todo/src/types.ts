export type Todo = {
  id: number;
  text: string;
  completed: boolean;
  position: number;
  dueAt: number | null;
  priority: boolean;
  listId: number | null;
  createdAt: string;
  updatedAt: string;
};

export type FiledTodo = Todo & { file: number | null };

export type TodoList = {
  id: number;
  name: string;
  position: number;
};

export type TodoInput = {
  text: string;
  dueAt?: number | null;
  priority?: boolean;
  listId?: number | null;
};

export type TodoPatch = {
  text?: string;
  completed?: boolean;
  priority?: boolean;
  dueAt?: number | null;
  listId?: number | null;
};

export type Filter = "all" | "active" | "completed";

export type SortMode = "manual" | "due" | "created";
