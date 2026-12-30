export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  } & T;
  if (!response.ok) {
    throw new ApiError(data.error || "Request failed.", response.status, data.code);
  }
  return data;
}

export type User = {
  id: string;
  email: string;
  name: string;
};

export type Team = {
  id: string;
  name: string;
  sport: string;
  customSport: string | null;
  sportName: string;
  ageGroup: string;
  season: string;
  ownerId: string;
  plan: string;
  role: string;
  labels: {
    match: string;
    practice: string;
    matchPlural: string;
    practicePlural: string;
  };
};

export type Player = {
  id: string;
  teamId: string;
  name: string;
  jerseyNumber: string | null;
  position: string | null;
  notes: string | null;
  userId: string | null;
};

export type Member = {
  id: string;
  userId: string;
  role: string;
  status: string;
  name: string;
  email: string;
};
