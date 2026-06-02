import { useEffect, useState, useRef, useCallback } from "react";
import {
  Upload,
  FileText,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Dna,
  Plus,
} from "lucide-react";
import { useGenomeStore } from "@/store/genome-store";
import type { FileUploadResponse } from "../../shared/types.js";

export default function Files() {
  const { uploadedFiles, setUploadedFiles, removeFile, addFile } =
    useGenomeStore();
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchFiles = async () => {
      try {
        const res = await fetch("/api/files");
        if (res.ok) {
          const data: FileUploadResponse[] = await res.json();
          setUploadedFiles(data);
        }
      } catch {
        // retry on network error
        setTimeout(async () => {
          try {
            const res = await fetch("/api/files");
            if (res.ok) {
              const data: FileUploadResponse[] = await res.json();
              setUploadedFiles(data);
            }
          } catch {
            // give up
          }
        }, 2000);
      }
    };
    fetchFiles();
  }, [setUploadedFiles]);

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
        }
      } catch {
        setTimeout(() => uploadFile(file), 2000);
      } finally {
        setUploading(false);
      }
    },
    [addFile]
  );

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

  const statusBadge = (status: FileUploadResponse["status"]) => {
    switch (status) {
      case "ready":
        return (
          <span className="flex items-center gap-1 text-xs text-bio-green">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Ready
          </span>
        );
      case "parsing":
        return (
          <span className="flex items-center gap-1 text-xs text-yellow-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Parsing
          </span>
        );
      case "error":
        return (
          <span className="flex items-center gap-1 text-xs text-red-400">
            <AlertCircle className="w-3.5 h-3.5" />
            Error
          </span>
        );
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
        className={`text-[10px] font-mono font-bold uppercase px-2 py-1 rounded border ${colors[type]}`}
      >
        {type}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-genome-dark p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Dna className="w-6 h-6 text-tech-blue" />
            <h1 className="text-xl font-sans font-semibold text-gray-200">
              File Manager
            </h1>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 bg-tech-blue/10 border border-tech-blue/30 rounded-lg text-tech-blue text-sm font-medium hover:bg-tech-blue/20 glow-blue-hover transition-all"
          >
            <Plus className="w-4 h-4" />
            <Upload className="w-4 h-4" />
            Upload Files
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".vcf,.bam,.sam"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        {uploading && (
          <div className="mb-4 h-1 rounded-full overflow-hidden bg-genome-border">
            <div className="h-full progress-bar-flow rounded-full" />
          </div>
        )}

        {uploadedFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-500">
            <FileText className="w-16 h-16 mb-4 text-genome-border" />
            <p className="font-sans text-lg mb-2">No files uploaded yet</p>
            <p className="font-mono text-xs text-gray-600">
              Upload VCF, BAM, or SAM files to get started
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {uploadedFiles.map((file) => (
              <div
                key={file.fileId}
                className="bg-genome-surface border border-genome-border rounded-lg p-4 hover:border-tech-blue/30 transition-all group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-gray-500" />
                    <span className="text-sm font-mono text-gray-200 truncate max-w-[180px]">
                      {file.fileName}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(file.fileId)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-gray-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  {fileTypeBadge(file.fileType)}
                  {statusBadge(file.status)}
                </div>

                {file.recordCount !== undefined && (
                  <div className="text-xs font-mono text-gray-500">
                    <span className="text-gray-400">
                      {file.recordCount.toLocaleString()}
                    </span>{" "}
                    records
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
