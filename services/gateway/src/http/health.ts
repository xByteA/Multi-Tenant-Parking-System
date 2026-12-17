import type { Request, Response } from "express";
export interface HealthReader {
  allServing(): Promise<boolean>;
}

export function createHealthHandler(client: HealthReader): {
  live(request: Request, response: Response): void;
  ready(request: Request, response: Response): Promise<void>;
} {
  return {
    live: (_request: Request, response: Response): void => {
      response.status(200).json({ status: "ok" });
    },
    ready: async (_request: Request, response: Response): Promise<void> => {
      const ready = await client.allServing();
      if (!ready) {
        response.status(503).json({
          error: {
            code: "DEPENDENCY_UNAVAILABLE",
            message: "One or more dependencies are unavailable",
          },
        });
        return;
      }
      response.status(200).json({ status: "ready" });
    },
  };
}
