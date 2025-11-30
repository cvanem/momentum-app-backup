// Help VS Code/TS server resolve lucide-react types when workspace TS behaves oddly.
// This re-exports the package's distributed d.ts (if present) and provides a default export fallback.
declare module 'lucide-react' {
  export * from 'lucide-react/dist/lucide-react';
  import defaultExport from 'lucide-react/dist/cjs/lucide-react';
  export default defaultExport;
}
