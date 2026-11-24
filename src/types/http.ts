export type CursorQuery = { cursor?: string; limit?: number };
export type CursorPage<T> = { items: T[]; nextCursor: string | null };
export type ResponseEnvelope<T> = { data: T; meta?: { nextCursor?: string | null; hint?: string } };
