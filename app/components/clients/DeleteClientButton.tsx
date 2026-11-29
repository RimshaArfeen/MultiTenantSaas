
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DeleteClientButton({ id }: { id: string }) {
     const router = useRouter();
     const [loading, setLoading] = useState(false);

     async function onDelete() {
          if (!confirm("Delete this client?")) return;
          setLoading(true);
          const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
          if (!res.ok) alert((await res.json()).error || "Failed to delete");
          setLoading(false);
          router.refresh();
     }

     return (
          <button
               onClick={onDelete}
               disabled={loading}
               className="text-sm text-red-600 hover:underline disabled:opacity-50"
          >
               Delete
          </button>
     );
}