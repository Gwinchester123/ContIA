import { Component, Suspense, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAppSettings } from "../context/AppSettingsContext";

function PageRetry() {
  const { t } = useAppSettings();
  const [checking, setChecking] = useState(false);
  const [offline, setOffline] = useState(false);

  async function retry() {
    const url = window.location.href;
    setChecking(true);
    try {
      // React.lazy guarda a importação rejeitada. Só recarregue quando o servidor voltar.
      const response = await fetch(url, {
        headers: { Accept: "text/html" },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
        throw new Error("Página indisponível");
      }
      if (window.location.href === url) window.location.reload();
    } catch {
      setOffline(true);
      setChecking(false);
    }
  }

  return (
    <div className="route-retry">
      <p role="alert">{t(offline
        ? "O servidor ainda não está disponível. Tente novamente em instantes."
        : "Não foi possível carregar esta página.")}</p>
      <button type="button" className="primary-button" disabled={checking} onClick={retry}>
        {t(checking ? "Carregando página..." : "Tentar novamente")}
      </button>
    </div>
  );
}

class PageErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <PageRetry /> : this.props.children;
  }
}

export default function DashboardPage({ children }) {
  const { pathname } = useLocation();
  const { t } = useAppSettings();
  return (
    <PageErrorBoundary key={pathname}>
      <Suspense fallback={<div className="route-loading" role="status">{t("Carregando página...")}</div>}>
        {children}
      </Suspense>
    </PageErrorBoundary>
  );
}
