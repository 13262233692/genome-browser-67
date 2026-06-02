import { useState, useRef, useCallback } from "react";
import {
  Upload,
  FileUp,
  X,
  ChevronDown,
  ChevronRight,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
} from "lucide-react";
import { useGenomeStore } from "@/store/genome-store";
import type { FileUploadResponse } from "../../shared/types.js";

export default function FileUpload() {
  const { uploadedFiles, addFile, removeFile, setUploadedFiles } =
    useGenomeStore();
  const [collapsed, setCollapsed] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadFile = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/files/upload", {
          method: "POST",
          body: formData,
        });

        if (res.ok) {
          const data: FileUploadResponse = await res.json();
          addFile(data);

          if (data.status === "parsing") {
            pollFileStatus(data.fileId);
          }
        }
      } catch {
        // retry on network error
        setTimeout(() => uploadFile(file), 2000);
      } finally {
        setUploading(false);
      }
    },
    [addFile]
  );

  const pollFileStatus = useCallback(
    async (fileId: string) => {
      const poll = async () => {
        try {
          const res = await fetch("/api/files");
          if (res.ok) {
            const files: FileUploadResponse[] = await res.json();
            setUploadedFiles(files);
            const current = files.find((f) => f.fileId === fileId);
            if (current && current.status === "parsing") {
              setTimeout(poll, 1500);
            }
          }
        } catch {
          setTimeout(poll, 2000);
        }
      };
      setTimeout(poll, 1500);
    },
    [setUploadedFiles]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    for (const file of files) {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext === "vcf" || ext === "bam" || ext === "sam") {
        uploadFile(file);
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (const file of Array.from(files)) {
      uploadFile(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDelete = async (fileId: string) => {
    try {
      await fetch(`/api/files/${fileId}`, { method: "DELETE" });
    } catch {
      // proceed with local delete
    }
    removeFile(fileId);
  };

  const statusIcon = (status: FileUploadResponse["status"]) => {
    switch (status) {
      case "ready":
        return <CheckCircle2 className="w-3.5 h-3.5 text-bio-green" />;
      case "parsing":
        return <Loader2 className="w-3.5 h-3.5 text-yellow-400 animate-spin" />;
      case "error":
        return <AlertCircle className="w-3.5 h-3.5 text-red-400" />;
    }
  };

  const fileTypeBadge = (type: FileUploadResponse["fileType"]) => {
    const colors: Record<string, string> = {
      vcf: "text-bio-green bg-bio-green/10 border-bio-green/30",
      bam: "text-tech-blue bg-tech-blue/10 border-tech-blue/30",
      sam: "text-purple-400 bg-purple-400/10 border-purple-400/30",
    };
    return (
      <span
        className={`text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${colors[type]}`}
      >
        {type}
      </span>
    );
  };

  return (
    <div className="border-r border-genome-border bg-genome-surface/50">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center gap-2 w-full px-3 py-2 text-sm font-sans font-medium text-gray-300 hover:text-tech-blue transition-colors"
      >
        {collapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <ChevronDown className="w-4 h-4" />
        )}
        <Upload className="w-4 h-4" />
        Files
        {uploadedFiles.length > 0 && (
          <span className="ml-auto text-[10px] font-mono bg-tech-blue/10 text-tech-blue px-1.5 py-0.5 rounded">
            {uploadedFiles.length}
          </span>
        )}
      </button>

      {!collapsed && (
        <div className="px-3 pb-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed rounded-lg cursor-pointer transition-all ${
              dragActive
                ? "border-tech-blue bg-tech-blue/5"
                : "border-genome-border hover:border-tech-blue/40 hover:bg-genome-dark/50"
            }`}
          >
            <FileUp
              className={`w-8 h-8 ${dragActive ? "text-tech-blue" : "text-gray-500"}`}
            />
            <span className="text-xs text-gray-400 font-sans">
              Drop VCF / BAM / SAM files
            </span>
            {uploading && (
              <div className="w-full h-1 rounded-full overflow-hidden bg-genome-dark">
                <div className="h-full progress-bar-flow rounded-full" />
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".vcf,.bam,.sam"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />

          {uploadedFiles.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {uploadedFiles.map((file) => (
                <div
                  key={file.fileId}
                  className="flex items-center gap-2 px-2 py-1.5 bg-genome-dark rounded border border-genome-border group"
                >
                  <FileText className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
                  <span className="text-xs font-mono text-gray-300 truncate flex-1">
                    {file.fileName}
                  </span>
                  {fileTypeBadge(file.fileType)}
                  {statusIcon(file.status)}
                  <button
                    onClick={() => handleDelete(file.fileId)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
