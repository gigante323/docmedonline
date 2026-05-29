import { useState } from "react";
import { Bell } from "lucide-react";

const SITE_HOST = "justmed.online";

const ComunicadoModal = () => {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative bg-[#0a3d2e] border-4 border-amber-400 rounded-2xl max-w-sm w-full p-7 text-center shadow-2xl">
        <div className="w-14 h-14 rounded-full bg-amber-400/20 flex items-center justify-center mx-auto mb-3">
          <Bell className="w-7 h-7 text-amber-400" />
        </div>
        <h2 className="text-white text-2xl font-extrabold tracking-wide mb-3">COMUNICADO</h2>
        <p className="text-white/90 text-sm leading-relaxed mb-2">
          Cuidado com sites falsos.
          <br />
          Este é o nosso site oficial.
        </p>
        <div className="my-4 flex justify-center">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 4 C 5 8, 5 14, 9 18" />
            <polyline points="9 18 14 18" />
            <polyline points="11 15 14 18 11 21" />
          </svg>
        </div>
        <p className="text-white font-bold text-lg mb-5">{SITE_HOST}</p>
        <button
          onClick={() => setOpen(false)}
          className="w-full bg-white text-[#0a3d2e] font-bold py-3 rounded-lg hover:bg-white/90 transition-colors"
        >
          Entendi, continuar
        </button>
      </div>
    </div>
  );
};

export default ComunicadoModal;
