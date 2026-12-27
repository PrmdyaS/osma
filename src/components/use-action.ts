import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

/** Runs a server call, then reloads page data. Returns whether it worked. */
export const useAction = () => {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    setPending(true);
    setError("");
    try {
      await action();
      await router.invalidate();
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Something went wrong. Try again."
      );
      return false;
    } finally {
      setPending(false);
    }
  };

  return { run, pending, error };
};

export const formValues = (
  event: React.FormEvent<HTMLFormElement>
): Record<string, string> => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<
    string,
    string
  >;
};
