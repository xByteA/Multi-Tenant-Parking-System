import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { authApi, type LoginInput, type RegisterInput } from "../api/auth";
import { ApiError } from "../api/client";
import type { AuthResponse, User } from "../api/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  login(input: LoginInput): Promise<void>;
  register(input: RegisterInput): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    if (!localStorage.getItem("token")) {
      setState({ user: null, loading: false, error: null });
      return (): void => {
        active = false;
      };
    }

    void authApi.me().then(({ user }): void => {
      if (active) {
        setState({ user, loading: false, error: null });
      }
    }).catch((error: unknown) => {
      if (!active) {
        return;
      }
      if (error instanceof ApiError && error.code === "UNAUTHORIZED") {
        localStorage.removeItem("token");
      }
      setState({
        user: null,
        loading: false,
        error: error instanceof ApiError && error.code === "UNAUTHORIZED"
          ? null
          : error instanceof Error
            ? error.message
            : "Authentication failed",
      });
    });
    return (): void => {
      active = false;
    };
  }, []);

  async function establishSession(request: Promise<AuthResponse>): Promise<void> {
    const response = await request;
    localStorage.setItem("token", response.token);
    setState({ user: response.user, loading: false, error: null });
  }

  function logout(): void {
    localStorage.removeItem("token");
    setState({ user: null, loading: false, error: null });
  }

  const contextValue: AuthContextValue = {
    ...state,
    login: async (input): Promise<void> => establishSession(authApi.login(input)),
    register: async (input): Promise<void> => establishSession(authApi.register(input)),
    logout,
  };

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
