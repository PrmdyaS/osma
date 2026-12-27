declare module "cloudflare:workers" {
  export const env: {
    BETTER_AUTH_SECRET: string;
    DB: import("./server/db").Database;
    SETUP_TOKEN: string;
  };
}
