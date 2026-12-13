import workflowYml from '../../.github/workflows/release-windows.yml?raw';
import type { ZipInputFile } from '../engine/zipBuilder';

const winFilesRaw = import.meta.glob('/windows-src/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export interface WindowsSourceFile {
  path: string;
  name: string;
  language: string;
  content: string;
}

function inferLanguage(path: string): string {
  if (path.endsWith('.cs')) return 'C#';
  if (path.endsWith('.xaml')) return 'XAML';
  if (path.endsWith('.csproj') || path.endsWith('.manifest')) return 'XML';
  if (path.endsWith('.sln')) return 'SLN';
  if (path.endsWith('.yml')) return 'YAML';
  return 'TEXT';
}

export function getWindowsSourceCatalog(): WindowsSourceFile[] {
  const entries: WindowsSourceFile[] = Object.entries(winFilesRaw).map(([rawPath, content]) => {
    const cleanPath = rawPath.replace(/^\/+/, '');
    const parts = cleanPath.split('/');
    return {
      path: cleanPath,
      name: parts[parts.length - 1],
      language: inferLanguage(cleanPath),
      content,
    };
  });

  entries.push({
    path: '.github/workflows/release-windows.yml',
    name: 'release-windows.yml',
    language: 'YAML',
    content: workflowYml,
  });

  return entries.sort((a, b) => a.path.localeCompare(b.path));
}

export function getWindowsZipEntries(): ZipInputFile[] {
  return getWindowsSourceCatalog().map((f) => ({
    path: f.path,
    content: f.content,
  }));
}
