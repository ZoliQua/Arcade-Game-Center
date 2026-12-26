declare module '*.module.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '*.css';

/** Word guess loads its word lists as raw text (`import('…/answers.txt?raw')`). */
declare module '*?raw' {
  const text: string;
  export default text;
}

interface ImportMetaEnv {
  readonly BASE_URL: string;
  readonly VITE_ARCADE_API_BASE?: string;
  readonly VITE_ARCADE_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
