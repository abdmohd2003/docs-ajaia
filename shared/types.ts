export type User = { id: string; name: string; email: string };
export type Content = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string }[];
  content?: Content[];
};
export type DocumentSummary = {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  updatedAt: string;
  version: number;
  preview: string;
};
export type Document = DocumentSummary & { content: Content };
export const MAX_IMPORT_BYTES = 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
