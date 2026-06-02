import { useState } from "react";
import {
  ChevronDown,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Search,
  MapPin,
} from "lucide-react";
import { useGenomeStore } from "@/store/genome-store";

const CHROMOSOMES = [
  "chr1",
  "chr2",
  "chr3",
  "chr4",
  "chr5",
  "chr6",
  "chr7",
  "chr8",
  "chr9",
  "chr10",
  "chr11",
  "chr12",
  "chr13",
  "chr14",
  "chr15",
  "chr16",
  "chr17",
  "chr18",
  "chr19",
  "chr20",
  "chr21",
  "chr22",
  "chrX",
  "chrY",
  "chrM",
];

export default function NavigationControls() {
  const {
    chrom,
    start,
    end,
    setRegion,
    zoomIn,
    zoomOut,
    panLeft,
    panRight,
  } = useGenomeStore();

  const [inputStart, setInputStart] = useState(String(start));
  const [inputEnd, setInputEnd] = useState(String(end));
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleGo = () => {
    const s = parseInt(inputStart, 10);
    const e = parseInt(inputEnd, 10);
    if (!isNaN(s) && !isNaN(e) && s < e) {
      setRegion(chrom, s, e);
    }
  };

  const handleChromSelect = (c: string) => {
    setRegion(c, start, end);
    setDropdownOpen(false);
  };

  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-genome-surface border-b border-genome-border">
      <div className="relative">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-genome-dark border border-genome-border rounded text-sm font-mono text-tech-blue glow-blue-hover transition-all"
        >
          {chrom}
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        {dropdownOpen && (
          <div className="absolute top-full left-0 mt-1 bg-genome-surface border border-genome-border rounded shadow-lg z-50 max-h-60 overflow-y-auto">
            {CHROMOSOMES.map((c) => (
              <button
                key={c}
                onClick={() => handleChromSelect(c)}
                className={`block w-full text-left px-3 py-1.5 text-sm font-mono hover:bg-genome-dark transition-colors ${
                  c === chrom ? "text-tech-blue" : "text-gray-300"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="number"
          value={inputStart}
          onChange={(e) => setInputStart(e.target.value)}
          className="w-28 px-2 py-1.5 bg-genome-dark border border-genome-border rounded text-sm font-mono text-gray-200 focus:border-tech-blue focus:outline-none transition-colors"
        />
        <span className="text-gray-500 text-xs">-</span>
        <input
          type="number"
          value={inputEnd}
          onChange={(e) => setInputEnd(e.target.value)}
          className="w-28 px-2 py-1.5 bg-genome-dark border border-genome-border rounded text-sm font-mono text-gray-200 focus:border-tech-blue focus:outline-none transition-colors"
        />
      </div>

      <button
        onClick={handleGo}
        className="flex items-center gap-1 px-3 py-1.5 bg-tech-blue/10 border border-tech-blue/30 rounded text-tech-blue text-sm font-medium hover:bg-tech-blue/20 glow-blue-hover transition-all"
      >
        <Search className="w-3.5 h-3.5" />
        Go
      </button>

      <div className="h-5 w-px bg-genome-border mx-1" />

      <button
        onClick={zoomIn}
        className="p-1.5 bg-genome-dark border border-genome-border rounded text-gray-400 hover:text-tech-blue hover:border-tech-blue/40 glow-blue-hover transition-all"
        title="Zoom In"
      >
        <ZoomIn className="w-4 h-4" />
      </button>
      <button
        onClick={zoomOut}
        className="p-1.5 bg-genome-dark border border-genome-border rounded text-gray-400 hover:text-tech-blue hover:border-tech-blue/40 glow-blue-hover transition-all"
        title="Zoom Out"
      >
        <ZoomOut className="w-4 h-4" />
      </button>

      <div className="h-5 w-px bg-genome-border mx-1" />

      <button
        onClick={panLeft}
        className="p-1.5 bg-genome-dark border border-genome-border rounded text-gray-400 hover:text-tech-blue hover:border-tech-blue/40 glow-blue-hover transition-all"
        title="Pan Left"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        onClick={panRight}
        className="p-1.5 bg-genome-dark border border-genome-border rounded text-gray-400 hover:text-tech-blue hover:border-tech-blue/40 glow-blue-hover transition-all"
        title="Pan Right"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <div className="flex-1" />

      <div className="flex items-center gap-1.5 text-xs font-mono text-gray-500">
        <MapPin className="w-3 h-3 text-bio-green" />
        <span className="text-bio-green/70">
          {chrom}:{start.toLocaleString()}-{end.toLocaleString()}
        </span>
        <span className="text-gray-600">
          ({((end - start) / 1000).toFixed(1)}kb)
        </span>
      </div>
    </div>
  );
}
