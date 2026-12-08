import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDownload } from "@fortawesome/free-solid-svg-icons";
import { assinarEstadoPwa, obterEstadoPwa, solicitarInstalacao } from "../pwa";

export default function PwaInstallFooter() {
  const [pwa, setPwa] = useState(obterEstadoPwa);

  useEffect(() => assinarEstadoPwa(setPwa), []);

  if (!pwa.podeInstalar || pwa.instalado) return null;

  return (
    <footer className="pwa-install-footer">
      <button className="pwa-install-button" type="button" onClick={solicitarInstalacao}>
        <FontAwesomeIcon icon={faDownload} aria-hidden="true" />
        <span>Instalar ContIA</span>
      </button>
    </footer>
  );
}
