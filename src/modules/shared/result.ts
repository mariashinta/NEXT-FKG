export type Issue = {
  field?: string;
  row?: number;
  message: string;
};

export type ApiError = {
  code: string;
  message: string;
  issues?: Issue[];
};

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export function success<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function failure<T>(code: string, message: string): Result<T> {
  return { ok: false, error: { code, message } };
}
