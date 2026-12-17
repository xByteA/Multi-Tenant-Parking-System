import { BrowserRouter, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Card } from "./components/Card";
import { Navbar } from "./components/Navbar";
import { OperatorLayout } from "./operator/OperatorLayout";

function PlaceholderPage({ titleKey }: { titleKey: string }): JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      <Navbar />
      <main className="mx-auto grid max-w-screen-xl gap-section p-page-margin">
        <h1 className="font-headline text-headline-lg">{t(titleKey)}</h1>
        <Card>
          <p className="text-body-md text-light-on-surface-variant">
            {t("common.foundation")}
          </p>
        </Card>
      </main>
    </>
  );
}

function OperatorPlaceholder({ titleKey }: { titleKey: string }): JSX.Element {
  const { t } = useTranslation();
  return (
    <main className="mx-auto grid max-w-screen-xl gap-section p-page-margin">
      <h1 className="font-headline text-headline-lg">{t(titleKey)}</h1>
      <Card>
        <p className="text-body-md text-light-on-surface-variant">
          {t("common.foundation")}
        </p>
      </Card>
    </main>
  );
}

export function App(): JSX.Element {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PlaceholderPage titleKey="routes.home" />} />
        <Route path="/login" element={<PlaceholderPage titleKey="routes.login" />} />
        <Route path="/register" element={<PlaceholderPage titleKey="routes.register" />} />
        <Route
          path="/console/new"
          element={
            <ProtectedRoute>
              <PlaceholderPage titleKey="routes.createOperator" />
            </ProtectedRoute>
          }
        />
        <Route path="/o/:slug" element={<OperatorLayout />}>
          <Route index element={<OperatorPlaceholder titleKey="routes.operatorHome" />} />
          <Route
            path="lots/:lotId"
            element={<OperatorPlaceholder titleKey="routes.lot" />}
          />
          <Route
            path="me"
            element={
              <ProtectedRoute>
                <OperatorPlaceholder titleKey="routes.reservation" />
              </ProtectedRoute>
            }
          />
          <Route
            path="console"
            element={
              <ProtectedRoute>
                <OperatorPlaceholder titleKey="routes.console" />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<PlaceholderPage titleKey="routes.notFound" />} />
      </Routes>
    </BrowserRouter>
  );
}
