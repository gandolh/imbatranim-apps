export type BookmarkLink = {
  id: number;
  groupId: number;
  title: string;
  url: string;
  icon: string | null;
  position: number;
};

export type BookmarkGroup = {
  id: number;
  name: string;
  icon: string | null;
  parentId: number | null;
  position: number;
  links: BookmarkLink[];
};

export type CreateGroupInput = { name: string; parentId?: number | null };
export type UpdateGroupInput = { name?: string; parentId?: number | null };
export type CreateLinkInput = { groupId: number; title: string; url: string };
export type UpdateLinkInput = { title?: string; url?: string; groupId?: number };
