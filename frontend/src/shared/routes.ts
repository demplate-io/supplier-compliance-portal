// Every in-app URL. The routes themselves are in app/App.tsx.

export const paths = {
  login: "/login",
  open: "/",
  progress: "/progress",
  resolved: "/resolved",
  catalogue: "/catalogue",
} as const;

/** A queue (`paths.open`, `paths.progress`) with this toy selected. */
export const toyAt = (path: string, toyId: string) => `${path}?toy=${encodeURIComponent(toyId)}`;

export const toyInCatalogue = (toyId: string) => `${paths.catalogue}/${encodeURIComponent(toyId)}`;
