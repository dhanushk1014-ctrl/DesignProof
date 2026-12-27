import { useEffect, useState } from "react";
import { api } from "../api/client";
import { ErrorBox, Spinner } from "./ui";

export function FilePreview({ versionId, fileType, fileName }: { versionId: string; fileType: string; fileName: string }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;
    setUrl("");
    setError("");
    api
      .blob(`/versions/${versionId}/file`)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [versionId]);

  if (error) return <ErrorBox message={error} />;
  if (!url) return <Spinner />;
  if (fileType === "application/pdf") {
    return (
      <div>
        <iframe src={url} title={fileName} className="h-[70vh] w-full rounded-lg border border-slate-200" />
        <a className="link mt-2 inline-block text-sm" href={url} target="_blank" rel="noreferrer">
          Open PDF in a new tab
        </a>
      </div>
    );
  }
  return (
    <div className="max-h-[70vh] overflow-auto rounded-lg border border-slate-200 bg-slate-50">
      <img
        src={url}
        alt={fileName}
        onClick={() => setZoom(!zoom)}
        className={zoom ? "max-w-none cursor-zoom-out" : "mx-auto max-h-[70vh] w-full cursor-zoom-in object-contain"}
      />
    </div>
  );
}
