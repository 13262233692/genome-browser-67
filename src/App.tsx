import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import Browser from "@/pages/Browser";
import Files from "@/pages/Files";
import { Dna, FolderOpen } from "lucide-react";

function Nav() {
  return (
    <div className="fixed top-0 right-0 z-50 flex items-center gap-1 px-2 py-1">
      <Link
        to="/"
        className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-tech-blue transition-colors"
      >
        <Dna className="w-3.5 h-3.5" />
        Browser
      </Link>
      <Link
        to="/files"
        className="flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-tech-blue transition-colors"
      >
        <FolderOpen className="w-3.5 h-3.5" />
        Files
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <Nav />
      <Routes>
        <Route path="/" element={<Browser />} />
        <Route path="/files" element={<Files />} />
      </Routes>
    </Router>
  );
}
