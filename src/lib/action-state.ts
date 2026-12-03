export type ActionState =
  | {
      ok?: boolean;
      error?: string;
      message?: string;
      id?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    }
  | undefined;

export type ServiceLineInput = {
  serviceId: string;
  price: number;
  status: "active" | "completed" | "paused";
  expiresOn: string | null;
};
