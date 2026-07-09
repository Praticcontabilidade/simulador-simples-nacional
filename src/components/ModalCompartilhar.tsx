import { useState, useEffect } from "react";
import { X, Copy, Check, QrCode } from "lucide-react";

interface Props {
  url: string;
  onFechar: () => void;
}

export function ModalCompartilhar({ url, onFechar }: Props) {
  const [copiado, setCopiado] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [erroQr, setErroQr] = useState(false);

  useEffect(() => {
    let cancelado = false;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(url, { width: 220, margin: 1 }).then((dataUrl) => {
          if (!cancelado) setQrDataUrl(dataUrl);
        })
      )
      .catch(() => {
        if (!cancelado) setErroQr(true);
      });
    return () => {
      cancelado = true;
    };
  }, [url]);

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // clipboard indisponível — usuário pode selecionar e copiar manualmente
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 relative">
        <button
          onClick={onFechar}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
          aria-label="Fechar"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-2 mb-4">
          <QrCode size={20} className="text-blue-700" />
          <h2 className="text-lg font-bold text-gray-800">Compartilhar simulação</h2>
        </div>

        <p className="text-xs text-gray-500 mb-3">
          Envie este link ou o QR Code para o cliente conferir a simulação. Os dados ficam
          codificados no próprio link — nenhuma informação é enviada a servidores.
        </p>

        <div className="flex items-center gap-2 mb-4">
          <input
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            className="flex-1 border border-gray-300 rounded px-3 py-2 text-xs font-mono bg-gray-50 truncate"
          />
          <button
            onClick={copiarLink}
            className="flex items-center gap-1 bg-blue-700 hover:bg-blue-800 text-white text-xs px-3 py-2 rounded-lg font-semibold shrink-0"
          >
            {copiado ? <Check size={14} /> : <Copy size={14} />}
            {copiado ? "Copiado!" : "Copiar"}
          </button>
        </div>

        <div className="flex justify-center py-2">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code da simulação"
              className="rounded-lg border border-gray-200"
              width={200}
              height={200}
            />
          ) : erroQr ? (
            <p className="text-xs text-gray-400">Não foi possível gerar o QR Code. Use o link acima.</p>
          ) : (
            <p className="text-xs text-gray-400">Gerando QR Code...</p>
          )}
        </div>

        <p className="text-xs text-gray-400 mt-2 text-center">
          O link abre uma visualização somente leitura desta simulação.
        </p>
      </div>
    </div>
  );
}
