// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./AuthContext";
import { ProtectedRoute } from "./ProtectedRoute";
import { LanguageSwitch } from "../i18n/LanguageSwitch";
import i18n from "../i18n";

afterEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage("en");
});

describe("ProtectedRoute", () => {
  it("redirects unauthenticated users to login", async () => {
    localStorage.clear();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/private"]}>
          <Routes>
            <Route
              path="/private"
              element={<ProtectedRoute><p>private content</p></ProtectedRoute>}
            />
            <Route path="/login" element={<p>login page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText("login page")).toBeTruthy();
  });
});

describe("LanguageSwitch", () => {
  it("sets the document direction to RTL for Arabic", async () => {
    await i18n.changeLanguage("en");
    render(<LanguageSwitch />);
    await userEvent.click(screen.getByRole("button", { name: "Switch language" }));

    await waitFor(() => {
      expect(document.documentElement.dir).toBe("rtl");
    });
  });
});
