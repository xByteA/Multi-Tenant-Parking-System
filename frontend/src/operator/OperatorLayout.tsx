import { useEffect, useState, type CSSProperties } from "react";
import { Outlet, useParams } from "react-router-dom";
import type { Operator } from "../api/types";
import { operatorsApi } from "../api/operators";
import { ErrorState } from "../components/ErrorState";
import { Navbar } from "../components/Navbar";
import { Spinner } from "../components/Spinner";

type OperatorLoad =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; operator: Operator };

export function OperatorLayout(): JSX.Element {
  const { slug = "" } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<OperatorLoad>({ status: "loading" });

  useEffect(() => {
    let active = true;
    setLoad({ status: "loading" });
    void operatorsApi.getBySlug(slug).then(({ operator }): void => {
      if (active) {
        setLoad({ status: "ready", operator });
      }
    }).catch((error: unknown) => {
      if (active) {
        setLoad({
          status: "error",
          message: error instanceof Error ? error.message : "Unable to load operator",
        });
      }
    });
    return (): void => {
      active = false;
    };
  }, [slug, attempt]);

  if (load.status === "loading") {
    return <main className="grid min-h-screen place-items-center"><Spinner /></main>;
  }
  if (load.status === "error") {
    return (
      <main className="mx-auto max-w-xl p-page-margin">
        <ErrorState message={load.message} onRetry={() => setAttempt((value) => value + 1)} />
      </main>
    );
  }

  const style: CSSProperties & { "--brand": string } = {
    "--brand": load.operator.brandColor,
  };
  return (
    <div style={style} className="min-h-screen bg-light-background">
      <Navbar operator={load.operator} />
      <Outlet />
    </div>
  );
}
