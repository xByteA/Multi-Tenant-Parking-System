import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Operator } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Button } from "./Button";
import { LanguageSwitch } from "../i18n/LanguageSwitch";

interface NavbarProps {
  operator?: Operator;
}

export function Navbar({ operator }: NavbarProps): JSX.Element {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const operatorName = operator
    ? i18n.resolvedLanguage === "ar" ? operator.nameAr : operator.nameEn
    : null;

  return (
    <header className="flex h-16 items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest px-page-margin">
      <div className="flex min-w-0 items-center gap-gutter-lg">
        <Link to="/" className="flex shrink-0 items-center gap-gutter-sm no-underline">
          <span className="grid size-9 place-items-center rounded bg-[var(--brand)] text-light-on-primary shadow-sm">
            <span className="material-symbols-outlined" aria-hidden="true">local_parking</span>
          </span>
          <span className="font-headline text-headline-md text-light-on-surface">
            {t("brand.name")}
          </span>
        </Link>
        {operator && (
          <div className="flex min-w-0 items-center gap-gutter-sm">
            {operator.logoUrl && (
              <img
                src={operator.logoUrl}
                alt=""
                className="size-8 rounded object-cover"
              />
            )}
            <span className="truncate font-body text-body-md">{operatorName}</span>
          </div>
        )}
        {!operator && (
          <nav className="hidden items-center gap-gutter-md sm:flex" aria-label={t("nav.dashboard")}>
            <Link to="/" className="font-label text-label-md text-[var(--brand)]">
              {t("nav.operators")}
            </Link>
            <Link to="/console/new" className="font-label text-label-md text-light-on-surface-variant">
              {t("nav.createOperator")}
            </Link>
          </nav>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-gutter-md">
        <LanguageSwitch />
        {user ? (
          <>
            <span className="hidden text-body-md sm:inline">{user.fullName}</span>
            <Button variant="secondary" onClick={logout}>{t("nav.signOut")}</Button>
          </>
        ) : (
          <Link to="/login" className="font-label text-label-md text-light-primary">
            {t("nav.signIn")}
          </Link>
        )}
      </div>
    </header>
  );
}
