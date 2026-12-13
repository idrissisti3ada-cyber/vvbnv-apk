import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Terminal } from 'lucide-react';
import { getWindowsSourceCatalog, getWindowsZipEntries } from '../data/windowsSourceCatalog';
import { buildZipBlob } from '../engine/zipBuilder';

export const WindowsBuildTab: React.FC = () => {
  const files = useMemo(() => getWindowsSourceCatalog(), []);
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path || '');
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleDownloadZip = () => {
    const blob = buildZipBlob(getWindowsZipEntries());
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MyCodeHub-Win64-DotNet8-Source.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Native Windows 10/11 C# / .NET 8 WPF Solution & GitHub Actions CI
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Includes {files.length} production source files: WPF UI, WebView2 isolated profiles, Win32 SendInput/Clipboard, DPAPI+AES-256-GCM Vault, DXGI Diff Watcher, Windows.Media.Ocr, and GitHub Actions single-file EXE release workflow.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadZip}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Download Complete .NET 8 Solution (.zip)</span>
        </button>
      </div>

      {/* Build Command Strip */}
      <div className="p-4 rounded-xl bg-slate-900 text-slate-100 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs font-mono overflow-x-auto">
          <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            dotnet publish windows-src/MyCodeHub/MyCodeHub.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true
          </span>
        </div>
      </div>

      {/* Split Source Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1 max-h-[480px] overflow-y-auto">
          {files.map((file) => (
            <button
              key={file.path}
              type="button"
              onClick={() => setSelectedPath(file.path)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                activeFile?.path === file.path
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-mono">{file.path}</span>
              </span>
              <span className="text-[10px] opacity-80 shrink-0">{file.language}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex flex-col max-h-[480px]">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs text-slate-300">
            <span className="font-mono truncate">{activeFile?.path}</span>
            <button
              type="button"
              onClick={handleCopyFile}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 overflow-auto leading-relaxed">
            {activeFile?.content}
          </pre>
        </div>
      </div>
    </div>
  );
};
