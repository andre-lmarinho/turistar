type ResetPasswordParams = {
  code: string | null;
  error: string | null;
};

export function readResetPasswordParams(
  searchParams: URLSearchParams,
  hashParams: URLSearchParams
): ResetPasswordParams {
  const read = (key: string) => searchParams.get(key) ?? hashParams.get(key);
  const error = read("error_description") ?? read("error_code") ?? read("error");
  return {
    code: read("code"),
    error,
  };
}
